"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

function useHoverState() {
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [previousId, setPreviousId] = React.useState<string | null>(null);
  const [transitionDirection, setTransitionDirection] = React.useState<
    "left" | "right" | null
  >(null);
  const timeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  // Define the order of navigation items for transition direction
  const navOrder = React.useMemo(
    () => ["products", "solutions", "developer", "company"],
    [],
  );

  const clearHoverTimeout = React.useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const setActive = React.useCallback(
    (id: string | null) => {
      clearHoverTimeout();

      if (id && activeId && id !== activeId) {
        // Determine transition direction
        const currentIndex = navOrder.indexOf(activeId);
        const newIndex = navOrder.indexOf(id);

        if (currentIndex !== -1 && newIndex !== -1) {
          setTransitionDirection(newIndex > currentIndex ? "right" : "left");
        } else {
          setTransitionDirection(null);
        }

        setPreviousId(activeId);
      } else {
        setTransitionDirection(null);
        setPreviousId(null);
      }

      setActiveId(id);
    },
    [clearHoverTimeout, activeId, navOrder],
  );

  const scheduleClose = React.useCallback(() => {
    clearHoverTimeout();
    timeoutRef.current = setTimeout(() => {
      setActiveId(null);
      setPreviousId(null);
      setTransitionDirection(null);
    }, 150);
  }, [clearHoverTimeout]);

  React.useEffect(() => {
    return () => {
      clearHoverTimeout();
    };
  }, [clearHoverTimeout]);

  return {
    activeId,
    previousId,
    transitionDirection,
    setActive,
    scheduleClose,
    clearHoverTimeout,
  };
}

export type BoxSize = "small" | "medium" | "long" | "large";

export interface BoxItem {
  id: string;
  title: string;
  description?: string;
  href: string;
  icon?: React.ElementType;
  size?: BoxSize;
  render?: React.ReactNode;
}

export interface BoxGroupProps {
  items: BoxItem[];
}

type NavbarContextType = {
  activeId: string | null;
  previousId: string | null;
  transitionDirection: "left" | "right" | null;
  setActive: (id: string | null) => void;
  scheduleClose: () => void;
  clearHoverTimeout: () => void;
  registerContent: (id: string, content: React.ReactNode) => void;
  registerNavigation: (ref: HTMLDivElement | null) => void;
  registerFirstItem: (ref: HTMLElement | null) => void;
};

const NavbarContext = React.createContext<NavbarContextType>({
  activeId: null,
  previousId: null,
  transitionDirection: null,
  setActive: () => {},
  scheduleClose: () => {},
  clearHoverTimeout: () => {},
  registerContent: () => {},
  registerNavigation: () => {},
  registerFirstItem: () => {},
});

export function PopoverNavbar({
  children,
  className,
  wideIds = [],
}: {
  children: React.ReactNode;
  className?: string;
  wideIds?: readonly string[];
}) {
  const [contentMap, setContentMap] = React.useState<
    Record<string, React.ReactNode>
  >({});
  const [navOffset, setNavOffset] = React.useState<number>(0);
  const {
    activeId,
    previousId,
    transitionDirection,
    setActive,
    scheduleClose,
    clearHoverTimeout,
  } = useHoverState();
  const navbarRef = React.useRef<HTMLDivElement>(null);
  const navigationRef = React.useRef<HTMLDivElement>(null);
  const firstItemRef = React.useRef<HTMLElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);

  // Calculate the offset of the first navigation item relative to the navbar container
  React.useEffect(() => {
    const updateNavOffset = () => {
      if (navbarRef.current && firstItemRef.current) {
        const navbarRect = navbarRef.current.getBoundingClientRect();
        const firstItemRect = firstItemRef.current.getBoundingClientRect();
        const offset = firstItemRect.left - navbarRect.left;
        setNavOffset(offset);
      }
    };

    updateNavOffset();
    window.addEventListener("resize", updateNavOffset);
    return () => window.removeEventListener("resize", updateNavOffset);
  }, []);

  const registerContent = React.useCallback(
    (id: string, content: React.ReactNode) => {
      setContentMap((prev) => {
        const newMap = { ...prev };
        newMap[id] = content;
        return newMap;
      });
    },
    [],
  );

  const registerNavigation = React.useCallback((ref: HTMLDivElement | null) => {
    navigationRef.current = ref;
  }, []);

  const registerFirstItem = React.useCallback((ref: HTMLElement | null) => {
    firstItemRef.current = ref;

    // Update offset when first item ref changes
    if (navbarRef.current && ref) {
      const navbarRect = navbarRef.current.getBoundingClientRect();
      const firstItemRect = ref.getBoundingClientRect();
      const offset = firstItemRect.left - navbarRect.left;
      setNavOffset(offset);
    }
  }, []);

  return (
    <NavbarContext.Provider
      value={{
        activeId,
        previousId,
        transitionDirection,
        setActive,
        scheduleClose,
        clearHoverTimeout,
        registerContent,
        registerNavigation,
        registerFirstItem,
      }}
    >
      <div
        className="relative h-full"
        onMouseLeave={scheduleClose}
        onFocusCapture={clearHoverTimeout}
        onBlurCapture={scheduleClose}
        onKeyDownCapture={(event) => {
          if (event.key === "Escape" && activeId) {
            event.preventDefault();
            const trigger = event.currentTarget.querySelector<HTMLElement>(
              `[data-popover-trigger="${CSS.escape(activeId)}"]`,
            );
            trigger?.focus();
            setActive(null);
          }
        }}
      >
        <div
          ref={navbarRef}
          className={cn("relative z-50", className)}
          onMouseEnter={clearHoverTimeout}
        >
          {children}
        </div>

        {/* Dropdown content */}
        <div
          ref={contentRef}
          className={cn(
            "absolute top-full z-40 overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl transition-all duration-200 ease-out",
            activeId && wideIds.includes(activeId)
              ? "w-[min(52rem,100%)]"
              : "w-140",
            activeId
              ? "translate-y-2 opacity-100"
              : "-translate-y-1 pointer-events-none opacity-0",
          )}
          style={{
            left:
              activeId && wideIds.includes(activeId)
                ? `min(${navOffset}px, max(0px, calc(100% - 52rem)))`
                : `${navOffset}px`,
          }}
          onMouseEnter={clearHoverTimeout}
          onMouseLeave={scheduleClose}
        >
          <div className="relative">
            {activeId && (
              <div
                className={cn(
                  "p-2 transition-transform duration-200 ease-out",
                  transitionDirection === "right" && "animate-slide-in-right",
                  transitionDirection === "left" && "animate-slide-in-left",
                )}
              >
                {contentMap[activeId]}
              </div>
            )}
          </div>
        </div>
      </div>
    </NavbarContext.Provider>
  );
}

export function PopoverNavbarTrigger({
  children,
  id,
  className,
  href,
  isFirst = false,
}: {
  children: React.ReactNode;
  id: string;
  className?: string;
  href?: string;
  isFirst?: boolean;
}) {
  const { activeId, setActive, registerFirstItem } =
    React.useContext(NavbarContext);
  const isActive = activeId === id;
  const triggerRef = React.useRef<HTMLAnchorElement>(null);

  // Register as first item if marked as such
  React.useEffect(() => {
    if (isFirst && triggerRef.current) {
      registerFirstItem(triggerRef.current);
    }
  }, [isFirst, registerFirstItem]);

  // Handle hover events
  const handleMouseEnter = () => {
    setActive(id);
  };

  return (
    <a
      ref={triggerRef}
      type="button"
      data-popover-trigger={id}
      data-active={isActive}
      className={cn(
        "group flex items-center gap-1 rounded-full px-3 py-2 text-sm font-medium leading-6 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isActive
          ? "bg-muted text-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
        className,
      )}
      onMouseEnter={handleMouseEnter}
      onFocus={handleMouseEnter}
      aria-haspopup="menu"
      aria-expanded={isActive}
      href={href}
    >
      {children}
    </a>
  );
}

export function PopoverNavbarLink({
  children,
  href,
  className,
}: {
  children: React.ReactNode;
  href: string;
  className?: string;
}) {
  return (
    <a
      href={href}
      className={cn(
        "rounded-full px-3 py-2 text-sm font-medium leading-6 text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {children}
    </a>
  );
}

export function SmallBox({
  title,
  href,
  icon: Icon,
  className,
}: Omit<BoxItem, "id" | "size" | "description"> & { className?: string }) {
  return (
    <a
      href={href}
      className={cn(
        "group relative flex h-full flex-col rounded-md bg-muted/50 p-2 transition-colors duration-150 hover:bg-muted",
        className,
      )}
    >
      {Icon && (
        <div className="mb-1">
          <Icon className="h-3 w-3 text-muted-foreground transition-colors duration-150 group-hover:text-primary" />
        </div>
      )}
      <h3 className="text-xs font-medium text-foreground">{title}</h3>
      <span className="absolute inset-0" aria-hidden="true" />
    </a>
  );
}

export function PopoverBox({
  title,
  description,
  href,
  icon: Icon,
  size = "medium",
  className,
  children,
}: BoxItem & { className?: string; children?: React.ReactNode }) {
  // If this is a small box that should contain 4 small boxes
  if (size === "small" && children) {
    return (
      <div className={cn("col-span-2 h-full rounded-xl", className)}>
        <div className="grid grid-cols-2 gap-1.5 h-full">{children}</div>
      </div>
    );
  }

  return (
    <a
      href={href}
      className={cn(
        "group relative flex flex-col rounded-lg bg-muted/50 p-3 transition-colors duration-150 hover:bg-muted",
        {
          "col-span-1 h-20": size === "medium",
          "col-span-2 h-20": size === "long",
          "col-span-2 h-32": size === "large",
        },
        className,
      )}
    >
      <div className="flex flex-col justify-between h-full">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {Icon && (
              <Icon className="h-4 w-4 flex-shrink-0 text-muted-foreground transition-colors duration-150 group-hover:text-primary" />
            )}
            <h3 className="text-sm font-medium text-foreground">{title}</h3>
          </div>
          {description && (
            <p className="line-clamp-2 text-xs text-muted-foreground">
              {description}
            </p>
          )}
        </div>
      </div>
      <span className="absolute inset-0" aria-hidden="true" />
    </a>
  );
}

export function PopoverBoxGroup({ items }: BoxGroupProps) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {items.map((item) =>
        item.render ? (
          <React.Fragment key={item.id}>{item.render}</React.Fragment>
        ) : (
          <PopoverBox key={item.id} {...item} />
        ),
      )}
    </div>
  );
}

export function PopoverNavbarNavigation({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { registerNavigation } = React.useContext(NavbarContext);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    registerNavigation(ref.current);
  }, [registerNavigation]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function PopoverNavbarContent({
  children,
  id,
  boxGroups,
}: {
  children?: React.ReactNode;
  id: string;
  boxGroups?: BoxGroupProps[];
}) {
  const { registerContent } = React.useContext(NavbarContext);

  React.useEffect(() => {
    const content = boxGroups ? (
      <div className="space-y-4">
        {boxGroups.map((group, index) => (
          <PopoverBoxGroup key={`${id}-group-${index}`} {...group} />
        ))}
      </div>
    ) : (
      children
    );

    registerContent(id, content);
  }, [id, children, registerContent, boxGroups]);

  // This component doesn't render anything directly
  return null;
}
