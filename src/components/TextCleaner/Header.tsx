import React from "react";

/* ── Topbar : U|R logo + nav mono ── */
const Topbar: React.FC = () => (
  <header
    className="sticky top-0 z-50 h-11 flex items-center px-4 sm:px-6 border-b border-white/[0.06]"
    style={{ background: "#0A0A0F" }}
  >
    {/* Logo typographique U|R */}
    <a href="/" className="flex items-center gap-0 no-underline select-none">
      <span
        className="text-lg font-medium"
        style={{ fontFamily: "'DM Mono', monospace", color: "#C17F4A" }}
      >
        U
      </span>
      <span
        className="text-lg font-medium animate-blink-cursor"
        style={{ fontFamily: "'DM Mono', monospace", color: "#6B4FBB" }}
        aria-hidden="true"
      >
        |
      </span>
      <span
        className="text-lg font-medium"
        style={{ fontFamily: "'DM Mono', monospace", color: "#6B4FBB" }}
      >
        R
      </span>
      <span
        className="ml-2 text-[11px] tracking-[0.04em] opacity-50"
        style={{ fontFamily: "'DM Mono', monospace", color: "#fff" }}
      >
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
          className="text-[11px] tracking-[0.05em] no-underline opacity-40 hover:opacity-70 transition-opacity"
          style={{ fontFamily: "'DM Mono', monospace", color: "#fff" }}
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
    className="text-[9px] tracking-[0.12em] uppercase mb-2.5"
    style={{
      fontFamily: variant === "machine" ? "'DM Mono', monospace" : "'Spectral', serif",
      fontStyle: variant === "human" ? "italic" : "normal",
      color: variant === "machine" ? "rgba(107,79,187,0.6)" : "rgba(193,127,74,0.6)",
    }}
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
    className="inline-flex items-center text-[9px] px-2 py-0.5 rounded-full"
    style={{
      fontFamily: "'DM Mono', monospace",
      background: variant === "ia" ? "rgba(107,79,187,0.12)" : "rgba(193,127,74,0.12)",
      color: variant === "ia" ? "#6B4FBB" : "#C17F4A",
      border: variant === "ia"
        ? "0.5px solid rgba(107,79,187,0.3)"
        : "0.5px solid rgba(193,127,74,0.3)",
    }}
  >
    {children}
  </span>
);

/* ── Re-export du Header composé ── */
export const Header: React.FC = () => (
  <>
    <Topbar />
    {/* Subtitle sous la topbar */}
    <div className="px-4 sm:px-6 py-4 sm:py-5 animate-fade-in">
      <h1
        className="text-2xl sm:text-3xl font-semibold mb-1 text-foreground"
        style={{ fontFamily: "'Spectral', serif", fontStyle: "italic" }}
      >
        La Ligne de Transformation
      </h1>
      <p className="text-sm text-muted-foreground max-w-lg leading-relaxed">
        Analysez, nettoyez et humanisez vos textes. Au seuil entre la langue des machines et celle des humains.
      </p>
    </div>
  </>
);