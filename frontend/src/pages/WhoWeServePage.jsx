import React from "react";
import PageHero from "@/components/PageHero";
import WhoWeServeSection from "@/components/sections/WhoWeServeSection";
import FinalCTA from "@/components/sections/FinalCTA";
import { IMAGES } from "@/data/content";

export default function WhoWeServePage() {
  return (
    <div data-testid="who-we-serve-page">
      <PageHero
        eyebrow="Who We Serve"
        lines={["Trusted by those", "who cannot be there"]}
        intro="From NRIs and senior citizens to banks, builders and family trusts — we care for property on behalf of those who value it most."
        image={IMAGES.mansion}
      />
      <WhoWeServeSection variant="full" />
      <FinalCTA />
    </div>
  );
}
