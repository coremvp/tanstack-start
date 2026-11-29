"use client";

import { useUiLocale } from "@/components/ui/locale";

import { useTheme } from "next-themes";
import { Toaster as Sonner, ToasterProps } from "sonner";

const Toaster = ({ toastOptions, ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();
  const uiLocale = useUiLocale();

  return (
    <Sonner
      containerAriaLabel={uiLocale.notifications}
      toastOptions={{ closeButtonAriaLabel: uiLocale.close, ...toastOptions }}
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
