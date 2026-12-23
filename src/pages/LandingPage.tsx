import React from 'react';
import { Hero } from '../components/hero/Hero';
import { AboutBento } from '../components/about/AboutBento';
import { CatalogSection } from '../components/catalog/CatalogSection';
import { BenefitsSection } from '../components/benefits/BenefitsSection';
import { PricingSection } from '../components/pricing/PricingSection';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { AdSlotZone } from '../components/ads/AdSlotZone';

export const LandingPage: React.FC = () => {
  useScrollReveal('landing');

  return (
    <main>
      <Hero />
      <AdSlotZone slotId="after_hero" pageType="landing" />
      <AboutBento />
      <CatalogSection />
      <AdSlotZone slotId="mid_page" pageType="landing" lazy />
      <BenefitsSection />
      <AdSlotZone slotId="before_pricing" pageType="landing" lazy />
      <PricingSection />
    </main>
  );
};
