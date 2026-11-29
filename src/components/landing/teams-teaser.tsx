import { ArrowRight, Check, Lock, Minus } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Container } from "@/components/container";
import { SectionHeading } from "@/components/landing/section-heading";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ImageLogo, LogoPill } from "@/components/landing/brand-logos";

// Mirrors the role rules in src/services/organizations/permissions.ts.
const roles = ["Owner", "Admin", "Member"] as const;

const personas = [
  { name: "Alex", initials: "AM", role: "Owner", selected: true },
  { name: "Priya", initials: "PS", role: "Admin", selected: false },
  { name: "Jon", initials: "JB", role: "Member", selected: false },
] as const;

const permissions = [
  { action: "View projects", allowed: [true, true, true] },
  { action: "Edit projects", allowed: [true, true, false] },
  { action: "Invite members", allowed: [true, true, false] },
  { action: "Invite admins", allowed: [true, false, false] },
  { action: "Change roles", allowed: [true, false, false] },
] as const;

const enforcement = [
  { label: "Role check", status: "Every request" },
  { label: "Row Level Security", status: "On" },
  { label: "Browser access", status: "Denied" },
] as const;

export function TeamsTeaser() {
  return (
    <section
      className="bg-white py-20 text-gray-950 sm:py-28"
      aria-labelledby="teams-demo"
    >
      <Container>
        <div className="grid gap-10 px-6 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:items-center lg:gap-16">
          <div>
            <SectionHeading
              id="teams-demo"
              title="Teams and roles, ready."
              subtitle="Switch roles, see what changes."
            />
            <p className="mt-5 max-w-md text-base leading-7 text-gray-600">
              Switch between owner, admin and member in the dashboard preview.
              The real app checks the same rules on the server and keeps team
              data behind Row Level Security.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button
                asChild
                size="lg"
                className="h-11 rounded-full bg-gray-950 px-6 text-white hover:bg-gray-800"
              >
                <Link to="/demo/dashboard">
                  Open dashboard preview
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Link
                to="/signup"
                className="rounded-sm text-sm text-gray-600 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
              >
                Sign up to try it
              </Link>
            </div>
          </div>
          <TeamsDemoFigure />
        </div>
      </Container>
    </section>
  );
}

function TeamsDemoFigure() {
  return (
    <figure className="min-w-0 rounded-2xl bg-[#f7f7f5] p-3 sm:p-6">
      <figcaption className="sr-only">
        The dashboard preview role switcher, what owners, admins and members can
        do, and how the app enforces it.
      </figcaption>
      <div
        aria-hidden="true"
        className="mb-4 flex flex-wrap justify-center gap-2"
      >
        <LogoPill>
          <ImageLogo src="/logos/supabase.svg" />
          Supabase Auth
        </LogoPill>
        <LogoPill>
          <ImageLogo src="/logos/postgres.svg" />
          Postgres RLS
        </LogoPill>
      </div>
      <div
        aria-hidden="true"
        className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:grid-rows-2"
      >
        <FigureStep step="01" label="Switch role" className="sm:row-span-2">
          <div className="space-y-2">
            {personas.map((persona) => (
              <div
                key={persona.name}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs",
                  persona.selected ? "border-gray-950" : "border-gray-200",
                )}
              >
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-medium",
                    persona.selected
                      ? "bg-gray-950 text-white"
                      : "bg-gray-100 text-gray-600",
                  )}
                >
                  {persona.initials}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">
                  {persona.name}
                </span>
                <span className="text-[11px] text-gray-500">
                  {persona.role}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-lg border border-gray-200 px-3 py-2.5 text-xs">
            <p className="text-[11px] text-gray-500">Organization</p>
            <p className="mt-0.5 font-medium">Northstar Labs</p>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-lg bg-gray-950 px-3 py-2.5 text-xs text-white">
            <span>Invite teammate</span>
            <ArrowRight className="size-3.5" />
          </div>
          <p className="mt-3 text-center text-[11px] text-gray-500">
            Sample data · No sign-in
          </p>
        </FigureStep>
        <FigureStep step="02" label="What each role can do">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-[11px] text-gray-500">
                <th className="pb-2 text-left font-normal" />
                {roles.map((role) => (
                  <th
                    key={role}
                    className="px-0.5 pb-2 text-center font-normal"
                  >
                    {role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {permissions.map((row) => (
                <tr key={row.action}>
                  <td className="py-1 pr-2 text-gray-600">{row.action}</td>
                  {row.allowed.map((allowed, index) => (
                    <td key={roles[index]} className="py-1 text-center">
                      {allowed ? (
                        <Check className="mx-auto size-3.5 text-emerald-600" />
                      ) : (
                        <Minus className="mx-auto size-3.5 text-gray-300" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </FigureStep>
        <FigureStep step="03" label="Enforced in the real app">
          <div className="space-y-2 text-xs">
            {enforcement.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3"
              >
                <span className="text-gray-500">{row.label}</span>
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
                    row.status === "Denied"
                      ? "bg-gray-100 text-gray-700"
                      : "bg-emerald-50 text-emerald-700",
                  )}
                >
                  {row.status === "Denied" && <Lock className="size-3" />}
                  {row.status}
                </span>
              </div>
            ))}
          </div>
        </FigureStep>
      </div>
    </figure>
  );
}

function FigureStep({
  step,
  label,
  className,
  children,
}: {
  step: string;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col", className)}>
      <p className="mb-2 flex gap-2 text-[11px] text-gray-500">
        <span className="font-mono text-gray-400">{step}</span>
        {label}
      </p>
      <div className="flex-1 rounded-xl border border-black/5 bg-white p-3 shadow-[0_8px_32px_-16px_rgba(0,0,0,0.2)] sm:p-4">
        {children}
      </div>
    </div>
  );
}
