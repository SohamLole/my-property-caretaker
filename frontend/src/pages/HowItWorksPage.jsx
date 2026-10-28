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
        lines={["From first call", "to care you can follow"]}
        intro="See what you share, what we do and what you receive at every stage of your property or legacy plan."
        image={IMAGES.remoteOwner}
      />
      <HowItWorksSection variant="full" />
      <FinalCTA />
    </div>
  );
}
