import { ArrowUpRight, ChevronDown } from "lucide-react";
import { Link } from '@tanstack/react-router';

import { LogoHeader } from "@/components/logo";
import { MobileUserNav } from "@/components/mobile-nav";
import { ProductNavigationPanel } from "@/components/product-navigation";
import {
  PopoverNavbar,
  PopoverNavbarContent,
  PopoverNavbarLink,
  PopoverNavbarNavigation,
  PopoverNavbarTrigger,
} from "@/components/ui/popover-navbar";
import { UserButtons } from "@/components/user-buttons";
import { publicLinks } from "@/config/public-links";
import {
  publicNavigation,
  type PublicNavigationItem,
} from "@/config/public-navigation";

function NavigationPanel({
  items,
}: {
  items: readonly PublicNavigationItem[];
}) {
  return (
    <div className="grid grid-cols-2 gap-1 p-2">
      {items.map((item) => (
        <Link
          key={item.href}
          to={item.href}
          className="group rounded-xl p-4 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex items-center justify-between gap-3 text-sm font-semibold text-foreground">
            {item.label}
            <ArrowUpRight className="size-3.5 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </span>
          {item.description ? (
            <span className="mt-1.5 block text-xs leading-5 text-muted-foreground">
              {item.description}
            </span>
          ) : null}
        </Link>
      ))}
    </div>
  );
}

export function Header() {
  return (
    <header className="relative z-40 border-b border-border/70 bg-background/95 backdrop-blur">
      <div className="mx-auto h-16 max-w-7xl px-6 lg:px-8">
        <PopoverNavbar
          wideIds={["products"]}
          className="flex h-16 w-full items-center gap-7"
        >
          <Link
            to="/"
            aria-label="CoreMVP home"
            className="shrink-0 rounded-md text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LogoHeader />
          </Link>

          <PopoverNavbarNavigation className="hidden items-center gap-1 lg:flex">
            {publicNavigation.map((item, index) =>
              item.id && item.items ? (
                <PopoverNavbarTrigger
                  key={item.id}
                  id={item.id}
                  href={item.href}
                  isFirst={index === 0}
                >
                  {item.label}
                  <ChevronDown className="size-3.5 transition-transform duration-200 group-data-[active=true]:rotate-180" />
                </PopoverNavbarTrigger>
              ) : (
                <PopoverNavbarLink key={item.href} href={item.href}>
                  {item.label}
                </PopoverNavbarLink>
              ),
            )}
          </PopoverNavbarNavigation>

          <div className="ml-auto flex items-center gap-2">
            <UserButtons />
            <Link
              to={publicLinks.templateRepository}
              className="hidden h-9 items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:inline-flex"
            >
              View on GitHub
            </Link>
            <MobileUserNav />
          </div>

          {publicNavigation.map((item) =>
            item.id && item.items ? (
              <PopoverNavbarContent key={item.id} id={item.id}>
                {item.id === "products" ? (
                  <ProductNavigationPanel items={item.items} />
                ) : (
                  <NavigationPanel items={item.items} />
                )}
              </PopoverNavbarContent>
            ) : null,
          )}
        </PopoverNavbar>
      </div>
    </header>
  );
}
