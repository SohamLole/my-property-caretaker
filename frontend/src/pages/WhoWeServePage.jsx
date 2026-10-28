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
        intro="From NRIs and senior citizens to banks, builders, families and private trusts — we protect property today and help coordinate how it serves the next generation."
        image={IMAGES.mansion}
      />
      <WhoWeServeSection variant="full" />
      <FinalCTA />
    </div>
  );
}
