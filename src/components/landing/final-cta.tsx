import { ArrowRight } from "lucide-react";
import { Link } from '@tanstack/react-router';

import { Container } from "@/components/container";
import { SectionHeading } from "@/components/landing/section-heading";
import { BlurFade } from "@/components/ui/blur-fade";

import { publicLinks } from "@/config/public-links";

export function FinalCta() {
  return (
    <section className="bg-background py-20 sm:py-28">
      <Container>
        <div className="rounded-3xl bg-card px-7 py-14 text-center sm:px-12 sm:py-20">
          <SectionHeading
            className="mx-auto max-w-3xl"
            title="The foundation is here."
            subtitle="The next move is yours."
          />
          <BlurFade
            inView
            delay={0.1}
            className="mt-9 flex flex-col justify-center gap-3 sm:flex-row"
          >
            <Link
              to="/docs/$" params={{ _splat: "" }}
              className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-background px-7 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Explore the Docs
            </Link>
            <Link
              to={publicLinks.templateRepository}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              View on GitHub <ArrowRight className="size-4" />
            </Link>
          </BlurFade>
        </div>
      </Container>
    </section>
  );
}
