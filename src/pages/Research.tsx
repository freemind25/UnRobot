import React, { useState, lazy, Suspense } from "react";
import { Helmet } from "react-helmet-async";
import { Header } from "@/components/TextCleaner/Header";
import { Button } from "@/components/ui/button";
import {
  Search, BookOpen, Network, FileText, BarChart3, ShieldCheck, Wrench,
} from "lucide-react";

const OpenAlexSearch = lazy(() => import("@/components/TextCleaner/OpenAlexSearch").then(m => ({ default: m.OpenAlexSearch })));
const ReferenceManager = lazy(() => import("@/components/TextCleaner/ReferenceManager").then(m => ({ default: m.ReferenceManager })));
const NotesGraph = lazy(() => import("@/components/TextCleaner/NotesGraph").then(m => ({ default: m.NotesGraph })));
const ManuscriptEditor = lazy(() => import("@/components/TextCleaner/ManuscriptEditor").then(m => ({ default: m.ManuscriptEditor })));
const StatsWorkbench = lazy(() => import("@/components/TextCleaner/StatsWorkbench").then(m => ({ default: m.StatsWorkbench })));
const AiAudit = lazy(() => import("@/components/TextCleaner/AiAudit").then(m => ({ default: m.AiAudit })));

type TabId = "search" | "refs" | "notes" | "manuscript" | "stats" | "audit";

const TABS: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: "search", label: "Recherche", icon: Search },
  { id: "refs", label: "Références", icon: BookOpen },
  { id: "notes", label: "Notes & Graphe", icon: Network },
  { id: "manuscript", label: "Manuscrit", icon: FileText },
  { id: "stats", label: "Statistiques", icon: BarChart3 },
  { id: "audit", label: "Audit IA", icon: ShieldCheck },
];

const Fallback = () => (
  <div className="p-6 rounded-lg border border-border bg-card/80 animate-pulse">
    <div className="h-4 w-48 bg-muted rounded mb-3" />
    <div className="h-2 w-full bg-muted rounded" />
  </div>
);

const Research: React.FC = () => {
  const [tab, setTab] = useState<TabId>("search");

  return (
    <>
      <Helmet>
        <title>Recherche — UnRobot</title>
        <meta name="description" content="Recherche de papers, gestion de références, notes, manuscrit, statistiques, audit." />
      </Helmet>
      <div className="min-h-screen">
        <Header title="Recherche" subtitle="Découvrez, organisez et publiez vos recherches." />
        <div className="container mx-auto max-w-5xl px-4 sm:px-6 pb-12 space-y-5">
          <div className="flex gap-1 p-1 rounded-lg bg-card/50 border border-border w-fit overflow-x-auto">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors font-machine whitespace-nowrap flex items-center gap-1.5 ${
                    tab === t.id ? "bg-signal/10 text-signal" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <React.Suspense fallback={<Fallback />}>
            {tab === "search" && <OpenAlexSearch />}
            {tab === "refs" && <ReferenceManager />}
            {tab === "notes" && <NotesGraph />}
            {tab === "manuscript" && <ManuscriptEditor />}
            {tab === "stats" && <StatsWorkbench />}
            {tab === "audit" && <AiAudit />}
          </React.Suspense>
        </div>
      </div>
    </>
  );
};

export default Research;
