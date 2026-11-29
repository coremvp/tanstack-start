-- Organizations are required for Projects. Existing complete earlier
-- Organizations installations are upgraded; partial/custom schemas fail closed.
DO $$
DECLARE
  present_count integer;
BEGIN
  SELECT count(*) INTO present_count
  FROM information_schema.tables
  WHERE table_schema = 'public'
    AND table_name IN ('organizations', 'organization_memberships', 'organization_invitations');

  IF present_count NOT IN (0, 3) THEN
    RAISE EXCEPTION 'Organizations schema is partial; resolve it before applying Projects';
  END IF;

  IF present_count = 3 THEN
    IF (
      (SELECT count(*) FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'organizations'
         AND column_name IN ('id', 'name', 'owner_user_id', 'created_at', 'updated_at')) <> 5
      OR (SELECT count(*) FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'organization_memberships'
            AND column_name IN ('organization_id', 'user_id', 'role', 'created_at', 'updated_at')) <> 5
      OR (SELECT count(*) FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'organization_invitations'
            AND column_name IN ('id', 'organization_id', 'email', 'role', 'token_hash', 'invited_by', 'expires_at', 'created_at')) <> 8
      OR (SELECT count(*) FROM pg_constraint
          WHERE connamespace = 'public'::regnamespace
            AND conname IN ('organizations_pkey', 'organizations_owner_user_id_fkey', 'organizations_name_valid',
                            'organization_memberships_pkey', 'organization_memberships_role_valid',
                            'organization_invitations_pkey', 'organization_invitations_role_valid',
                            'organization_invitations_token_hash_unique', 'organization_invitations_organization_email_unique')) <> 9
      OR (SELECT count(*) FROM pg_class
          WHERE relnamespace = 'public'::regnamespace
            AND relname IN ('organizations', 'organization_memberships', 'organization_invitations')
            AND relrowsecurity) <> 3
      OR (SELECT count(*)
          FROM (VALUES
            ('public.organizations', 'organizations_pkey', 'PRIMARY KEY (id)'),
            ('public.organizations', 'organizations_owner_user_id_fkey',
              'FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE RESTRICT'),
            ('public.organization_memberships', 'organization_memberships_pkey',
              'PRIMARY KEY (organization_id, user_id)'),
            ('public.organization_memberships', 'organization_memberships_role_valid',
              'CHECK (role = ANY (ARRAY[''admin''::text, ''member''::text]))'),
            ('public.organization_memberships', 'organization_memberships_organization_id_fkey',
              'FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE'),
            ('public.organization_memberships', 'organization_memberships_user_id_fkey',
              'FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE'),
            ('public.organization_invitations', 'organization_invitations_role_valid',
              'CHECK (role = ANY (ARRAY[''admin''::text, ''member''::text]))'),
            ('public.organization_invitations', 'organization_invitations_organization_id_fkey',
              'FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE'),
            ('public.organization_invitations', 'organization_invitations_invited_by_fkey',
              'FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE SET NULL')
          ) AS expected(relation_name, constraint_name, definition)
          JOIN pg_constraint constraint_record
            ON constraint_record.conrelid = expected.relation_name::regclass
           AND constraint_record.conname = expected.constraint_name
           AND constraint_record.convalidated
           AND pg_get_constraintdef(constraint_record.oid, true) = expected.definition
         ) <> 9
    ) THEN
      RAISE EXCEPTION 'Organizations schema differs from the supported earlier schema; review it before applying Projects';
    END IF;
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT organizations_name_valid CHECK (
    name = btrim(name) AND char_length(name) BETWEEN 1 AND 80
  )
);

CREATE TABLE IF NOT EXISTS public.organization_memberships (
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, user_id),
  CONSTRAINT organization_memberships_role_valid CHECK (role IN ('admin', 'member'))
);
CREATE INDEX IF NOT EXISTS organization_memberships_user_organization_idx
  ON public.organization_memberships (user_id, organization_id);

CREATE TABLE IF NOT EXISTS public.organization_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT organization_invitations_email_valid CHECK (
    email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 320
  ),
  CONSTRAINT organization_invitations_role_valid CHECK (role IN ('admin', 'member')),
  CONSTRAINT organization_invitations_token_hash_valid CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT organization_invitations_expiry_valid CHECK (expires_at > created_at),
  CONSTRAINT organization_invitations_token_hash_unique UNIQUE (token_hash),
  CONSTRAINT organization_invitations_organization_email_unique UNIQUE (organization_id, email)
);
CREATE INDEX IF NOT EXISTS organization_invitations_organization_idx
  ON public.organization_invitations (organization_id);

ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'team';
ALTER TABLE public.organizations ADD CONSTRAINT organizations_kind_valid CHECK (kind IN ('personal', 'team'));
CREATE UNIQUE INDEX organizations_one_personal_per_owner_idx
  ON public.organizations (owner_user_id) WHERE kind = 'personal';

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.organizations, public.organization_memberships, public.organization_invitations
  FROM PUBLIC, anon, authenticated;

-- New Auth users receive a Personal Organization in the same transaction.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, avatar_url)
  VALUES (
    new.id,
    COALESCE(new.email, new.raw_user_meta_data->>'email'),
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  );
  INSERT INTO public.organizations (name, owner_user_id, kind)
  VALUES ('Personal', new.id, 'personal')
  ON CONFLICT (owner_user_id) WHERE kind = 'personal' DO NOTHING;
  RETURN new;
END;
$$;

-- A pre-existing tutorial/custom public.projects remains a migration error.
CREATE TABLE public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  archived_at TIMESTAMPTZ(3),
  CONSTRAINT projects_name_valid CHECK (
    name = btrim(name) AND char_length(name) BETWEEN 1 AND 80
  )
);

CREATE INDEX projects_organization_created_id_idx
  ON public.projects (organization_id, created_at DESC, id DESC);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.projects FROM PUBLIC, anon, authenticated;
