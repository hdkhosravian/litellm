"use client";

import React from "react";
import { formatCacheHitRateDelta, formatCacheHitRate } from "@/components/UsagePage/cacheMetrics";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/cva.config";
import { PANEL_INSET_X, Sparkline, Stat } from "../overview/Primitives";
import { formatCompact, formatCompactUsd } from "../overview/overviewData";
import type { PromptCachingAnalytics } from "./promptCachingData";

const BRAND = "#2b3fd6";

function StatCell({ children, trend }: { children: React.ReactNode; trend?: React.ReactNode }) {
  return (
    <div className="flex flex-col justify-between border-b pt-4 lg:border-b-0">
      <div className={cn("pb-3", PANEL_INSET_X)}>{children}</div>
      {trend && <div className="px-2 pb-1">{trend}</div>}
    </div>
  );
}

export function PromptCachingKpiStrip({
  analytics,
  loading,
  thresholdPct,
}: {
  analytics: PromptCachingAnalytics;
  loading: boolean;
  thresholdPct: number;
}) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => value.toLocaleString(i18n.language);
  const hasSparklines = analytics.dailySparklines.length > 1;
  const lowCount = analytics.rows.filter((r) => r.isLow).length;

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border bg-card sm:grid-cols-2 lg:grid-cols-4 lg:divide-x">
      <StatCell
        trend={
          hasSparklines ? (
            <Sparkline data={analytics.dailySparklines} dataKey="hitRate" color={BRAND} className="h-14" />
          ) : undefined
        }
      >
        <Stat
          label={t("usage.pageView.promptCaching.kpiOverallHitRate")}
          value={loading ? null : formatCacheHitRate(analytics.summary.overallHitRate, "—", i18n.language)}
          pending={loading}
          hint={
            analytics.summary.deltaPct !== null
              ? t("usage.pageView.promptCaching.kpiOverallHitRateDelta", {
                  delta: formatCacheHitRateDelta(analytics.summary.deltaPct, i18n.language),
                })
              : t("usage.pageView.promptCaching.kpiOverallHitRateHint")
          }
        />
      </StatCell>
      <StatCell
        trend={
          hasSparklines ? (
            <Sparkline data={analytics.dailySparklines} dataKey="flaggedModels" color={BRAND} className="h-14" />
          ) : undefined
        }
      >
        <Stat
          label={t("usage.pageView.promptCaching.kpiFlaggedModels")}
          value={loading ? null : `${count(analytics.summary.flaggedCount)} / ${count(analytics.summary.totalModels)}`}
          pending={loading}
          tone={analytics.summary.flaggedCount > 0 ? "destructive" : undefined}
          hint={
            loading
              ? undefined
              : t("usage.pageView.promptCaching.kpiFlaggedModelsHint", {
                  low: count(lowCount),
                  threshold: thresholdPct.toLocaleString(i18n.language),
                  drops: count(analytics.summary.regressionCount),
                })
          }
        />
      </StatCell>
      <StatCell
        trend={
          hasSparklines ? (
            <Sparkline data={analytics.dailySparklines} dataKey="uncachedTokens" color={BRAND} className="h-14" />
          ) : undefined
        }
      >
        <Stat
          label={t("usage.pageView.promptCaching.kpiUncachedTokens")}
          value={loading ? null : formatCompact(analytics.summary.totalUncachedTokens, i18n.language)}
          pending={loading}
          hint={
            loading
              ? undefined
              : t("usage.pageView.promptCaching.kpiUncachedTokensHint", {
                  read: formatCompact(analytics.summary.totalCacheReadTokens, i18n.language),
                  write: formatCompact(analytics.summary.totalCacheWriteTokens, i18n.language),
                })
          }
        />
      </StatCell>
      <StatCell
        trend={
          hasSparklines ? (
            <Sparkline data={analytics.dailySparklines} dataKey="realizedSavings" color={BRAND} className="h-14" />
          ) : undefined
        }
      >
        <Stat
          label={t("usage.pageView.promptCaching.kpiEstMissedSavings")}
          value={loading ? null : formatCompactUsd(analytics.summary.totalEstMissedSavings, i18n.language)}
          pending={loading}
          hint={
            loading
              ? undefined
              : t("usage.pageView.promptCaching.kpiEstMissedSavingsHint", {
                  realized: formatCompactUsd(analytics.summary.totalRealizedSavings, i18n.language),
                })
          }
        />
      </StatCell>
    </div>
  );
}
