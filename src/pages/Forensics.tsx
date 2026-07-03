import React from "react";
import { Helmet } from "react-helmet-async";
import { useAnalysis } from "@/contexts/AnalysisContext";
import { Header } from "@/components/TextCleaner/Header";

const Forensics: React.FC = () => {
  const a = useAnalysis();
  return (
    <>
      <Helmet><title>Forensics — UnRobot</title></Helmet>
      <div className="min-h-screen">
        <Header title="Forensics" subtitle="Corrections et examen forensique." />
        <div className="container mx-auto max-w-4xl px-4 sm:px-6 pb-12">
          <p className="text-sm text-muted-foreground">
            {a.text ? `${a.wordCount} mots` : "Collez un texte pour commencer."}
          </p>
        </div>
      </div>
    </>
  );
};

export default Forensics;