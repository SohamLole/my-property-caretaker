import React from "react";
import PageHero from "@/components/PageHero";
import WhyChooseUsSection from "@/components/sections/WhyChooseUsSection";
import FinalCTA from "@/components/sections/FinalCTA";
import { IMAGES } from "@/data/content";

export default function WhyChooseUsPage() {
  return (
    <div data-testid="why-choose-us-page">
      <PageHero
        eyebrow="Why Choose Us"
        lines={["Experience you can see", "in every decision"]}
        intro="Builders, lawyers and property specialists work together through one accountable relationship, with every step documented."
        image={IMAGES.legal}
      />
      <WhyChooseUsSection variant="full" />
      <FinalCTA />
    </div>
  );
}
