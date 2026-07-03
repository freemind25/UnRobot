import React from "react";

/* ── Topbar : U|R logo + nav mono ── */
const Topbar: React.FC = () => (
  <header className="sticky top-0 z-50 h-11 flex items-center px-4 sm:px-6 border-b border-white/[0.06] bg-encre">
    {/* Logo typographique U|R */}
    <a href="/" className="flex items-center gap-0 no-underline select-none">
      <span className="text-lg font-medium font-machine text-ambre">U</span>
      <span
        className="text-lg font-medium font-machine text-signal animate-blink-cursor"
        aria-hidden="true"
      >
        |
      </span>
      <span className="text-lg font-medium font-machine text-signal">R</span>
      <span className="ml-2 text-[11px] tracking-[0.04em] opacity-50 font-machine text-white">
        unrobot
      </span>
    </a>

    {/* Nav mono */}
    <nav className="ml-auto flex items-center gap-4 sm:gap-6" aria-label="Navigation principale">
      {(["Nettoyeur", "Humaniser", "Lab"] as const).map((label) => (
        <a
          key={label}
          href="#"
          onClick={(e) => e.preventDefault()}
          className="text-[11px] tracking-[0.05em] no-underline opacity-40 hover:opacity-70 transition-opacity font-machine text-white"
        >
          {label}
        </a>
      ))}
    </nav>
  </header>
);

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

/* ── Re-export du Header composé ── */
export const Header: React.FC = () => (
  <>
    <Topbar />
    <div className="px-4 sm:px-6 py-4 sm:py-5 animate-fade-in">
      <h1 className="text-2xl sm:text-3xl font-semibold mb-1 text-foreground font-human italic">
        La Ligne de Transformation
      </h1>
      <p className="text-sm text-muted-foreground max-w-lg leading-relaxed">
        Analysez, nettoyez et humanisez vos textes. Au seuil entre la langue des machines et celle des humains.
      </p>
    </div>
  </>
);