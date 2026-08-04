import React from "react";
import Hero from "@/components/Hero";
import TrustStrip from "@/components/sections/TrustStrip";
import Problem from "@/components/sections/Problem";
import Solution from "@/components/sections/Solution";
import ServicesSection from "@/components/sections/ServicesSection";
import TechPlatform from "@/components/sections/TechPlatform";
import HowItWorksSection from "@/components/sections/HowItWorksSection";
import Testimonials from "@/components/sections/Testimonials";
import Faqs from "@/components/sections/Faqs";
import FinalCTA from "@/components/sections/FinalCTA";

export default function Home() {
  return (
    <div data-testid="home-page">
      <Hero />
      <TrustStrip />
      <Problem />
      <Solution />
      <ServicesSection variant="home" />
      <TechPlatform />
      <HowItWorksSection variant="home" />
      <Testimonials />
      <Faqs />
      <FinalCTA />
    </div>
  );
}
