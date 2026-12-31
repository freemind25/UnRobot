import React, { useEffect, useCallback } from "react";
import { useLocation, Link } from "react-router-dom";
import {
  LayoutDashboard,
  ScanSearch,
  Brain,
  Fingerprint,
  FlaskConical,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
  X,
  Menu,
  Globe,
  Download,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n/useTranslation";
import { isTauri, promptAndInstallUpdate } from "@/lib/tauri";

/* ── Navigation items ─────────────────────────────────────────── */

interface NavItem {
  /** Clé i18n (fr.ts/en.ts → section nav) */
  labelKey: string;
  icon: React.ElementType;
  href: string;
  zone: "machine" | "human";
}

const NAV_ITEMS: NavItem[] = [
  { labelKey: "nav.dashboard", icon: LayoutDashboard, href: "/", zone: "machine" },
  { labelKey: "nav.analyse", icon: ScanSearch, href: "/analyse", zone: "machine" },
  { labelKey: "nav.intelligence", icon: Brain, href: "/intelligence", zone: "human" },
  { labelKey: "nav.forensics", icon: Fingerprint, href: "/forensics", zone: "machine" },
  { labelKey: "nav.labs", icon: FlaskConical, href: "/labs", zone: "human" },
  { labelKey: "nav.innovation", icon: Lightbulb, href: "/innovation", zone: "machine" },
  { labelKey: "nav.research", icon: FlaskConical, href: "/research", zone: "machine" },
];

/* ── SidebarContent (shared desktop + mobile) ──────────────────── */

interface SidebarContentProps {
  collapsed: boolean;
  onToggle: () => void;
  onNavClick?: () => void;
}

const SidebarContent: React.FC<SidebarContentProps> = ({
  collapsed,
  onToggle,
  onNavClick,
}) => {
  const location = useLocation();
  const activePath = location.pathname;
  const { t, lang, setLang } = useTranslation();
  const [updating, setUpdating] = React.useState(false);

  return (
    <>
      {/* Logo */}
      <div className="h-11 flex items-center px-3 border-b border-white/[0.06] shrink-0">
        <Link
          to="/"
          className="flex items-center gap-0 no-underline select-none"
          onClick={onNavClick}
        >
          <span className="text-lg font-medium font-machine text-ambre">U</span>
          <span className="text-lg font-medium font-machine text-signal animate-blink-cursor" aria-hidden="true">|</span>
          <span className="text-lg font-medium font-machine text-signal">R</span>
          {!collapsed && (
            <span className="ml-2 text-[11px] tracking-[0.04em] opacity-50 font-machine text-white">
              unrobot
            </span>
          )}
        </Link>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto" aria-label={t("sidebar.navigation")}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePath === item.href ||
            (item.href !== "/" && activePath.startsWith(item.href));
          return (
            <Link
              key={item.href}
              to={item.href}
              onClick={onNavClick}
              className={cn(
                "flex items-center gap-2.5 px-2 py-2 rounded-lg text-[12px] no-underline transition-colors font-machine focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-signal)] focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                active
                  ? item.zone === "human"
                    ? "bg-ambre/10 text-ambre"
                    : "bg-signal/10 text-signal"
                  : "text-white/60 hover:text-white/80 hover:bg-white/[0.04]",
              )}
              title={collapsed ? t(item.labelKey) : undefined}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span>{t(item.labelKey)}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Zone indicator */}
      {!collapsed && (
        <div className="px-3 pb-2 space-y-1">
          <div className="text-[9px] tracking-[0.12em] uppercase font-machine text-signal/40 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-signal/40" />
            {t("sidebar.machine")}
          </div>
          <div className="text-[9px] tracking-[0.12em] uppercase font-human italic text-ambre/40 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-ambre/40" />
            {t("sidebar.human")}
          </div>
        </div>
      )}

      {/* Footer : langue + réduction */}
      <div className="py-3 px-2 border-t border-white/[0.06] shrink-0 flex flex-col gap-1">
        {isTauri() && (
          <button
            type="button"
            disabled={updating}
            onClick={async () => {
              setUpdating(true);
              try {
                await promptAndInstallUpdate(t);
              } finally {
                setUpdating(false);
              }
            }}
            className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-[10px] text-white/50 hover:text-white/60 hover:bg-white/[0.04] transition-colors font-machine focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-signal)] focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50"
            aria-label={t("updater.check")}
            title={t("updater.check")}
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span>{updating ? t("updater.updating") : t("updater.check")}</span>}
          </button>
        )}
        <button
          type="button"
          onClick={() => setLang(lang === "fr" ? "en" : "fr")}
          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-[10px] text-white/50 hover:text-white/60 hover:bg-white/[0.04] transition-colors font-machine focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-signal)] focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          aria-label={t("lang.toggle")}
          title={t("lang.toggle")}
        >
          <Globe className="w-3.5 h-3.5 shrink-0" />
          {!collapsed && <span>{t("lang.current")}</span>}
        </button>
        <button
          type="button"
          onClick={onToggle}
          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-[10px] text-white/50 hover:text-white/60 hover:bg-white/[0.04] transition-colors font-machine focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-signal)] focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          aria-label={collapsed ? t("sidebar.expandSidebar") : t("sidebar.collapseSidebar")}
        >
          {collapsed ? (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <>
              <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
              <span>{t("sidebar.collapse")}</span>
            </>
          )}
        </button>
      </div>
    </>
  );
};

/* ── Desktop Sidebar (≥ lg) ───────────────────────────────────── */

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed = false,
  onToggle = () => {},
}) => (
  <aside
    className={cn(
      "hidden lg:flex sticky top-0 h-screen flex-col bg-encre border-r border-white/[0.06] transition-all duration-200 z-40",
      collapsed ? "w-14" : "w-52",
    )}
    aria-label="Sidebar de navigation"
  >
    <SidebarContent collapsed={collapsed} onToggle={onToggle} />
  </aside>
);

/* ── Mobile hamburger (exported for AppShell) ──────────────────── */

export const MobileMenuButton: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      className="lg:hidden fixed top-3 left-3 z-50 p-2 rounded-lg bg-encre/90 backdrop-blur-sm border border-white/[0.06] text-white/60 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-signal)] focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      aria-label={t("sidebar.openMenu")}
    >
      <Menu className="w-5 h-5" />
    </button>
  );
};

/* ── Mobile sidebar overlay ───────────────────────────────────── */

export const MobileSidebar: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { t } = useTranslation();
  /* Lock body scroll when open */
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  /* Close on Escape */
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    },
    [onClose],
  );
  useEffect(() => {
    if (open) window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, handleKeyDown]);

  if (!open) return null;

  return (
    <div className="lg:hidden fixed inset-0 z-50">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      {/* Sidebar drawer */}
      <aside
        className={cn(
          "absolute top-0 left-0 h-full w-64 flex flex-col bg-encre border-r border-white/[0.06] z-50",
          "animate-slide-in-right",
        )}
        role="dialog"
        aria-modal="true"
        aria-label={t("sidebar.navMenu")}
      >
        {/* Close button */}
        <div className="absolute top-2.5 right-2.5">
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-white/50 hover:text-white/70 hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-signal)] focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            aria-label={t("sidebar.closeMenu")}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <SidebarContent
          collapsed={false}
          onToggle={onClose}
          onNavClick={onClose}
        />
      </aside>
    </div>
  );
};