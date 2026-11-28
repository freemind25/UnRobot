/**
 * Marketplace Tab Component — Knowledge Pack catalog browser.
 *
 * Displays available packs with search, filter, install/uninstall, and rating.
 * Uses the marketplace engine for all operations.
 */

import React, { useState, useCallback } from "react";
import { toast } from "sonner";
import {
  Search,
  Star,
  Download,
  Trash2,
  FileDown,
  Package,
  Filter,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getAllPacks,
  installPack,
  uninstallPack,
  ratePack,
  deletePack,
  filterPacks,
  getDefaultFilter,
  getCategoryLabel,
  getCategories,
  exportPackData,
} from "@/lib/knowledge/marketplace";
import { hasOverlay, resetOverlay, getOverlayCount, applyPackData } from "@/lib/knowledge/dynamicRegistry";
import type { MarketplaceFilter, MarketplacePack, PackCategory } from "@/lib/knowledge/lke-types";

/* ── Star Rating Component ─────────────────────────────────────── */

const StarRating: React.FC<{
  rating: number;
  onRate?: (n: number) => void;
  interactive?: boolean;
  size?: 'sm' | 'md';
}> = ({ rating, onRate, interactive = false, size = 'sm' }) => {
  const [hovered, setHovered] = useState(0);
  const sizeClass = size === 'sm' ? 'w-3 h-3' : 'w-4 h-4';

  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          disabled={!interactive}
          className={`${sizeClass} transition-colors ${
            interactive ? 'cursor-pointer hover:scale-110' : 'cursor-default'
          } ${
            n <= (hovered || rating)
              ? 'text-amber-400'
              : 'text-muted-foreground/30'
          }`}
          onClick={() => onRate?.(n)}
          onMouseEnter={() => interactive && setHovered(n)}
          onMouseLeave={() => interactive && setHovered(0)}
        >
          ★
        </button>
      ))}
    </div>
  );
};

/* ── Pack Card Component ───────────────────────────────────────── */

const PackCard: React.FC<{
  pack: MarketplacePack;
  onInstall: (id: string) => void;
  onUninstall: (id: string) => void;
  onRate: (id: string, n: number) => void;
  onDelete: (id: string) => void;
  onExport: (pack: MarketplacePack) => void;
}> = ({ pack, onInstall, onUninstall, onRate, onDelete, onExport }) => {
  const langFlags: Record<string, string> = { fr: '🇫🇷', en: '🇬🇧', es: '🇪🇸', de: '🇩🇪' };

  return (
    <div className="rounded-lg border border-border bg-card/50 overflow-hidden hover:border-signal/30 transition-colors">
      <div className="p-4 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            {pack.icon && <span className="text-lg shrink-0 mt-0.5">{pack.icon}</span>}
            <div className="min-w-0">
              <h3 className="text-sm font-medium text-foreground truncate">{pack.name}</h3>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {getCategoryLabel(pack.category)} · {pack.version}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {pack.languages.map(l => (
              <span key={l} className="text-xs" title={l.toUpperCase()}>{langFlags[l] || l}</span>
            ))}
          </div>
        </div>

        {/* Description */}
        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{pack.description}</p>

        {/* Tags */}
        <div className="flex flex-wrap gap-1">
          {pack.tags.slice(0, 4).map(tag => (
            <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded bg-background text-muted-foreground border border-border">
              {tag}
            </span>
          ))}
          {pack.tags.length > 4 && (
            <span className="text-[9px] px-1.5 py-0.5 text-muted-foreground">+{pack.tags.length - 4}</span>
          )}
        </div>

        {/* Stats */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <StarRating rating={Math.round(pack.rating)} onRate={n => onRate(pack.id, n)} interactive size="sm" />
              <span className="text-[10px] text-muted-foreground">{pack.ratingCount}</span>
            </div>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <Download className="w-3 h-3" />
              {pack.installCount}
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="border-t border-border px-4 py-2.5 flex items-center justify-between">
        <div className="text-[9px] text-muted-foreground">
          {pack.isBuiltin ? 'Core' : 'Personnel'} · {new Date(pack.updatedAt).toLocaleDateString('fr-FR')}
        </div>
        <div className="flex items-center gap-1.5">
          {pack.isInstalled ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-[10px] text-amber-500 hover:text-amber-400 hover:bg-amber-500/10"
              onClick={() => onUninstall(pack.id)}
            >
              Désinstaller
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="h-6 px-2 text-[10px] border-signal/40 text-signal hover:bg-signal/10 hover:text-signal"
              onClick={() => onInstall(pack.id)}
            >
              Installer
            </Button>
          )}
          <Button variant="ghost" size="sm" className="h-6 px-1.5" onClick={() => onExport(pack)} title="Exporter">
            <FileDown className="w-3 h-3 text-muted-foreground" />
          </Button>
          {!pack.isBuiltin && (
            <Button variant="ghost" size="sm" className="h-6 px-1.5" onClick={() => onDelete(pack.id)} title="Supprimer">
              <Trash2 className="w-3 h-3 text-destructive/60 hover:text-destructive" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ── Main Marketplace Tab ──────────────────────────────────────── */

const MarketplaceTab: React.FC = () => {
  const [filter, setFilter] = useState<MarketplaceFilter>(getDefaultFilter());
  const [, setRefresh] = useState(0);

  const forceRefresh = useCallback(() => setRefresh(n => n + 1), []);

  // The catalog is a mutable registry (install/uninstall mutate it), so it is
  // read on each render instead of being cached in a memo keyed on a counter.
  const packs = filterPacks(getAllPacks(), filter);

  const handleInstall = useCallback((id: string) => {
    const pack = getAllPacks().find(p => p.id === id);
    if (!pack) return;
    const count = applyPackData(pack.data as Record<string, unknown>);
    installPack(id);
    forceRefresh();
    toast.success(`Pack installé — ${count} modification(s) appliquée(s)`);
  }, [forceRefresh]);

  const handleUninstall = useCallback((id: string) => {
    uninstallPack(id);
    forceRefresh();
    toast.success('Pack désinstallé');
  }, [forceRefresh]);

  const handleRate = useCallback((id: string, n: number) => {
    ratePack(id, n);
    forceRefresh();
    toast.success('Note enregistrée');
  }, [forceRefresh]);

  const handleDelete = useCallback((id: string) => {
    deletePack(id);
    forceRefresh();
    toast.success('Pack supprimé');
  }, [forceRefresh]);

  const handleExport = useCallback((pack: MarketplacePack) => {
    const json = exportPackData(pack);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `unrobot-pack-${pack.id}-${pack.version}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Pack exporté');
  }, []);

  const handleResetOverlay = useCallback(() => {
    resetOverlay();
    forceRefresh();
    toast.success('Overlay réinitialisé');
  }, [forceRefresh]);

  const categories = getCategories();
  const overlayCount = getOverlayCount();

  return (
    <div className="space-y-4">
      {/* Overlay status */}
      {overlayCount > 0 && (
        <div className="flex items-center justify-between p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
          <span className="text-xs text-amber-500">
            {overlayCount} modification(s) overlay active(s)
          </span>
          <Button variant="ghost" size="sm" className="h-5 px-2 text-[10px] text-amber-500" onClick={handleResetOverlay}>
            Réinitialiser l'overlay
          </Button>
        </div>
      )}

      {/* Search & Filter bar */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            type="text"
            value={filter.search}
            onChange={e => setFilter(f => ({ ...f, search: e.target.value }))}
            placeholder="Rechercher un pack..."
            className="w-full h-8 pl-8 pr-3 text-xs bg-background border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-signal/50"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <select
            value={filter.category}
            onChange={e => setFilter(f => ({ ...f, category: e.target.value as PackCategory | 'all' }))}
            className="h-8 px-2 text-[10px] bg-background border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-signal/50"
          >
            <option value="all">Toutes catégories</option>
            {categories.map(c => <option key={c} value={c}>{getCategoryLabel(c)}</option>)}
          </select>
          <select
            value={filter.language}
            onChange={e => setFilter(f => ({ ...f, language: e.target.value as 'fr' | 'en' | 'es' | 'de' | 'all' }))}
            className="h-8 px-2 text-[10px] bg-background border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-signal/50"
          >
            <option value="all">Toutes langues</option>
            <option value="fr">Français</option>
            <option value="en">English</option>
            <option value="es">Español</option>
            <option value="de">Deutsch</option>
          </select>
          <select
            value={filter.sortBy}
            onChange={e => setFilter(f => ({ ...f, sortBy: e.target.value as MarketplaceFilter['sortBy'] }))}
            className="h-8 px-2 text-[10px] bg-background border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-signal/50"
          >
            <option value="rating">Note</option>
            <option value="name">Nom</option>
            <option value="installCount">Installations</option>
            <option value="updatedAt">Dernière MAJ</option>
          </select>
          <button
            onClick={() => setFilter(f => ({ ...f, installedOnly: !f.installedOnly }))}
            className={`h-8 px-2.5 text-[10px] rounded-lg border transition-colors ${
              filter.installedOnly
                ? 'bg-signal/10 border-signal/40 text-signal'
                : 'bg-background border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            <Check className="w-3 h-3 inline mr-1" />
            Installés
          </button>
        </div>
      </div>

      {/* Pack count */}
      <div className="text-[10px] text-muted-foreground font-mono">
        {packs.length} pack(s) disponible(s)
      </div>

      {/* Pack grid */}
      {packs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Package className="w-8 h-8 text-muted-foreground/30 mb-3" />
          <p className="text-xs text-muted-foreground">Aucun pack ne correspond à vos critères.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {packs.map(pack => (
            <PackCard
              key={pack.id}
              pack={pack}
              onInstall={handleInstall}
              onUninstall={handleUninstall}
              onRate={handleRate}
              onDelete={handleDelete}
              onExport={handleExport}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default MarketplaceTab;