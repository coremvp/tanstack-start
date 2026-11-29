import {
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Braces,
  Code2,
  CreditCard,
  Database,
  FileText,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  LockKeyhole,
  Mail,
  Palette,
  Search,
  ShieldCheck,
  TerminalSquare,
  Users,
} from "lucide-react";
import { Link } from '@tanstack/react-router';

import { Container } from "@/components/container";
import { SectionHeading } from "@/components/landing/section-heading";
import { BlurFade } from "@/components/ui/blur-fade";

const features = [
  {
    icon: LockKeyhole,
    title: "Email and Google sign-in",
    description: "Accounts and sessions.",
    href: "/docs/features/authentication",
  },
  {
    icon: CreditCard,
    title: "Stripe or Polar billing",
    description: "Lifetime and recurring payments.",
    href: "/docs/features/payments",
  },
  {
    icon: Database,
    title: "Postgres and Drizzle",
    description: "Typed queries and migrations.",
    href: "/docs/features/database",
  },
  {
    icon: LayoutDashboard,
    title: "Product dashboard",
    description: "A workspace to make your own.",
    href: "/demo/dashboard",
  },
  {
    icon: Braces,
    title: "API routes",
    description: "Hono, in your TanStack Start app.",
    href: "/docs/reference/api-routes",
  },
  {
    icon: Mail,
    title: "Transactional email",
    description: "Product emails and local previews.",
    href: "/docs/features/email",
  },
  {
    icon: BookOpen,
    title: "Searchable documentation",
    description: "Searchable guides, ready to write.",
    href: "/docs/features/documentation",
  },
  {
    icon: FileText,
    title: "Your Blog",
    description: "MDX articles and social covers.",
    href: "/blog",
  },
  {
    icon: Search,
    title: "Search and social previews",
    description: "Metadata, canonicals, social images.",
    href: "/docs/customization#app-identity",
  },
  {
    icon: Palette,
    title: "Reusable components",
    description: "Tailwind and shadcn UI.",
    href: "/docs/customization/components",
  },
  {
    icon: TerminalSquare,
    title: "Launch checks",
    description: "Auth and billing verification.",
    href: "/docs/deployment/vercel#check-liveness-auth-and-billing",
  },
  {
    icon: Code2,
    title: "Your source code",
    description: "Your code, your next feature.",
    href: "/docs/getting-started/project-structure",
  },
  {
    icon: Users,
    title: "Teams and invitations",
    description: "Shared organizations and invites.",
    href: "/demo/dashboard/organizations",
  },
  {
    icon: ShieldCheck,
    title: "Member roles",
    description: "Owner, admin, and member access.",
    href: "/demo/dashboard/organizations",
  },
  {
    icon: FolderKanban,
    title: "Project workspaces",
    description: "Create, archive, and restore.",
    href: "/demo/dashboard/projects",
  },
  {
    icon: KeyRound,
    title: "Password recovery",
    description: "A clear path back to an account.",
    href: "/docs/features/authentication#password-recovery",
  },
  {
    icon: BadgeCheck,
    title: "Restricted content",
    description: "Purchase and subscription gating.",
    href: "/docs/customization/gating",
  },
  {
    icon: CreditCard,
    title: "Customer billing portal",
    description: "Manage billing with its original provider.",
    href: "/docs/features/payments#customer-portal",
  },
];

export function FeaturesSection() {
  return (
    <section
      id="features"
      className="scroll-mt-24 bg-white py-16 sm:py-24"
      aria-labelledby="features-heading"
    >
      <Container>
        <div className="px-6 sm:px-8">
          <SectionHeading
            id="features-heading"
            title="And much more."
            subtitle="Small details. A head start."
          />
          <div className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:mt-10 lg:grid-cols-3">
            {features.map((feature, index) => (
              <BlurFade key={feature.title} inView delay={(index % 3) * 0.04}>
                <article key={feature.title} className="min-w-0">
                  <Link
                    to={feature.href}
                    className="group flex min-h-12 items-start gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-6 focus-visible:outline-gray-950"
                  >
                    <feature.icon
                      className="mt-0.5 size-[18px] shrink-0 text-gray-400 transition-colors group-hover:text-gray-700 group-focus-visible:text-gray-700 motion-reduce:transition-none"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="flex items-start justify-between gap-2 text-sm font-medium text-gray-800 sm:text-base">
                        <span className="decoration-gray-400 underline-offset-4 group-hover:text-gray-950 group-hover:underline group-focus-visible:text-gray-950 group-focus-visible:underline">
                          {feature.title}
                        </span>
                        <ArrowUpRight
                          className="mt-1 size-4 shrink-0 text-gray-600 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100"
                          aria-hidden="true"
                        />
                      </h3>
                      <p className="mt-1 text-sm leading-5 text-gray-600">
                        {feature.description}
                      </p>
                    </div>
                  </Link>
                </article>
              </BlurFade>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
