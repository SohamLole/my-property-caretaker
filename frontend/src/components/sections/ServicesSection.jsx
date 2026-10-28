import React from "react";
import HomeServicesPreview from "@/components/sections/HomeServicesPreview";
import ServicesShowcase from "@/components/sections/ServicesShowcase";

export default function ServicesSection({ variant = "home" }) {
  return variant === "full" ? <ServicesShowcase /> : <HomeServicesPreview />;
}
