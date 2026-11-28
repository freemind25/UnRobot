import React from "react";

/* ── Zone label (réutilisable) ── */
export const ZoneLabel: React.FC<{
  children: React.ReactNode;
  variant: "machine" | "human";
}> = ({ children, variant }) => (
  <div
    className={`text-[9px] tracking-[0.12em] uppercase mb-2.5 ${
      variant === "machine" ? "font-machine text-signal/60" : "font-human italic text-ambre/60"
    }`}
  >
    {children}
  </div>
);

/* ── Score pill ── */
export const ScorePill: React.FC<{
  children: React.ReactNode;
  variant?: "ia" | "human";
}> = ({ children, variant = "ia" }) => (
  <span
    className={`inline-flex items-center text-[9px] font-machine px-2 py-0.5 rounded-full border ${
      variant === "ia"
        ? "bg-signal/10 text-signal border-signal/30"
        : "bg-ambre/10 text-ambre border-ambre/30"
    }`}
  >
    {children}
  </span>
);

/* ── Page header (sans topbar — la sidebar gère la nav) ── */
export const Header: React.FC<{ title?: string; subtitle?: string }> = ({
  title = "Intelligence Workspace",
  subtitle = "Analysez, nettoyez et humanisez vos textes.",
}) => (
  <div className="px-4 sm:px-6 py-4 sm:py-5 animate-fade-in">
    <div className="flex items-center gap-3 mb-1">
      <img
        src="/logo.png"
        alt="Logo UnRobot"
        className="h-8 sm:h-10 w-auto rounded-md"
      />
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-foreground font-human italic">
          {title}
        </h1>
        <p className="text-sm text-muted-foreground max-w-lg leading-relaxed">
          {subtitle}
        </p>
      </div>
    </div>
  </div>
);