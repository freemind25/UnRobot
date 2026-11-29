"use client";

import React, { useCallback, useMemo } from "react";
import { FileJson, FileText, FileDown, File, FileType, Download } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "@/i18n/useTranslation";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { useAnalysis } from "@/contexts/AnalysisContext";
import {
  downloadReportJSON,
  downloadScientificReport,
  downloadReportDOCX,
  type ReportData,
} from "@/lib/report";
import { downloadReportPDFNative, type ReportData as NativeReportData } from "@/lib/reportPdf";
import { computeModuleContributions } from "@/lib/textAnalysis";
import { downloadMarkdownReport } from "@/lib/markdownReport";

import type { AIAnalysisResult } from "@/lib/textAnalysis";
import type { HumanizeStats } from "@/lib/humanizer";

/* ── Props ── */

interface ExportToolbarProps {
  /** Override the text to export (defaults to context) */
  text?: string;
  /** Override the analysis result (defaults to context) */
  analysis?: AIAnalysisResult | null;
  /** Override the humanize stats (defaults to context) */
  humanize?: HumanizeStats | null;
  /** Additional CSS class */
  className?: string;
}

/* ── Component ── */

const ExportToolbar: React.FC<ExportToolbarProps> = ({
  text: textProp,
  analysis: analysisProp,
  humanize: humanizeProp,
  className,
}) => {
  const { t } = useTranslation();
  const ctx = useAnalysis();

  const text = textProp ?? ctx.text;
  const analysis = analysisProp ?? ctx.analysis;
  const humanize = humanizeProp ?? ctx.humanizeStats;

  const reportData = useMemo<ReportData>(
    () => ({
      generatedAt: new Date().toISOString(),
      text,
      analysis,
      humanize,
    }),
    [text, analysis, humanize],
  );

  const hasAnalysis = analysis !== null;

  /* ── Export handlers ── */

  const handleJSON = useCallback(() => {
    downloadReportJSON(reportData);
    toast.success(t("exportToolbar.toastJson"));
  }, [reportData, t]);

  const handlePDF = useCallback(() => {
    if (!analysis) {
      toast.error(t("exportToolbar.noAnalysis"));
      return;
    }
    const nativeData: NativeReportData = {
      generatedAt: reportData.generatedAt,
      text: reportData.text,
      analysis: reportData.analysis,
      humanize: reportData.humanize,
      moduleContributions: computeModuleContributions(analysis),
    };
    downloadReportPDFNative(nativeData).catch(() =>
      toast.error(t("exportToolbar.pdfError"))
    );
  }, [reportData, analysis, t]);

  const handleScientificPDF = useCallback(() => {
    if (!hasAnalysis) {
      toast.error(t("exportToolbar.noAnalysisScientific"));
      return;
    }
    downloadScientificReport(reportData);
  }, [reportData, hasAnalysis, t]);

  const handleDOCX = useCallback(() => {
    downloadReportDOCX(reportData);
  }, [reportData]);

  const handleMarkdown = useCallback(() => {
    if (!hasAnalysis) {
      toast.error(t("exportToolbar.noAnalysisMd"));
      return;
    }
    downloadMarkdownReport(analysis!, text, humanize);
    toast.success(t("exportToolbar.toastMd"));
  }, [analysis, text, humanize, hasAnalysis, t]);

  /* ── Render ── */

  return (
    <TooltipProvider delayDuration={400}>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={className}
                aria-label={t("exportToolbar.ariaLabel")}
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Exporter</span>
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p>{t("exportToolbar.tooltip")}</p>
          </TooltipContent>
        </Tooltip>

        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>{t("exportToolbar.reportLabel")}</DropdownMenuLabel>
          <DropdownMenuSeparator />

          <DropdownMenuItem onClick={handleJSON}>
            <FileJson className="w-4 h-4 text-muted-foreground" />
            <div className="flex flex-col">
              <span>{t("exportToolbar.jsonLabel")}</span>
              <span className="text-[11px] text-muted-foreground">{t("exportToolbar.jsonDesc")}</span>
            </div>
          </DropdownMenuItem>

          <DropdownMenuItem onClick={handlePDF}>
            <FileText className="w-4 h-4 text-muted-foreground" />
            <div className="flex flex-col">
              <span>{t("exportToolbar.pdfLabel")}</span>
              <span className="text-[11px] text-muted-foreground">{t("exportToolbar.pdfDesc")}</span>
            </div>
          </DropdownMenuItem>

          <DropdownMenuItem onClick={handleScientificPDF} disabled={!hasAnalysis}>
            <File className="w-4 h-4 text-muted-foreground" />
            <div className="flex flex-col">
              <span>{t("exportToolbar.scientificLabel")}</span>
              <span className="text-[11px] text-muted-foreground">
                {hasAnalysis
                  ? t("exportToolbar.scientificDesc")
                  : t("exportToolbar.requiresAnalysis")}
              </span>
            </div>
          </DropdownMenuItem>

          <DropdownMenuItem onClick={handleDOCX}>
            <FileDown className="w-4 h-4 text-muted-foreground" />
            <div className="flex flex-col">
              <span>{t("exportToolbar.docxLabel")}</span>
              <span className="text-[11px] text-muted-foreground">{t("exportToolbar.docxDesc")}</span>
            </div>
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem onClick={handleMarkdown} disabled={!hasAnalysis}>
            <FileType className="w-4 h-4 text-muted-foreground" />
            <div className="flex flex-col">
              <span>{t("exportToolbar.mdLabel")}</span>
              <span className="text-[11px] text-muted-foreground">
                {hasAnalysis
                  ? t("exportToolbar.mdDesc")
                  : t("exportToolbar.requiresAnalysis")}
              </span>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </TooltipProvider>
  );
};

export default ExportToolbar;