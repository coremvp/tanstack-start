import '@tanstack/react-start/server-only';

import { loader } from "fumadocs-core/source";
import { lucideIconsPlugin } from "fumadocs-core/source/lucide-icons";
import { docs } from "fumadocs-mdx:collections/server";
import { createElement } from "react";

import * as LucideIcons from "lucide-react";

export const source = loader({
  baseUrl: "/docs",
  source: docs.toFumadocsSource(),
  plugins: [lucideIconsPlugin()],
  icon(icon) {
    if (!icon) return;

    // Handle Lucide icons
    if (icon in LucideIcons) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return createElement((LucideIcons as any)[icon]);
    }
  },
});
