"use client";

import { createContext, useContext, useMemo } from "react";
import { useAccountPicture } from "@/hooks/use-account-picture";

export type DashboardUser = {
  email: string;
  name: string;
};

export type DashboardOrganizationsState = "missing" | "ready" | "misconfigured";

type DashboardContextValue = {
  organizationsState: DashboardOrganizationsState;
  user: DashboardUser;
};

const DashboardContext = createContext<DashboardContextValue | null>(null);
const DashboardPictureContext = createContext<ReturnType<
  typeof useAccountPicture
> | null>(null);

export function DashboardContextProvider({
  children,
  organizationsState,
  user,
  preview = false,
}: Readonly<{
  children: React.ReactNode;
  organizationsState: DashboardOrganizationsState;
  user: DashboardUser;
  preview?: boolean;
}>) {
  const picture = useAccountPicture(user.email, preview);
  const context = useMemo(
    () => ({ organizationsState, user }),
    [organizationsState, user],
  );
  return (
    <DashboardContext.Provider value={context}>
      <DashboardPictureContext.Provider value={picture}>
        {children}
      </DashboardPictureContext.Provider>
    </DashboardContext.Provider>
  );
}

function useDashboardContext() {
  const context = useContext(DashboardContext);

  if (!context) {
    throw new Error("Dashboard context must be used inside a dashboard shell");
  }

  return context;
}

export function useDashboardUser() {
  return useDashboardContext().user;
}

export function useDashboardPicture() {
  const picture = useContext(DashboardPictureContext);
  if (!picture)
    throw new Error("Picture context must be used inside a dashboard shell");
  return picture;
}

export function useDashboardOrganizationsState() {
  return useDashboardContext().organizationsState;
}
