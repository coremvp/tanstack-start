import { createFileRoute } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

import { BillingTeaser } from '@/components/landing/billing-teaser';
import { TeamsTeaser } from '@/components/landing/teams-teaser';
import { WorkflowTeaser } from '@/components/landing/workflow-teaser';
import { Container } from "@/components/container";
import { FaqSection } from "@/components/landing/faq-section";
import { FeaturesSection } from "@/components/landing/features-section";
import { FinalCta } from "@/components/landing/final-cta";
import { HeroSection } from "@/components/landing/hero-section";
import { LatestBlogPosts } from "@/components/landing/latest-blog-posts";
import { LatestChanges } from "@/components/landing/latest-changes";
import { LogoCloud } from "@/components/landing/logo-cloud";
import { ProductShowcases } from "@/components/landing/product-showcases";
import {
  LandingTechnicalField,
  LandingTechnicalSection,
} from "@/components/landing/technical-grid";
import { siteConfig } from "@/config/site.config";
import { createPublicMetadata } from "@/lib/seo";

const metadata = createPublicMetadata({
  title: siteConfig.name,
  description: siteConfig.description,
  path: "/",
  absoluteTitle: true,
});

function HomePage() {
  const { posts, changes, billingDemo } = Route.useLoaderData();
  return (
    <main className="relative isolate overflow-hidden bg-white text-gray-950">
      <LandingTechnicalField />
      <LandingTechnicalSection>
        <HeroSection billingDemo={billingDemo} />
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <ProductShowcases showDemoLinks={billingDemo} />
      </LandingTechnicalSection>
      {billingDemo && <>
        <LandingTechnicalSection><BillingTeaser /></LandingTechnicalSection>
        <LandingTechnicalSection><TeamsTeaser /></LandingTechnicalSection>
        <LandingTechnicalSection><WorkflowTeaser /></LandingTechnicalSection>
      </>}
      <LandingTechnicalSection>
        <Container>
          <LogoCloud />
        </Container>
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <FeaturesSection />
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <LatestBlogPosts posts={posts} />
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <FaqSection billingDemo={billingDemo} />
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <LatestChanges pages={changes} />
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <FinalCta />
      </LandingTechnicalSection>
    </main>
  );
}

const getHome = createServerFn({ method: 'GET' }).handler(async () => {
  const { getLandingSummaries } = await import('@/lib/landing.server');
  const { isDemoBillingProviderSelectorEnabled } = await import('@/config/payments');
  return { ...getLandingSummaries(), billingDemo: isDemoBillingProviderSelectorEnabled() };
});
export const Route = createFileRoute('/_marketing/')({
  loader: () => getHome(),
  head: () => metadata,
  component: HomePage,
});
