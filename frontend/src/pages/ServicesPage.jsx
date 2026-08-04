import React from "react";
import PageHero from "@/components/PageHero";
import ServicesSection from "@/components/sections/ServicesSection";
import FinalCTA from "@/components/sections/FinalCTA";
import { IMAGES } from "@/data/content";

export default function ServicesPage() {
  return (
    <div data-testid="services-page">
      <PageHero
        eyebrow="Our Services"
        lines={["A complete circle", "of property stewardship"]}
        intro="Six disciplines, delivered by trained professionals and documented in full — so nothing about your property is ever left to chance."
        image={IMAGES.engineer}
      />
      <ServicesSection variant="full" />
      <FinalCTA />
    </div>
  );
}
