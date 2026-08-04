import React from "react";
import SectionHeader from "@/components/sections/SectionHeader";
import { Reveal } from "@/components/Reveal";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { FAQS } from "@/data/content";

export default function Faqs() {
  return (
    <section data-testid="faqs" className="bg-parchment py-16 md:py-20 lg:py-28">
      <div className="container-lux grid gap-14 lg:grid-cols-[0.8fr_1.2fr]">
        <SectionHeader
          chapter="07"
          eyebrow="Questions"
          lines={["Answers, before", "you even ask"]}
          intro="Everything you need to understand how stewardship works — and why it feels different."
        />

        <Reveal>
          <Accordion type="single" collapsible defaultValue="item-0" className="w-full">
            {FAQS.map((f, i) => (
              <AccordionItem key={i} value={`item-${i}`} data-testid={`faq-item-${i}`} className="border-b border-line">
                <AccordionTrigger className="py-6 text-left font-serif text-xl font-medium text-ink hover:no-underline hover:text-forest [&[data-state=open]]:text-forest">
                  {f.q}
                </AccordionTrigger>
                <AccordionContent className="pb-6 font-sans text-base leading-relaxed text-stone">
                  {f.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </div>
    </section>
  );
}
