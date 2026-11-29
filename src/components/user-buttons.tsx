"use client";

import { Link } from '@tanstack/react-router';
import { Suspense } from "react";

import { useGetUserSession } from "@/hooks/auth";

function AccountLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      to={href}
      className="hidden h-9 items-center justify-center rounded-full px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:inline-flex"
    >
      {label}
    </Link>
  );
}

function UserButtonsContent() {
  const { data: session } = useGetUserSession();

  return session?.user ? (
    <AccountLink href="/dashboard" label="Dashboard" />
  ) : (
    <AccountLink href="/signin" label="Sign in" />
  );
}

export function UserButtons() {
  return (
    <Suspense fallback={<AccountLink href="/signin" label="Sign in" />}>
      <UserButtonsContent />
    </Suspense>
  );
}
