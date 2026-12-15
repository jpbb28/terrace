"use client";

import Link from "next/link";
import { useLang } from "@/lib/LanguageContext";
import { faqsEn, faqsFr } from "@/data/faqs";

export default function FaqContent() {
  const { lang } = useLang();
  const faqs = lang === "fr" ? faqsFr : faqsEn;
  // Keep /blog answer-links within the current locale (/submit has no /fr route).
  const lp = (h: string) =>
    lang === "fr" && h.startsWith("/blog") ? `/fr${h}` : h;

  return (
    <div className="max-w-2xl mx-auto px-5 py-12">
      <p className="text-[11px] uppercase tracking-widest text-accent font-medium mb-2">
        FAQ
      </p>
      <h1 className="font-display text-3xl font-bold mb-2">
        {lang === "fr" ? "Questions fréquentes" : "Common questions"}
      </h1>
      <p className="text-sm text-muted mb-10">
        {lang === "fr"
          ? "Sur la saison de terrasse à Montréal, le site, et comment les données fonctionnent."
          : "About Montréal terrace season, the site, and how the data works."}
      </p>

      <div className="font-reading space-y-0">
        {faqs.map((faq, i) => (
          <div key={i} className="py-6 border-b border-border first:border-t">
            <h2 className="font-semibold text-foreground mb-2 text-base">
              {faq.q}
            </h2>
            <p className="text-sm text-foreground/70 leading-relaxed">
              {faq.a}
            </p>
            {faq.link && (
              <Link
                href={lp(faq.link.href)}
                className="inline-block mt-2 text-xs text-accent underline underline-offset-2 font-medium"
              >
                {faq.link.label}
              </Link>
            )}
          </div>
        ))}
        <div id="accessibility" className="py-6 border-b border-border">
          <h2 className="font-semibold text-foreground mb-2 text-base">
            {lang === "fr"
              ? "Le site est-il accessible?"
              : "Is the site accessible?"}
          </h2>
          <p className="text-sm text-foreground/70 leading-relaxed">
            {lang === "fr"
              ? "On vise la norme WCAG 2.2 niveau AA, la référence pour les sites accessibles. On vérifie chaque page avec des outils automatisés et au clavier. Les épingles de la carte se cliquent à la souris ou au doigt seulement; la liste à côté contient les mêmes terrasses. Si quelque chose ne fonctionne pas pour toi, écris-nous à "
              : "We aim to meet WCAG 2.2 level AA, the standard for accessible websites. We check every page with automated tools and by keyboard. The map pins work with a mouse or touch only; the list next to the map has the same terraces. If something doesn't work for you, email "}
            <a
              href="mailto:hello@terrasseseason.com"
              className="text-accent underline underline-offset-2 font-medium"
            >
              hello@terrasseseason.com
            </a>
            {lang === "fr" ? " et on va le corriger." : " and we'll fix it."}
          </p>
        </div>
        <div className="py-6 border-b border-border">
          <h2 className="font-semibold text-foreground mb-2 text-base">
            {lang === "fr" ? "Comment vous joindre?" : "How do I get in touch?"}
          </h2>
          <p className="text-sm text-foreground/70 leading-relaxed">
            {lang === "fr" ? "Écris-nous à " : "Email us at "}
            <a
              href="mailto:hello@terrasseseason.com"
              className="text-accent underline underline-offset-2 font-medium"
            >
              hello@terrasseseason.com
            </a>
            {lang === "fr" ? ", ou suis-nous sur " : ", or follow along on "}
            <a
              href="https://instagram.com/terrasseseason"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent underline underline-offset-2 font-medium"
            >
              Instagram (@terrasseseason)
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
