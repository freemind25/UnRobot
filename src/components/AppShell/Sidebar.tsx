import React, { useState } from "react";
import {
  BarChart3,
  ScanSearch,
  FlaskConical,
  Fingerprint,
  Clock,
  FileText,
  Settings,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Navigation items ─────────────────────────────────────────── */

interface NavItem {
  label: string;
  icon: React.ElementType;
  href: string;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", icon: BarChart3, href: "/" },
  { label: "Analyse", icon: ScanSearch, href: "/analyse" },
  { label: "Labs", icon: FlaskConical, href: "/labs" },
  { label: "Forensics", icon: Fingerprint, href: "/forensics" },
  { label: "Historique", icon: Clock, href: "/historique" },
  { label: "Rapports", icon: FileText, href: "/rapports" },
];

const SETTINGS_ITEM: NavItem = { label: "Paramètres", icon: Settings, href: "/parametres" };

/* ── Sidebar ──────────────────────────────────────────────────── */

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
  activePath?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed = false,
  onToggle,
  activePath = "/",
}) => (
  <aside
    className={cn(
      "sticky top-0 h-screen flex flex-col bg-encre border-r border-white/[0.06] transition-all duration-200 z-40",
      collapsed ? "w-14" : "w-52",
    )}
  >
    {/* Logo */}
    <div className="h-11 flex items-center px-3 border-b border-white/[0.06] shrink-0">
      <a href="/" className="flex items-center gap-0 no-underline select-none">
        <span className="text-lg font-medium font-machine text-ambre">U</span>
        <span className="text-lg font-medium font-machine text-signal animate-blink-cursor" aria-hidden="true">|</span>
        <span className="text-lg font-medium font-machine text-signal">R</span>
        {!collapsed && (
          <span className="ml-2 text-[11px] tracking-[0.04em] opacity-50 font-machine text-white">
            unrobot
          </span>
        )}
      </a>
    </div>

    {/* Nav */}
    <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto" aria-label="Navigation principale">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activePath === item.href;
        return (
          <a
            key={item.href}
            href={item.href}
            onClick={(e) => e.preventDefault()}
            className={cn(
              "flex items-center gap-2.5 px-2 py-2 rounded-lg text-[12px] no-underline transition-colors font-machine",
              active
                ? "bg-signal/10 text-signal"
                : "text-white/40 hover:text-white/70 hover:bg-white/[0.04]",
            )}
            title={collapsed ? item.label : undefined}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {!collapsed && <span>{item.label}</span>}
          </a>
        );
      })}
    </nav>

    {/* Settings */}
    <div className="py-3 px-2 border-t border-white/[0.06] shrink-0">
      <a
        href={SETTINGS_ITEM.href}
        onClick={(e) => e.preventDefault()}
        className="flex items-center gap-2.5 px-2 py-2 rounded-lg text-[12px] no-underline text-white/30 hover:text-white/60 hover:bg-white/[0.04] transition-colors font-machine"
        title={collapsed ? SETTINGS_ITEM.label : undefined}
      >
        <Settings className="w-4 h-4 shrink-0" />
        {!collapsed && <span>{SETTINGS_ITEM.label}</span>}
      </a>

      {/* Collapse toggle */}
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-2.5 px-2 py-1.5 mt-1 rounded-lg text-[10px] text-white/20 hover:text-white/40 hover:bg-white/[0.04] transition-colors font-machine"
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