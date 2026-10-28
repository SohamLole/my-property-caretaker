import React from "react";
import { Scale } from "lucide-react";

export default function LegalServicesNotice() {
  return (
    <section className="bg-parchment py-14 md:py-16" aria-label="How our team works">
      <div className="container-lux">
        <div className="mx-auto grid max-w-5xl items-center gap-7 rounded-[24px] border border-line bg-white p-7 shadow-[0_16px_40px_-32px_rgba(30,71,53,0.25)] sm:p-9 md:grid-cols-[210px_minmax(0,1fr)] md:gap-9 md:p-10">
          <div className="flex flex-col items-center text-center md:items-start md:text-left">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-parchment text-forest">
              <Scale aria-hidden="true" className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-serif text-2xl font-semibold leading-tight text-ink">One team for the whole process</h2>
          </div>
          <div className="border-t border-line pt-6 md:border-l md:border-t-0 md:py-1 md:pl-9">
            <p className="font-sans text-sm leading-7 text-ink/85">
              My Property Caretaker brings builders and lawyers together to handle your property care,
              documentation and legacy plans from the first discussion through execution. You work with one
              team throughout.
            </p>
            <p className="mt-3 font-sans text-sm leading-7 text-stone">
              We are a property stewardship company, not a law firm. Where legal advice, drafting or
              representation forms part of your plan, enrolled advocates handle that work while our team
              manages the full process with you.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
