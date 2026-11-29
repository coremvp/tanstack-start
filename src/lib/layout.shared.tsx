import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";
import { ArrowUpRight } from "lucide-react";

import { GithubIcon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { publicLinks } from "@/config/public-links";

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: (
        <div className="flex items-center gap-2">
          <Logo className="size-5" />
          <span className="font-semibold">CoreMVP</span>
        </div>
      ),
    },
    links: [
      {
        text: "View on GitHub",
        icon: <ArrowUpRight aria-hidden="true" />,
        url: publicLinks.templateRepository,
        external: true,
      },
      {
        type: "icon",
        label: "GitHub",
        text: "GitHub",
        icon: <GithubIcon />,
        url: "https://github.com/coremvp/tanstack-start",
        secondary: true,
      },
    ],
  };
}
