/* ── Cartographie pages → breadcrumbs ──────────────────────────
   Données pures séparées du composant : un module qui n'exporte pas
   de composant est compatible avec le Fast Refresh.
   ────────────────────────────────────────────────────────────── */

export interface BreadcrumbItem {
  name: string;
  path: string;
}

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
