import { ArrowUpRight } from "lucide-react";
import { Link } from '@tanstack/react-router';

import { DashboardI18nProvider } from "@/components/dashboard/dashboard-i18n-provider";
import englishDashboardMessages from "@/i18n/messages/en.json";
import { DemoDashboard } from "@/components/dashboard/demo-dashboard";
import { PreviewProjectsList } from "@/components/projects/preview-projects";
import { OrangeGrain } from "@/components/landing/orange-grain";
import styles from "./hero-section.module.css";

export function HeroDashboardPreview({
  clearIntro = false,
}: {
  clearIntro?: boolean;
}) {
  return (
    <figure
      className={`${styles.preview} relative mx-auto max-w-6xl ${clearIntro ? "mt-16 sm:mt-20 lg:mt-28" : "mt-10 sm:mt-12"}`}
    >
      <OrangeGrain
        id="hero"
        className="pointer-events-none absolute -top-12 -right-20 size-80 sm:-top-16 sm:-right-24 sm:size-[480px] lg:-top-24 lg:size-[600px]"
      />
      <div
        aria-label="Interactive Projects demo"
        aria-describedby="hero-preview-caption"
        role="region"
        className="relative overflow-hidden rounded-xl border border-gray-200 bg-white shadow-[0_24px_80px_-24px_rgba(17,24,39,0.22)] sm:rounded-2xl"
      >
        <div
          aria-hidden="true"
          className="grid h-10 grid-cols-[1fr_auto_1fr] items-center border-b border-gray-200 bg-gray-50/80 px-4 text-[11px] sm:h-11 sm:px-5 sm:text-xs"
        >
          <div className="flex gap-1.5">
            <span className="size-2 rounded-full bg-gray-300" />
            <span className="size-2 rounded-full bg-gray-300" />
            <span className="size-2 rounded-full bg-gray-300" />
          </div>
          <span className="font-medium text-gray-600">Live preview</span>
          <span className="justify-self-end text-gray-500">Sample data</span>
        </div>
        <div className="min-h-[520px] [&_[data-slot=project-activity]]:hidden lg:min-h-[600px] xl:[&_[data-slot=project-activity]]:grid">
          <DashboardI18nProvider
            locale="en"
            messages={englishDashboardMessages}
          >
            <DemoDashboard embedded>
              <PreviewProjectsList headingLevel={2} />
            </DemoDashboard>
          </DashboardI18nProvider>
        </div>
      </div>
      <figcaption
        id="hero-preview-caption"
        className="relative mt-5 flex flex-col items-center justify-between gap-3 text-xs text-gray-500 sm:flex-row sm:text-sm"
      >
        <span>The shipped application, shown with sample data.</span>
        <Link
          to="/demo/dashboard/projects"
          className="group inline-flex min-h-8 items-center gap-1.5 font-medium text-gray-950 transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950"
        >
          Open preview
          <ArrowUpRight
            aria-hidden="true"
            className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none"
          />
        </Link>
      </figcaption>
    </figure>
  );
}
