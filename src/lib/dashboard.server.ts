import '@tanstack/react-start/server-only';

import { hasServerAccounts } from '@/lib/supabase/available.server';
import { redirect } from '@tanstack/react-router';
import { createTranslator } from 'use-intl/core';
import { getDashboardLocale } from '@/i18n/request';
import {
  getOrganizationsSchemaStatus,
  OrganizationsSchemaMisconfiguredError,
} from '@/lib/db/repositories/organization.repository';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function getDashboardBootstrap() {
  if (!hasServerAccounts()) throw redirect({ to: '/signin' });
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw redirect({ to: '/signin' });

  let organizationsState: 'missing' | 'ready' | 'misconfigured';
  try {
    organizationsState = (await getOrganizationsSchemaStatus()).state;
  } catch (schemaError) {
    if (!(schemaError instanceof OrganizationsSchemaMisconfiguredError)) throw schemaError;
    organizationsState = 'misconfigured';
  }

  const intl = await getDashboardLocale();
  const t = createTranslator({ ...intl, namespace: 'DashboardServer' });
  const fullName = typeof user.user_metadata.full_name === 'string'
    ? user.user_metadata.full_name.trim() : '';
  return {
    ...intl,
    organizationsState,
    user: {
      email: user.email ?? t('signedInUser'),
      name: fullName || user.email?.split('@', 1)[0] || t('account'),
    },
  };
}
