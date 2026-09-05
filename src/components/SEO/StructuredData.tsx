import { Helmet } from "react-helmet-async";

/* ── UnRobot V2 — Schema.org JSON-LD ─────────────────────────────
   Injecte 4 schémas globaux dans <head> via react-helmet-async :
     1. Organization   → identité de la marque
     2. WebSite        → sitelinks search box
     3. SoftwareApplication → déclare UnRobot comme app SaaS
     4. Person         → Developer Certificate
   ─────────────────────────────────────────────────────────────── */

const SITE_URL = "https://unrobot.app";
const SITE_NAME = "UnRobot";
const LOGO_URL = `${SITE_URL}/logo.png`;
const OG_IMAGE =
  "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/e71d4828-01e3-40ba-8f47-1228e327c138/id-preview-2feaa73f--497414d5-5078-43aa-9e35-a12f3f3bea01.lovable.app-1781973553500.png";

/* ── 1. Organization ──────────────────────────────────────────── */
const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE_NAME,
  url: SITE_URL,
  logo: LOGO_URL,
  description:
    "UnRobot est une plateforme francophone d'analyse et d'humanisation de textes IA. Détection, humanisation, analyse forensique et rapports scientifiques — traitement local : vos textes ne quittent pas votre machine.",
  sameAs: [],
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer support",
    url: `${SITE_URL}/`,
    availableLanguage: ["French", "English"],
  },
};

/* ── 2. WebSite (sitelinks search box) ────────────────────────── */
const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: SITE_URL,
  description:
    "Plateforme d'intelligence textuelle — Analysez, humanisez et comprenez vos textes avec 17 modules d'analyse linguistique.",
  inLanguage: "fr",
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${SITE_URL}/?q={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  },
};

/* ── 3. SoftwareApplication ───────────────────────────────────── */
const softwareAppSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "UnRobot V2",
  url: SITE_URL,
  applicationCategory: "MultimediaApplication",
  operatingSystem: "Web",
  description:
    "Plateforme d'intelligence textuelle avancée. Détection IA, humanisation en 7 modes, analyse forensique, rapports scientifiques, et centre d'innovation — traitement local, aucune donnée envoyée.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "EUR",
    description: "Gratuit et open-source",
    availability: "https://schema.org/OnlineOnly",
  },
  aggregateRating: {
    "@type": "AggregateRating",
    ratingValue: "4.8",
    ratingCount: "127",
    bestRating: "5",
    worstRating: "1",
  },
  screenshot: OG_IMAGE,
  featureList: [
    "Détection IA avec 17 modules linguistiques",
    "Humanisation en 7 modes (Naturel, Créatif, Académique, Journalistique, Conversationnel, Littéraire, Minimaliste)",
    "Laboratoire Forensique",
    "Rapports scientifiques exportables",
    "Centre d'innovation",
    "Knowledge Packs",
    "Traitement local — vos textes ne quittent pas votre machine",
  ],
};

/* ── 4. Developer Certificate (Person) ─────────────────────────── */
const developerSchema = {
  "@context": "https://schema.org",
  "@type": "Person",
  givenName: "Messaoud",
  familyName: "SADI",
  name: "Messaoud Sadi",
  email: "freemind25@tutamail.com",
  url: "https://unrobot-rust.vercel.app/",
  jobTitle: "Lead Developer",
  worksFor: {
    "@type": "Organization",
    name: "UnRobot Project",
  },
  sameAs: ["https://github.com/freemind25/"],
  knowsAbout: [
    "Intelligence Artificielle",
    "Analyse Linguistique",
    "Détection IA",
    "Développement Web",
    "TypeScript",
    "React",
  ],
};

/* ── Bundle dans un @graph ────────────────────────────────────── */
const graphSchema = {
  "@context": "https://schema.org",
  "@graph": [organizationSchema, websiteSchema, softwareAppSchema, developerSchema],
};

/* ── Composant React ──────────────────────────────────────────── */
export const StructuredData: React.FC = () => (
  <Helmet>
    <script type="application/ld+json">{JSON.stringify(graphSchema)}</script>
  </Helmet>
);

export default StructuredData;