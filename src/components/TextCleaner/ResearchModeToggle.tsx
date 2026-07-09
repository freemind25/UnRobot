import React from "react";
import { GraduationCap } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { RESEARCH_MODE } from "@/lib/researchMode";

interface ResearchModeToggleProps {
  active: boolean;
  onToggle: (active: boolean) => void;
}

export const ResearchModeToggle: React.FC<ResearchModeToggleProps> = ({
  active,
  onToggle,
}) => (
  <div className="flex items-center gap-3">
    <Switch
      checked={active}
      onCheckedChange={onToggle}
      className={
        active
          ? "data-[state=checked]:bg-amber-500"
          : ""
      }
    />
    <button
      type="button"
      onClick={() => onToggle(!active)}
      className="flex items-center gap-1.5 text-sm cursor-pointer select-none"
    >
      <GraduationCap
        className={`w-4 h-4 ${active ? "text-amber-500" : "text-muted-foreground"}`}
      />
      <span className={active ? "text-amber-500 font-medium" : "text-muted-foreground"}>
        {RESEARCH_MODE.label}
      </span>
    </button>
    {active && (
      <span className="text-xs text-muted-foreground">
        {RESEARCH_MODE.description}
      </span>
    )}
  </div>
);