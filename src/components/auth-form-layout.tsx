import type { ComponentProps, ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from '@tanstack/react-router';

import { LogoHeader } from "@/components/logo";
import { publicLinks } from "@/config/public-links";
import { cn } from "@/lib/utils";

export function AuthFormLayout({
  children,
  title,
  description,
  className,
  ...props
}: Omit<ComponentProps<"div">, "title"> & {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative flex min-h-svh flex-col bg-background p-6 sm:p-8 lg:p-12",
        className,
      )}
      {...props}
    >
      <header className="flex items-center justify-between gap-4">
        <Link
          to="/"
          aria-label="CoreMVP home"
          className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <LogoHeader />
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-sm text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          Back to site
        </Link>
      </header>
      <div className="flex flex-1 items-center justify-center py-12">
        <div className="flex w-full max-w-sm flex-col gap-8">
          <div className="flex flex-col gap-3">
            <h1 className="text-balance text-3xl leading-[1.1] font-medium tracking-[-0.04em] sm:text-4xl">
              {title}
            </h1>
            <p className="text-sm text-muted-foreground sm:text-base">
              {description}
            </p>
          </div>
          {children}
        </div>
      </div>
      <p className="mx-auto max-w-sm text-center text-xs leading-5 text-muted-foreground">
        By continuing, you agree to our{" "}
        <Link
          to={publicLinks.coremvpTerms}
          className="underline underline-offset-4 hover:text-foreground"
        >
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link
          to={publicLinks.coremvpPrivacy}
          className="underline underline-offset-4 hover:text-foreground"
        >
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
