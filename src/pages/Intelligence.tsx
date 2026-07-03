import React from "react";
import { Helmet } from "react-helmet-async";
import { useAnalysis } from "@/contexts/AnalysisContext";
import { Header } from "@/components/TextCleaner/Header";

const Intelligence: React.FC = () => {
  const a = useAnalysis();
  return (
    <>
      <Helmet><title>Intelligence — UnRobot</title></Helmet>
      <div className="min-h-screen">
        <Header title="Intelligence" subtitle="Humanisez vos textes avec contrôle total." />
        <div className="container mx-auto max-w-4xl px-4 sm:px-6 pb-12">
          <p className="text-sm text-muted-foreground">
            {a.text ? `${a.wordCount} mots — mode : ${a.mode}` : "Collez un texte pour commencer."}
          </p>
        </div>
      </div>
    </>
  );
};

export default Intelligence;