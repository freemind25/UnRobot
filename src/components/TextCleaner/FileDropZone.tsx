import React, { useCallback, useState } from "react";
import { Upload, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { ZoneLabel } from "./Header";

interface FileDropZoneProps {
  onFileLoad: (content: string, fileName: string) => void;
  onError: (message: string) => void;
}

export const FileDropZone: React.FC<FileDropZoneProps> = ({ onFileLoad, onError }) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = useCallback(
    (file: File) => {
      if (!file.name.endsWith(".txt")) {
        onError("Seuls les fichiers .txt sont acceptés");
        return;
      }

      if (file.size > 10 * 1024 * 1024) {
        onError("Le fichier ne doit pas dépasser 10 Mo");
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        onFileLoad(content, file.name);
      };
      reader.onerror = () => {
        onError("Erreur lors de la lecture du fichier");
      };
      reader.readAsText(file, "UTF-8");
    },
    [onFileLoad, onError]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
      e.target.value = "";
    },
    [handleFile]
  );

  return (
    <div className="space-y-2">
      <ZoneLabel variant="machine">Import fichier</ZoneLabel>
      <div
        className={cn(
          "relative rounded-xl border-2 border-dashed p-6 transition-all duration-300 ease-smooth",
          isDragging
            ? "border-signal bg-signal/5"
            : "border-border hover:border-signal/30 hover:bg-accent/20"
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        role="region"
        aria-label="Zone de dépôt de fichier texte"
      >
      <input
        type="file"
        accept=".txt"
        onChange={handleInputChange}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        aria-label="Sélectionner un fichier texte"
      />
      
      <div className="flex flex-col items-center gap-3 pointer-events-none">
        <div
          className={cn(
            "p-3 rounded-xl transition-all duration-300",
            isDragging ? "bg-signal text-signal-foreground" : "bg-muted text-muted-foreground"
          )}
        >
          {isDragging ? <FileText className="w-6 h-6" /> : <Upload className="w-6 h-6" />}
        </div>
        
        <div className="text-center space-y-1">
          <p className="text-sm font-medium text-foreground font-machine">
            {isDragging ? "Déposez le fichier ici" : "Glissez-déposez votre fichier"}
          </p>
          <p className="text-xs text-muted-foreground">
            ou cliquez pour sélectionner un fichier .txt
          </p>
          <p className="text-[10px] text-muted-foreground/60 font-machine">
            10 Mo max
          </p>
        </div>
      </div>
    </div>
    </div>
  );
};
