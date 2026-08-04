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
        lines={["The rare blend of", "builder and litigator"]}
        intro="We combine construction mastery, legal foresight and disciplined technology into a single, accountable partnership for your property."
        image={IMAGES.legal}
      />
      <WhyChooseUsSection variant="full" />
      <FinalCTA />
    </div>
  );
}
