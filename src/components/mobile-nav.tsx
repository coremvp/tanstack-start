"use client";

import { ChevronDownIcon, MenuIcon, XIcon } from "lucide-react";
import { Link } from '@tanstack/react-router';
import * as React from "react";

import { publicLinks } from "@/config/public-links";
import { publicNavigation } from "@/config/public-navigation";
import { useGetUserSession } from "@/hooks/auth";

export function MobileUserNav() {
  const { data: session, isLoading } = useGetUserSession();
  const [isOpen, setIsOpen] = React.useState(false);
  const [openGroup, setOpenGroup] = React.useState<string | null>(null);

  function closeMenu() {
    setIsOpen(false);
    setOpenGroup(null);
  }

  return (
    <div className="lg:hidden">
      <button
        type="button"
        className="relative z-10 flex size-9 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={isOpen}
      >
        {isOpen ? (
          <XIcon className="size-5" />
        ) : (
          <MenuIcon className="size-5" />
        )}
      </button>

      {isOpen ? (
        <>
          <button
            type="button"
            className="fixed inset-0 top-16 bg-foreground/10"
            aria-label="Close navigation"
            onClick={closeMenu}
          />
          <div className="absolute inset-x-4 top-[calc(100%+0.75rem)] rounded-2xl border border-border bg-card p-3 text-card-foreground shadow-xl">
            <nav className="flex flex-col" aria-label="Mobile navigation">
              {publicNavigation.map((item) =>
                item.id && item.items ? (
                  <div key={item.id}>
                    <div className="flex items-center rounded-xl transition-colors hover:bg-muted">
                      <Link
                        to={item.href}
                        onClick={closeMenu}
                        className="min-w-0 flex-1 px-4 py-3 text-base font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {item.label}
                      </Link>
                      <button
                        type="button"
                        className="mr-2 flex size-9 items-center justify-center rounded-full text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`${openGroup === item.id ? "Collapse" : "Expand"} ${item.label}`}
                        aria-expanded={openGroup === item.id}
                        onClick={() =>
                          setOpenGroup((current) =>
                            current === item.id ? null : (item.id ?? null),
                          )
                        }
                      >
                        <ChevronDownIcon
                          className={`size-4 transition-transform ${openGroup === item.id ? "rotate-180" : ""}`}
                        />
                      </button>
                    </div>
                    {openGroup === item.id ? (
                      <div className="mb-2 ml-4 border-l border-border pl-2">
                        {item.items.map((child) => (
                          <Link
                            key={child.href}
                            to={child.href}
                            onClick={closeMenu}
                            className="block rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {child.label}
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={closeMenu}
                    className="rounded-xl px-4 py-3 text-base font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {item.label}
                  </Link>
                ),
              )}
            </nav>

            <div className="my-2 border-t border-border" />
            {isLoading ? (
              <div className="m-2 h-10 animate-pulse rounded-xl bg-muted" />
            ) : (
              <Link
                to={session?.user ? "/dashboard" : "/signin"}
                onClick={closeMenu}
                className="block rounded-xl px-4 py-3 text-base font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {session?.user ? "Dashboard" : "Sign in"}
              </Link>
            )}
            <Link
              to={publicLinks.templateRepository}
              onClick={closeMenu}
              className="mt-2 flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              View on GitHub
            </Link>
          </div>
        </>
      ) : null}
    </div>
  );
}
