import React from "react";
import PageHero from "@/components/PageHero";
import ServicesSection from "@/components/sections/ServicesSection";
import LegacyPlanningSection from "@/components/sections/LegacyPlanningSection";
import LegalServicesNotice from "@/components/LegalServicesNotice";
import FinalCTA from "@/components/sections/FinalCTA";
import { IMAGES } from "@/data/content";

export default function ServicesPage() {
  return (
    <div data-testid="services-page">
      <PageHero
        eyebrow="Our Services"
        lines={["A complete circle", "of property stewardship"]}
        intro="Property care, legal coordination and legacy planning, brought together by one accountable team and documented in full."
        image={IMAGES.engineer}
      />
      <ServicesSection variant="full" />
      <LegacyPlanningSection />
      <LegalServicesNotice />
      <FinalCTA />
    </div>
  );
}
