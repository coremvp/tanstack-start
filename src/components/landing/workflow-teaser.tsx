import { ArrowRight, Check, FileText, Folder } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Container } from "@/components/container";
import { SectionHeading } from "@/components/landing/section-heading";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  AnthropicLogo,
  LogoPill,
  OpenAILogo,
} from "@/components/landing/brand-logos";

// Mirrors the Development workflow in .agents/skills and .agents/workflows.
const coreSkills = ["development", "lead-agent", "code-agent", "review-agent"];

const phases = [
  { role: "Lead", task: "Plans the change" },
  { role: "Review", task: "Challenges the plan" },
  { role: "Code", task: "Builds and runs checks" },
  { role: "Review", task: "Inspects the result" },
] as const;

const handoff = [
  { label: "Working behavior", status: "Shown" },
  { label: "Review findings", status: "Resolved" },
  { label: "Checks that ran", status: "Listed" },
] as const;

export function WorkflowTeaser() {
  return (
    <section
      className="bg-white py-20 text-gray-950 sm:py-28"
      aria-labelledby="workflow-demo"
    >
      <Container>
        <div className="grid gap-10 px-6 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:items-center lg:gap-16">
          <div>
            <SectionHeading
              id="workflow-demo"
              title="Built for your coding agent."
              subtitle="Plan, build, review, verify."
            />
            <p className="mt-5 max-w-md text-base leading-7 text-gray-600">
              Open the repository in Claude Code or Codex and describe the
              change. The included Development workflow plans it, builds it,
              reviews it and runs the checks. You bring your own AI tool and
              model.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button
                asChild
                size="lg"
                className="h-11 rounded-full bg-gray-950 px-6 text-white hover:bg-gray-800"
              >
                <Link to="/docs/$" params={{ _splat: 'features/harness' }}>
                  See the workflow
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Link
                to="/docs/$" params={{ _splat: 'features/marketing' }}
                className="rounded-sm text-sm text-gray-600 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
              >
                Marketing skills
              </Link>
            </div>
          </div>
          <WorkflowDemoFigure />
        </div>
      </Container>
    </section>
  );
}

function WorkflowDemoFigure() {
  return (
    <figure className="min-w-0 rounded-2xl bg-[#f7f7f5] p-3 sm:p-6">
      <figcaption className="sr-only">
        An example request to the Development workflow, the Lead, Review and
        Code phases, and what comes back when the change is done.
      </figcaption>
      <div
        aria-hidden="true"
        className="mb-4 flex flex-wrap justify-center gap-2"
      >
        <LogoPill>
          <AnthropicLogo className="size-3.5" />
          Claude Code
        </LogoPill>
        <LogoPill>
          <OpenAILogo className="size-3.5" />
          Codex
        </LogoPill>
      </div>
      <div
        aria-hidden="true"
        className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:grid-rows-2"
      >
        <FigureStep step="01" label="Describe it" className="sm:row-span-2">
          <div className="rounded-lg border border-gray-200 px-3 py-2.5 text-xs leading-5">
            <span className="font-mono text-orange-700">/development</span> Add
            a description to Projects. Owners and admins can edit it; members
            can read it.
          </div>
          <p className="mt-1.5 text-[11px] text-gray-500">Example request</p>
          <div className="mt-3 space-y-1.5 rounded-lg border border-gray-200 px-3 py-2.5 font-mono text-[11px]">
            <p className="flex items-center gap-1.5 text-gray-500">
              <Folder className="size-3" />
              .agents/skills
            </p>
            {coreSkills.map((skill) => (
              <p
                key={skill}
                className="flex items-center gap-1.5 pl-4 text-gray-950"
              >
                <FileText className="size-3 text-gray-400" />
                {skill}
              </p>
            ))}
            <p className="pl-4 text-gray-500">+ 11 domain skills</p>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-lg bg-gray-950 px-3 py-2.5 text-xs text-white">
            <span className="flex items-center gap-2">
              <AnthropicLogo className="size-3.5" />
              <OpenAILogo className="size-3.5" />
              Run in your agent
            </span>
            <ArrowRight className="size-3.5" />
          </div>
        </FigureStep>
        <FigureStep step="02" label="The workflow runs">
          <ol className="space-y-2 text-xs">
            {phases.map((phase, index) => (
              <li key={phase.task} className="flex items-center gap-2.5">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-gray-100 font-mono text-[10px] text-gray-600">
                  {index + 1}
                </span>
                <span className="w-12 shrink-0 font-medium">{phase.role}</span>
                <span className="min-w-0 text-gray-500">{phase.task}</span>
              </li>
            ))}
          </ol>
        </FigureStep>
        <FigureStep step="03" label="You get back">
          <div className="space-y-2 text-xs">
            {handoff.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3"
              >
                <span className="text-gray-500">{row.label}</span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                  <Check className="size-3" />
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
