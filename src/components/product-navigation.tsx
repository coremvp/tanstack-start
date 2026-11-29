"use client";

import { Link } from '@tanstack/react-router';
import { useState } from "react";

import type { PublicNavigationItem } from "@/config/public-navigation";
import {
  AuthenticationPreview,
  BillingPreview,
  DeploymentPreview,
  DocumentationPreview,
  SeoPreview,
} from "@/components/landing/product-showcases";
import styles from "@/components/landing/product-showcases.module.css";

const previews = {
  Authentication: AuthenticationPreview,
  Billing: BillingPreview,
  Deployment: DeploymentPreview,
  Documentation: DocumentationPreview,
  SEO: SeoPreview,
};

export function ProductNavigationPanel({
  items,
}: {
  items: readonly PublicNavigationItem[];
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = items[activeIndex];
  const Preview = previews[active.label as keyof typeof previews];
  const dark = active.label === "Deployment";

  return (
    <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-4 p-3">
      <nav aria-label="Product capabilities" className="flex flex-col gap-0.5">
        {items.map((item, index) => (
          <Link
            key={item.href}
            to={item.href}
            onMouseEnter={() => setActiveIndex(index)}
            onFocus={() => setActiveIndex(index)}
            data-selected={activeIndex === index}
            className="rounded-lg px-3 py-3 transition-colors hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-950 data-[selected=true]:bg-[#f5f5f3]"
          >
            <span className="block text-base font-normal leading-6 tracking-tight text-gray-950">
              {item.label}
            </span>
            <span className="mt-0.5 block text-xs leading-5 text-gray-500">
              {item.description}
            </span>
          </Link>
        ))}
      </nav>
      <div
        aria-hidden="true"
        className={`${styles.bento} relative flex min-h-84 items-center justify-center overflow-hidden rounded-xl px-6 ${dark ? "bg-[#171717] text-white" : "bg-[#f7f7f5] text-gray-950"}`}
      >
        <div
          key={active.label}
          className="flex w-full items-center justify-center"
        >
          <Preview />
        </div>
      </div>
    </div>
  );
}
