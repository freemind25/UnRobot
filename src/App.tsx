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
import Index from "./pages/Index";
import Analyse from "./pages/Analyse";
import Intelligence from "./pages/Intelligence";
import Forensics from "./pages/Forensics";
import Labs from "./pages/Labs";
import InnovationCenter from "./pages/InnovationCenter";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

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
                  <Routes>
                    <Route path="/" element={<Index />} />
                    <Route path="/analyse" element={<Analyse />} />
                    <Route path="/intelligence" element={<Intelligence />} />
                    <Route path="/forensics" element={<Forensics />} />
                    <Route path="/labs" element={<Labs />} />
                    <Route path="/innovation" element={<InnovationCenter />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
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