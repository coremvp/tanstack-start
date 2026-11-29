"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";

import { cn } from "@/lib/utils";
import { pricingProviderCookie, type PaymentProvider } from "@/types/payments";

export function PricingProviderSelector({
  provider,
  mode,
}: {
  provider: PaymentProvider;
  mode: "lifetime" | "subscription";
}) {
  useEffect(() => {
    // Session-only display preference, never a checkout or access credential.
    document.cookie = `${pricingProviderCookie}=${provider}; Path=/; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
  }, [provider]);

  const path = mode === "lifetime" ? "/pricing" : "/pricing/subscription";
  return (
    <nav
      aria-label="Payment provider"
      className="inline-flex rounded-full border border-gray-200 bg-gray-50 p-0.5"
    >
      {(["stripe", "polar"] as const).map((choice) => (
        <Link
          key={choice}
          to={path}
          search={{ provider: choice }}
          aria-current={provider === choice ? "page" : undefined}
          className={cn(
            "flex h-7 min-w-16 items-center justify-center rounded-full px-3 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700",
            provider === choice
              ? "bg-white font-semibold text-gray-950 shadow-sm"
              : "text-gray-600 hover:text-gray-950",
          )}
        >
          {choice === "stripe" ? "Stripe" : "Polar"}
        </Link>
      ))}
    </nav>
  );
}

export function TestCardNumber({ number }: { number: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  return (
    <div className="flex h-8 items-center gap-1">
      <span className="font-mono text-[13px] tabular-nums whitespace-nowrap text-gray-950 sm:text-sm">
        {number}
      </span>
      <button
        type="button"
        onClick={() =>
          void navigator.clipboard
            .writeText(number.replaceAll(" ", ""))
            .then(() => setCopied(true))
        }
        aria-label={copied ? "Card number copied" : "Copy card number"}
        className="grid size-7 shrink-0 place-items-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-950"
      >
        {copied ? (
          <Check aria-hidden="true" className="size-3.5" />
        ) : (
          <Copy aria-hidden="true" className="size-3.5" />
        )}
      </button>
    </div>
  );
}
