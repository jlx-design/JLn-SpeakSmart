import type { Metadata } from "next";
import { PageHero } from "@/components/marketing/page-shell";
import { FaqList, PricingCards } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "Pricing" };

export default function PricingPage() {
  return (
    <>
      <PageHero eyebrow="Pricing" title="Start practising for free" intro="Every account starts on the Free plan. Paid plans will be announced before they launch." />
      <section className="py-16 sm:py-20">
        <div className="container-page">
          <PricingCards />
        </div>
      </section>
      <section className="bg-surface py-16 sm:py-20">
        <div className="container-page">
          <FaqList />
        </div>
      </section>
    </>
  );
}
