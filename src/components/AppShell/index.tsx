import React, { useState } from "react";
import { Sidebar, MobileMenuButton, MobileSidebar } from "./Sidebar";
import { useTranslation } from "@/i18n/useTranslation";

/* ── AppShell ─────────────────────────────────────────────────── */

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen bg-background">
      {/* Skip to content — WCAG 2.1 AA */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[9999] focus:px-4 focus:py-2 focus:rounded-md focus:bg-[var(--color-signal)] focus:text-white focus:text-sm focus:font-medium focus:outline-none focus:ring-2 focus:ring-[var(--color-signal)] focus:ring-offset-2 focus:ring-offset-background"
      >
        {t("skipToContent")}
      </a>

      {/* Desktop sidebar (visible ≥ lg) */}
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
      />

      {/* Mobile hamburger */}
      <MobileMenuButton onClick={() => setMobileOpen(true)} />

      {/* Mobile sidebar overlay */}
      <MobileSidebar
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      {/* Main content area — left padding on mobile for hamburger clearance */}
      <main id="main-content" className="flex-1 min-w-0 overflow-y-auto pt-14 lg:pt-0">
        {children}
      </main>
    </div>
  );
};