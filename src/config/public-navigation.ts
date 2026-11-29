import { publicLinks } from "@/config/public-links";

export type PublicNavigationItem = {
  label: string;
  href: string;
  description?: string;
};

export type PublicNavigationGroup = PublicNavigationItem & {
  id?: string;
  items?: readonly PublicNavigationItem[];
};

export const publicNavigation: readonly PublicNavigationGroup[] = [
  {
    id: "products",
    label: "Products",
    href: "/#product-showcases",
    items: [
      {
        label: "Authentication",
        href: "/signin",
        description: "Sign in, sign up, and manage sessions.",
      },
      {
        label: "Billing",
        href: "/pricing",
        description: "Checkout, subscriptions, and saved access.",
      },
      {
        label: "Deployment",
        href: "/docs/deployment",
        description: "Go from local development to production.",
      },
      {
        label: "Documentation",
        href: "/docs",
        description: "Search guides and find your next step.",
      },
      {
        label: "SEO",
        href: "/blog/seo-before-you-ship",
        description: "Metadata, social previews, and discovery.",
      },
    ],
  },
  {
    id: "solutions",
    label: "Solutions",
    href: "/#features",
    items: [
      {
        label: "One-time payments",
        href: "/pricing",
        description: "Test Checkout and persisted lifetime access.",
      },
      {
        label: "Subscriptions",
        href: "/pricing/subscription",
        description: "Recurring billing and customer portal flows.",
      },
      {
        label: "Content publishing",
        href: "/blog",
        description: "Publish product articles from the app.",
      },
      {
        label: "Deployment",
        href: "/docs/deployment",
        description: "Follow the managed Vercel and Supabase path.",
      },
    ],
  },
  {
    id: "company",
    label: "Company",
    href: publicLinks.coremvpHome,
    items: [
      {
        label: "About CoreMVP",
        href: publicLinks.coremvpHome,
        description: "See CoreMVP's open-source templates and guides.",
      },
      {
        label: "Blog",
        href: "/blog",
        description: "Read technical articles shipped with the template.",
      },
      {
        label: "FAQ",
        href: "/docs/reference/faq",
        description: "Get answers about setup and customization.",
      },
      {
        label: "View on GitHub",
        href: publicLinks.templateRepository,
        description: "Browse the Apache-2.0 source on GitHub.",
      },
    ],
  },
  { label: "Pricing", href: "/pricing" },
  { label: "Docs", href: "/docs" },
  { label: "Blog", href: "/blog" },
  { label: "Changelog", href: "/changelog" },
] as const;
