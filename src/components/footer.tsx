import { ArrowUpRight, Github } from "lucide-react";
import { Link } from '@tanstack/react-router';

import { Container } from "@/components/container";
import { LogoHeader } from "@/components/logo";
import { OrangeGrain } from "@/components/landing/orange-grain";
import { LandingTechnicalField } from "@/components/landing/technical-grid";
import { publicLinks } from "@/config/public-links";

const footerGroups = [
  {
    title: "Explore",
    links: [
      { label: "Dashboard demo", href: "/demo/dashboard/projects" },
      { label: "Documentation", href: "/docs" },
      { label: "Blog", href: "/blog" },
      { label: "Changelog", href: "/changelog" },
      { label: "Pricing demo", href: "/pricing" },
    ],
  },
  {
    title: "Build",
    links: [
      { label: "Getting started", href: "/docs/getting-started" },
      { label: "Deployment", href: "/docs/deployment" },
      { label: "GitHub", href: publicLinks.templateRepository },
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="relative isolate overflow-hidden bg-white py-14 text-gray-950 sm:py-20">
      <LandingTechnicalField />
      <OrangeGrain
        id="footer"
        className="pointer-events-none absolute -bottom-80 left-1/2 size-[600px] -translate-x-1/2 opacity-85 sm:-bottom-[520px] sm:size-[900px]"
      />
      <Container>
        <div className="relative px-2 sm:px-6 lg:px-8">
          <div className="grid items-start gap-12 md:grid-cols-2 lg:gap-24">
            <div className="flex flex-col items-start gap-5">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-gray-500">
                Your next product starts here
              </p>
              <Link
                to={publicLinks.templateRepository}
                className="group inline-flex items-center gap-4 rounded-sm text-4xl font-medium tracking-tight text-gray-700 transition-colors hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-orange-600 sm:text-5xl"
              >
                <span className="relative pb-1">
                  View on GitHub
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-current transition-transform group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none"
                  />
                </span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-8 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1 motion-reduce:transform-none"
                />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-8 sm:gap-12">
              {footerGroups.map((group) => (
                <nav key={group.title} aria-label={`Footer ${group.title}`}>
                  <h2 className="text-xs font-semibold uppercase tracking-[0.12em]">
                    {group.title}
                  </h2>
                  <ul className="mt-5 flex flex-col gap-3">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link
                          to={link.href}
                          className="inline-flex min-h-6 items-center rounded-sm text-sm text-gray-600 transition-colors hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none mt-14 overflow-hidden text-center text-[clamp(4rem,18vw,16rem)] leading-none font-medium tracking-[-0.075em] select-none sm:mt-20"
          >
            coremvp
          </div>
          <div className="mt-8 flex flex-col items-start justify-between gap-6 text-xs text-gray-950 sm:mt-10 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link
                to="/"
                aria-label="CoreMVP home"
                className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
              >
                <LogoHeader />
              </Link>
              <span>© {new Date().getFullYear()} CoreMVP</span>
            </div>
            <nav
              aria-label="Footer legal"
              className="flex flex-wrap items-center gap-5"
            >
              <Link
                to={publicLinks.coremvpPrivacy}
                className="rounded-sm hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
              >
                Privacy
              </Link>
              <Link
                to={publicLinks.coremvpTerms}
                className="rounded-sm hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
              >
                Terms
              </Link>
              <a
                href="https://github.com/coremvp/tanstack-start"
                aria-label="CoreMVP TanStack Start on GitHub"
                className="grid size-8 place-items-center rounded-full border border-gray-900/10 bg-white/80 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
              >
                <Github aria-hidden="true" className="size-4" />
              </a>
            </nav>
          </div>
        </div>
      </Container>
    </footer>
  );
}
