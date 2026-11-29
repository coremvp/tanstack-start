import { ArrowUpRight } from "lucide-react";
import { Link } from '@tanstack/react-router';

import { OrangeGrain } from "@/components/landing/orange-grain";
import { PlusGrid, PlusGridIcon } from "@/components/plus-grid";

export function AuthCover() {
  return (
    <aside className="relative isolate hidden min-h-svh overflow-hidden border-l bg-gray-50/70 text-gray-950 md:flex">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 inset-y-0 z-10 lg:inset-x-14"
      >
        <PlusGrid showSideDots className="isolate h-full">
          <div className="absolute inset-x-0 inset-y-6 border-y border-dashed border-black/10 lg:inset-y-8">
            <PlusGridIcon placement="top left" tone="accent" />
            <PlusGridIcon placement="top right" tone="accent" />
            <PlusGridIcon placement="bottom left" tone="accent" />
            <PlusGridIcon placement="bottom right" tone="accent" />
          </div>
        </PlusGrid>
      </div>
      <OrangeGrain
        id="auth"
        className="pointer-events-none absolute top-[max(22rem,42%)] -right-56 size-[760px] lg:-right-52 lg:size-[960px]"
      />
      <div className="relative flex min-w-0 flex-1 flex-col justify-between gap-16 p-10 lg:p-14">
        <div className="flex flex-col gap-10 px-6 lg:px-8">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-gray-600">
            Your next product starts here
          </p>
          <h2 className="max-w-lg text-balance text-4xl leading-[1.08] font-medium tracking-[-0.05em] lg:text-5xl xl:text-6xl">
            Build on the foundation.
            <span className="block text-gray-500">Make it yours.</span>
          </h2>
          <Link
            to="/docs/$" params={{ _splat: "getting-started" }}
            className="group inline-flex w-fit items-center gap-2 rounded-sm text-sm text-gray-700 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950"
          >
            Explore the foundation
            <ArrowUpRight
              aria-hidden="true"
              className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none"
            />
          </Link>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none select-none text-[clamp(4rem,12vw,10rem)] leading-none font-medium tracking-[-0.075em]"
        >
          coremvp
        </div>
      </div>
    </aside>
  );
}
