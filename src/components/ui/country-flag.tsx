import "flag-icons/css/flag-icons.min.css";

import { resolveCountryLocation } from "@/lib/country-locations";
import { cn } from "@/lib/utils";

export function CountryFlag({
  country,
  className,
}: {
  country: string;
  className?: string;
}) {
  const location = resolveCountryLocation(country);
  if (!location) return null;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "fi shrink-0 rounded-xs text-sm ring-1 ring-border/70",
        `fi-${location.code.toLowerCase()}`,
        className,
      )}
    />
  );
}
