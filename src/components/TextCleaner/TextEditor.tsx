import React, { useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { ZoneLabel } from "./Header";

interface TextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  readOnly?: boolean;
}

export const TextEditor: React.FC<TextEditorProps> = ({
  value,
  onChange,
  placeholder = "Collez ou tapez votre texte ici…",
  className,
  readOnly = false,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isFocused, setIsFocused] = React.useState(false);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.max(300, textarea.scrollHeight)}px`;
    }
  }, [value]);

  return (
    <div className={cn("relative", className)}>
      <ZoneLabel variant="machine">Saisie texte</ZoneLabel>

      <div className="relative">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          readOnly={readOnly}
          aria-label="Zone de saisie de texte"
          className={cn(
            "w-full min-h-[180px] sm:min-h-[300px] p-4 sm:p-6 rounded-xl resize-none",
            "bg-card border transition-all duration-200 ease-smooth",
            "font-machine text-sm leading-relaxed text-foreground",
            "placeholder:font-human placeholder:italic placeholder:text-muted-foreground/50",
            "shadow-inner-soft",
            isFocused
              ? "border-signal/40 ring-2 ring-signal/10"
              : "border-border",
            readOnly && "bg-muted cursor-default",
          )}
          spellCheck={false}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        />

        {/* Blinking cursor seam — brand element */}
        {value.length === 0 && !isFocused && (
          <span
            className="absolute left-6 top-7 text-lg font-machine text-signal/40 animate-blink-cursor pointer-events-none select-none"
            aria-hidden="true"
          >
            |
          </span>
        )}

        {/* Character count */}
        {value.length > 0 && (
          <div className="absolute bottom-3 right-3 text-[10px] text-muted-foreground/50 font-machine bg-background/60 px-1.5 py-0.5 rounded">
            {value.length.toLocaleString("fr-FR")} caractères
          </div>
        )}
      </div>
    </div>
  );
};