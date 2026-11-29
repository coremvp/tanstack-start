import { CheckCircle2 } from "lucide-react";

import { Container } from "@/components/container";

const proofSteps = [
  ["Setup readiness", "./coremvp env sync"],
  ["Authentication flow", "./coremvp e2e auth"],
  ["Billing flow", "./coremvp e2e billing:lifetime"],
  [
    "Production application",
    "./coremvp prod e2e smoke https://<your-production-domain>",
  ],
] as const;

export function TechnicalProofSection() {
  return (
    <section
      className="bg-muted/35 py-20 sm:py-28"
      aria-labelledby="proof-heading"
    >
      <Container>
        <div className="grid items-center gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <div>
            <p className="text-sm font-semibold tracking-[0.16em] text-muted-foreground uppercase">
              Technical proof
            </p>
            <h2
              id="proof-heading"
              className="mt-4 text-4xl font-normal tracking-[-0.04em] text-foreground sm:text-5xl"
            >
              Built to prove itself.
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-8 text-muted-foreground">
              The template includes customer-facing commands for setup, local
              product flows, database checks, and production verification.
            </p>
          </div>
          <div className="overflow-hidden rounded-3xl border border-foreground/15 bg-foreground text-background shadow-2xl">
            <div className="flex items-center gap-2 border-b border-background/10 px-5 py-4">
              <span className="size-2.5 rounded-full bg-background/25" />
              <span className="size-2.5 rounded-full bg-background/25" />
              <span className="size-2.5 rounded-full bg-background/25" />
              <span className="ml-2 font-mono text-xs text-background/50">
                project readiness
              </span>
            </div>
            <div className="divide-y divide-background/10">
              {proofSteps.map(([label, command]) => (
                <div
                  key={label}
                  className="grid gap-2 px-5 py-5 sm:grid-cols-[10rem_1fr] sm:px-7"
                >
                  <p className="flex items-center gap-2 text-sm font-medium text-background/70">
                    <CheckCircle2 className="size-4" />
                    {label}
                  </p>
                  <code className="overflow-x-auto font-mono text-sm text-background">
                    {command}
                  </code>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
