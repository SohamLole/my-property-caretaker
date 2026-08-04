import React from "react";
import PageHero from "@/components/PageHero";
import HowItWorksSection from "@/components/sections/HowItWorksSection";
import FinalCTA from "@/components/sections/FinalCTA";
import { IMAGES } from "@/data/content";

export default function HowItWorksPage() {
  return (
    <div data-testid="how-it-works-page">
      <PageHero
        eyebrow="How It Works"
        lines={["From first visit", "to continuous care"]}
        intro="A calm, structured process designed to earn your trust at every step — and keep it for years to come."
        image={IMAGES.remoteOwner}
      />
      <HowItWorksSection variant="full" />
      <FinalCTA />
    </div>
  );
}
