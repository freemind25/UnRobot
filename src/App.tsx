import React, { Suspense, lazy } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { I18nProvider } from "@/i18n";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AppShell } from "@/components/AppShell";
import { AnalysisProvider } from "@/contexts/AnalysisContext";
// Code-splitting : chaque route dans son propre chunk (P5 — le bundle
// principal dépassait 1,2 Mo, recharts/jspdf/knowledge tirés eager).
const Index = lazy(() => import("./pages/Index"));
const Analyse = lazy(() => import("./pages/Analyse"));
const Intelligence = lazy(() => import("./pages/Intelligence"));
const Forensics = lazy(() => import("./pages/Forensics"));
const Labs = lazy(() => import("./pages/Labs"));
const InnovationCenter = lazy(() => import("./pages/InnovationCenter"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

/** Fallback de chargement de route (design cohérent avec le shell). */
const RouteLoader: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center" role="status" aria-live="polite">
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 rounded-full border-2 border-signal/30 border-t-signal animate-spin" />
      <span className="text-[11px] tracking-[0.12em] uppercase font-machine text-white/40">
        Chargement
      </span>
    </div>
  </div>
);

const App = () => (
  <HelmetProvider>
    <BrowserRouter>
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
        <I18nProvider>
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <Sonner position="top-center" richColors closeButton />
            <ErrorBoundary>
              <AnalysisProvider>
                <AppShell>
                  <Suspense fallback={<RouteLoader />}>
                  <Routes>
                    <Route path="/" element={<Index />} />
                    <Route path="/analyse" element={<Analyse />} />
                    <Route path="/intelligence" element={<Intelligence />} />
                    <Route path="/forensics" element={<Forensics />} />
                    <Route path="/labs" element={<Labs />} />
                    <Route path="/innovation" element={<InnovationCenter />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                  </Suspense>
                </AppShell>
              </AnalysisProvider>
            </ErrorBoundary>
          </TooltipProvider>
        </QueryClientProvider>
        </I18nProvider>
      </ThemeProvider>
    </BrowserRouter>
  </HelmetProvider>
);

export default App;