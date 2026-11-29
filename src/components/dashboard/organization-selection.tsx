"use client";

import { useTranslations } from 'use-intl';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from '@tanstack/react-router';
import { useOrganizationErrorMessage } from "@/components/organizations/messages";

import {
  organizationRequest,
  type Organization,
} from "@/components/organizations/api";

type OrganizationSelection = {
  organizations: Organization[];
  organization: Organization | null;
  loading: boolean;
  error: string | null;
  selectOrganization: (id: string) => void;
};

const Context = createContext<OrganizationSelection | null>(null);

export function OrganizationSelectionProvider({
  children,
}: {
  children: ReactNode;
}) {
  const t = useTranslations("OrganizationSelection");
  const errorMessage = useOrganizationErrorMessage();
  const pathname = useLocation({ select: (location) => location.pathname });
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;
    organizationRequest<Organization[]>("/api/organizations")
      .then((items) => {
        if (!active) return;
        setOrganizations(items);
        setSelectedId((current) =>
          items.some((item) => item.id === current)
            ? current
            : ((
                items.find(
                  (item) => item.kind === "personal" && item.role === "owner",
                ) ?? items[0]
              )?.id ?? null),
        );
        setError(null);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const organization =
    organizations.find((item) => item.id === selectedId) ?? null;
  const selectOrganization = (id: string) => {
    setSelectedId(id);
  };

  return (
    <Context.Provider
      value={{
        organizations,
        organization,
        loading,
        error: error ? errorMessage(error, t("loadFailed")) : null,
        selectOrganization,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useOrganizationSelection() {
  const context = useContext(Context);
  if (!context) throw new Error("Organization selection is unavailable.");
  return context;
}
