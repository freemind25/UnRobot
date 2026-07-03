import React from "react";
import { useLocation, Link } from "react-router-dom";
import {
  LayoutDashboard,
  ScanSearch,
  Brain,
  Fingerprint,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Navigation items ─────────────────────────────────────────── */

interface NavItem {
  label: string;
  icon: React.ElementType;
  href: string;
  zone: "machine" | "human";
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/", zone: "machine" },
  { label: "Analyse", icon: ScanSearch, href: "/analyse", zone: "machine" },
  { label: "Intelligence", icon: Brain, href: "/intelligence", zone: "human" },
  { label: "Forensics", icon: Fingerprint, href: "/forensics", zone: "machine" },
];

/* ── Sidebar ──────────────────────────────────────────────────── */

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed = false,
  onToggle,
}) => {
  const location = useLocation();
  const activePath = location.pathname;

  return (
    <aside
      className={cn(
        "sticky top-0 h-screen flex flex-col bg-encre border-r border-white/[0.06] transition-all duration-200 z-40",
        collapsed ? "w-14" : "w-52",
      )}
    >
      {/* Logo */}
      <div className="h-11 flex items-center px-3 border-b border-white/[0.06] shrink-0">
        <Link to="/" className="flex items-center gap-0 no-underline select-none">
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
      <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto" aria-label="Navigation principale">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePath === item.href ||
            (item.href !== "/" && activePath.startsWith(item.href));
          return (
            <Link
              key={item.href}
              to={item.href}
              className={cn(
                "flex items-center gap-2.5 px-2 py-2 rounded-lg text-[12px] no-underline transition-colors font-machine",
                active
                  ? item.zone === "human"
                    ? "bg-ambre/10 text-ambre"
                    : "bg-signal/10 text-signal"
                  : "text-white/40 hover:text-white/70 hover:bg-white/[0.04]",
              )}
              title={collapsed ? item.label : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Zone indicator */}
      {!collapsed && (
        <div className="px-3 pb-2 space-y-1">
          <div className="text-[9px] tracking-[0.12em] uppercase font-machine text-signal/40 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-signal/40" />
            Machine
          </div>
          <div className="text-[9px] tracking-[0.12em] uppercase font-human italic text-ambre/40 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-ambre/40" />
            Humain
          </div>
        </div>
      )}

      {/* Collapse toggle */}
      <div className="py-3 px-2 border-t border-white/[0.06] shrink-0">
        <button
          type="button"
          onClick={onToggle}
          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-[10px] text-white/20 hover:text-white/40 hover:bg-white/[0.04] transition-colors font-machine"
          aria-label={collapsed ? "Ouvrir la sidebar" : "Réduire la sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <>
              <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Réduire</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
};