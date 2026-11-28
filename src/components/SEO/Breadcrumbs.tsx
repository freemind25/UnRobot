import { Helmet } from "react-helmet-async";

/* ── BreadcrumbList JSON-LD ────────────────────────────────────
   Utilisé sur chaque page interne (pas la homepage).
   Injecte un schéma BreadcrumbList via react-helmet-async.
   ────────────────────────────────────────────────────────────── */

const SITE_URL = "https://unrobot.app";
const SITE_NAME = "UnRobot";

interface BreadcrumbItem {
  name: string;
  path: string;
}

interface BreadcrumbsProps {
  /** Liste des éléments du fil d'Ariane (du 1er au dernier = page courante) */
  items: BreadcrumbItem[];
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ items }) => {
  const schema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };

  return (
    <Helmet>
      <script type="application/ld+json">{JSON.stringify(schema)}</script>
    </Helmet>
  );
};

/* ── Cartographie pages → breadcrumbs ────────────────────────── */
export const PAGE_BREADCRUMBS: Record<string, BreadcrumbItem[]> = {
  "/analyse": [{ name: "Accueil", path: "/" }, { name: "Analyse", path: "/analyse" }],
  "/intelligence": [
    { name: "Accueil", path: "/" },
    { name: "Intelligence", path: "/intelligence" },
  ],
  "/forensics": [{ name: "Accueil", path: "/" }, { name: "Forensics", path: "/forensics" }],
  "/labs": [{ name: "Accueil", path: "/" }, { name: "Labs", path: "/labs" }],
  "/innovation": [
    { name: "Accueil", path: "/" },
    { name: "Innovation Center", path: "/innovation" },
  ],
  "/knowledge": [
    { name: "Accueil", path: "/" },
    { name: "Knowledge Packs", path: "/knowledge" },
  ],
};

export default Breadcrumbs;