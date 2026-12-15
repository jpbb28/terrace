import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";
import FaqContent from "./FaqContent";
import { faqsEn } from "@/data/faqs";

export const metadata: Metadata = {
  title: "FAQ – Terrasse Season",
  description:
    "Common questions about Montréal terrace season: when they open, dog-friendly rules, heated terraces, how the hours work, and more.",
  alternates: {
    canonical: "https://terrasseseason.com/faq",
    languages: {
      "en-CA": "https://terrasseseason.com/faq",
      "fr-CA": "https://terrasseseason.com/fr/faq",
      "x-default": "https://terrasseseason.com/faq",
    },
  },
  openGraph: {
    title: "FAQ – Terrasse Season",
    description: "Common questions about Montréal terrace season.",
    url: "https://terrasseseason.com/faq",
    locale: "en_CA",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  inLanguage: "en-CA",
  mainEntity: faqsEn.map((faq) => ({
    "@type": "Question",
    name: faq.q,
    acceptedAnswer: { "@type": "Answer", text: faq.a },
  })),
};

export default function FaqPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="min-h-screen bg-background">
        <SiteNav pageLang="en" altHref="/fr/faq" />
        <main>
          <FaqContent />
        </main>
      </div>
    </>
  );
}
