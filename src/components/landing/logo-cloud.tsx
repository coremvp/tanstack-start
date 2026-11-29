import { clsx } from "clsx";
import { BlurFade } from "@/components/ui/blur-fade";

const STACK = [
  { name: "TanStack Start", href: "https://tanstack.com/start" },
  { name: "Supabase", href: "https://supabase.com/" },
  { name: "Stripe", href: "https://stripe.com/" },
  { name: "Polar", href: "https://polar.sh/" },
  { name: "Drizzle", href: "https://orm.drizzle.team/" },
  { name: "Vercel", href: "https://vercel.com/" },
] as const;

export function LogoCloud({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  return (
    <BlurFade inView>
      <div
        {...props}
        className={clsx(
          "flex flex-wrap items-center justify-center gap-x-8 gap-y-4 px-6 py-8 sm:py-10",
          className,
        )}
      >
        <span className="text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase">
          Built with
        </span>
        {STACK.map((item) => (
          <a
            key={item.name}
            href={item.href}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-semibold tracking-tight text-foreground transition-colors hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:text-base"
          >
            {item.name}
          </a>
        ))}
      </div>
    </BlurFade>
  );
}
