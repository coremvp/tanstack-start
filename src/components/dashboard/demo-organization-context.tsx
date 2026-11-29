"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useLocation } from '@tanstack/react-router';
import type { OrganizationRole } from "@/lib/db/models/organizations";

export type DemoPersona = {
  email: string;
  id: string;
  initials: string;
  name: string;
  role: OrganizationRole;
};

export const demoPersonas: DemoPersona[] = [
  {
    email: "alex@example.com",
    id: "alex-morgan",
    initials: "AM",
    name: "Alex Morgan",
    role: "owner",
  },
  {
    email: "priya@example.com",
    id: "priya-shah",
    initials: "PS",
    name: "Priya Shah",
    role: "admin",
  },
  {
    email: "jon@example.com",
    id: "jon-bell",
    initials: "JB",
    name: "Jon Bell",
    role: "member",
  },
];

export type DemoOrganization = {
  id: string;
  name: string;
  plan: string;
  members: Array<{
    email: string;
    initials: string;
    name: string;
    role: OrganizationRole;
  }>;
  invitations: Array<{
    email: string;
    expires: string;
    role: "admin" | "member";
  }>;
};

export type DemoProject = {
  id: string;
  organizationId: string;
  name: string;
  archivedAt: string | null;
};

export const demoProjects: DemoProject[] = [
  {
    id: "2d222222-2222-4222-8222-222222222222",
    organizationId: "alex-personal",
    name: "My workspace",
    archivedAt: null,
  },
  {
    id: "3d333333-3333-4333-8333-333333333333",
    organizationId: "northstar-labs",
    name: "Customer portal",
    archivedAt: null,
  },
  {
    id: "4d444444-4444-4444-8444-444444444444",
    organizationId: "northstar-labs",
    name: "Launch research",
    archivedAt: null,
  },
  {
    id: "9d999999-9999-4999-8999-999999999999",
    organizationId: "northstar-labs",
    name: "Commerce studio",
    archivedAt: null,
  },
  {
    id: "ad000000-0000-4000-8000-000000000000",
    organizationId: "northstar-labs",
    name: "Operations console",
    archivedAt: null,
  },
  {
    id: "5d555555-5555-4555-8555-555555555555",
    organizationId: "northstar-labs",
    name: "Earlier idea",
    archivedAt: "2026-01-15T12:00:00.000Z",
  },
  {
    id: "6d666666-6666-4666-8666-666666666666",
    organizationId: "meridian-studio",
    name: "Client site",
    archivedAt: null,
  },
  {
    id: "7d777777-7777-4777-8777-777777777777",
    organizationId: "meridian-studio",
    name: "Design system",
    archivedAt: null,
  },
  {
    id: "8d888888-8888-4888-8888-888888888888",
    organizationId: "ember-works",
    name: "Operations hub",
    archivedAt: null,
  },
];

export const demoOrganizations: DemoOrganization[] = [
  {
    id: "alex-personal",
    name: "Personal",
    plan: "Personal",
    members: [
      {
        email: "alex@example.com",
        initials: "AM",
        name: "Alex Morgan",
        role: "owner",
      },
    ],
    invitations: [],
  },
  {
    id: "priya-personal",
    name: "Personal",
    plan: "Personal",
    members: [
      {
        email: "priya@example.com",
        initials: "PS",
        name: "Priya Shah",
        role: "owner",
      },
    ],
    invitations: [],
  },
  {
    id: "jon-personal",
    name: "Personal",
    plan: "Personal",
    members: [
      {
        email: "jon@example.com",
        initials: "JB",
        name: "Jon Bell",
        role: "owner",
      },
    ],
    invitations: [],
  },
  {
    id: "northstar-labs",
    name: "Northstar Labs",
    plan: "Scale",
    members: [
      {
        email: "alex@example.com",
        initials: "AM",
        name: "Alex Morgan",
        role: "owner",
      },
      {
        email: "priya@example.com",
        initials: "PS",
        name: "Priya Shah",
        role: "admin",
      },
      {
        email: "jon@example.com",
        initials: "JB",
        name: "Jon Bell",
        role: "member",
      },
    ],
    invitations: [
      { email: "finance@example.com", expires: "Sep 8, 2026", role: "member" },
    ],
  },
  {
    id: "meridian-studio",
    name: "Meridian Studio",
    plan: "Growth",
    members: [
      {
        email: "mina@example.com",
        initials: "MK",
        name: "Mina Kim",
        role: "admin",
      },
      {
        email: "alex@example.com",
        initials: "AM",
        name: "Alex Morgan",
        role: "owner",
      },
      {
        email: "priya@example.com",
        initials: "PS",
        name: "Priya Shah",
        role: "admin",
      },
      {
        email: "jon@example.com",
        initials: "JB",
        name: "Jon Bell",
        role: "member",
      },
      {
        email: "sam@example.com",
        initials: "SO",
        name: "Sam Ortiz",
        role: "member",
      },
      {
        email: "lee@example.com",
        initials: "LW",
        name: "Lee Wong",
        role: "member",
      },
    ],
    invitations: [
      { email: "ops@example.com", expires: "Sep 6, 2026", role: "admin" },
      { email: "design@example.com", expires: "Sep 9, 2026", role: "member" },
    ],
  },
  {
    id: "ember-works",
    name: "Ember Works",
    plan: "Starter",
    members: [
      {
        email: "alex@example.com",
        initials: "AM",
        name: "Alex Morgan",
        role: "owner",
      },
      {
        email: "priya@example.com",
        initials: "PS",
        name: "Priya Shah",
        role: "admin",
      },
      {
        email: "jon@example.com",
        initials: "JB",
        name: "Jon Bell",
        role: "member",
      },
      {
        email: "noah@example.com",
        initials: "NC",
        name: "Noah Chen",
        role: "member",
      },
    ],
    invitations: [],
  },
];

type DemoOrganizationContextValue = {
  organization: DemoOrganization;
  persona: DemoPersona;
  projects: DemoProject[];
  selectPersona: (personaId: string) => void;
  selectOrganization: (organizationId: string) => void;
};

const DemoOrganizationContext =
  createContext<DemoOrganizationContextValue | null>(null);

export function DemoOrganizationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const [organizationId, setOrganizationId] = useState(
    () =>
      demoProjects.find(
        (project) => pathname === `/demo/dashboard/projects/${project.id}`,
      )?.organizationId ?? "northstar-labs",
  );
  const [personaId, setPersonaId] = useState(demoPersonas[0].id);
  const organization =
    demoOrganizations.find((item) => item.id === organizationId) ??
    demoOrganizations[0];
  const persona =
    demoPersonas.find((item) => item.id === personaId) ?? demoPersonas[0];
  const projects = demoProjects.filter(
    (item) => item.organizationId === organization.id && !item.archivedAt,
  );

  const selectOrganization = (nextOrganizationId: string) => {
    const nextOrganization = demoOrganizations.find(
      (item) => item.id === nextOrganizationId,
    );
    if (
      !nextOrganization?.members.some(
        (member) => member.email === persona.email,
      )
    )
      return;
    setOrganizationId(nextOrganizationId);
  };

  const selectPersona = (nextPersonaId: string) => {
    const nextPersona = demoPersonas.find((item) => item.id === nextPersonaId);
    if (!nextPersona) return;
    setPersonaId(nextPersonaId);
    setOrganizationId(
      `${nextPersona.name.split(" ")[0].toLowerCase()}-personal`,
    );
  };

  return (
    <DemoOrganizationContext.Provider
      value={{
        organization,
        persona,
        projects,
        selectOrganization,
        selectPersona,
      }}
    >
      {children}
    </DemoOrganizationContext.Provider>
  );
}

export function useDemoOrganization() {
  const context = useContext(DemoOrganizationContext);
  if (!context) {
    throw new Error(
      "Demo organization context must be used inside DemoOrganizationProvider",
    );
  }
  return context;
}
