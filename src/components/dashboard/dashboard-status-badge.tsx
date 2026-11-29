import {
  CircleAlert,
  CircleCheck,
  CircleMinus,
  TriangleAlert,
} from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";

const tones = {
  positive: { icon: CircleCheck, variant: "positive" },
  warning: { icon: TriangleAlert, variant: "warning" },
  destructive: { icon: CircleAlert, variant: "destructive" },
  neutral: { icon: CircleMinus, variant: "outline" },
} as const;

export function DashboardStatusBadge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: keyof typeof tones;
}) {
  const { icon: Icon, variant } = tones[tone];
  return (
    <Badge variant={variant}>
      <Icon aria-hidden="true" />
      {children}
    </Badge>
  );
}
