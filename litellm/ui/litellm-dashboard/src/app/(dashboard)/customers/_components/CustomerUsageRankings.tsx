"use client";

import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { ChevronRight, Search } from "lucide-react";
import { type UsageMetric, formatUsd } from "@/app/(dashboard)/usage/_components/components/overview/overviewData";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/cva.config";
import type { CustomerUsageRow } from "./customerUsageData";
import { ModelMark } from "@/app/(dashboard)/usage/_components/components/overview/BreakdownChart";
import { colorForModel } from "@/app/(dashboard)/usage/_components/components/overview/overviewData";
import { providerForModel } from "@/app/(dashboard)/usage/_components/components/overview/modelProvider";

export const CUSTOMER_USAGE_DIMENSIONS = ["models", "api_keys", "teams"] as const;
export type CustomerUsageDimension = (typeof CUSTOMER_USAGE_DIMENSIONS)[number];

const DIMENSION_LABELS: Record<CustomerUsageDimension, ParseKeys> = {
  models: "customerPortal.analytics.models",
  api_keys: "customerPortal.analytics.keys",
  teams: "customerPortal.analytics.teams",
};
const PAGE_SIZE = 10;

interface CustomerUsageRankingsProps {
  rows: readonly CustomerUsageRow[];
  dimension: CustomerUsageDimension;
  metric: UsageMetric;
  search: string;
  page: number;
  colorByModel: ReadonlyMap<string, string>;
  onSearchChange: (search: string) => void;
  onPageChange: (page: number) => void;
  onDrillDown?: (dimension: "teams", id: string) => void;
}

export default function CustomerUsageRankings({
  rows,
  dimension,
  metric,
  search,
  page,
  colorByModel,
  onSearchChange,
  onPageChange,
  onDrillDown,
}: CustomerUsageRankingsProps) {
  const { t } = useTranslation();
  const filtered = rows.filter((row) => row.label.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const lastPage = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, page), lastPage);
  const start = (currentPage - 1) * PAGE_SIZE;
  const canDrillDown = dimension === "teams" && Boolean(onDrillDown);

  return (
    <section className="min-w-0" aria-label={t("customerPortal.analytics.breakdown")}>
      <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-3">
        <div className="relative mb-2 w-full sm:w-52">
          <Search aria-hidden="true" className="absolute top-2.5 start-3 size-3.5 text-muted-foreground" />
          <Input
            aria-label={t("customerPortal.analytics.search")}
            placeholder={t("customerPortal.analytics.search")}
            className="h-8 ps-9 text-xs"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </div>
      </div>
      <div>
        <Table aria-label={t(DIMENSION_LABELS[dimension])}>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10 ps-0">{t("customerPortal.analytics.rank")}</TableHead>
              <TableHead>{t(DIMENSION_LABELS[dimension])}</TableHead>
              <TableHead className="min-w-28 text-end">{t("customerPortal.analytics.share")}</TableHead>
              <TableHead className="text-end" aria-sort={metric === "spend" ? "descending" : undefined}>
                {t("customerPortal.analytics.spend")}
              </TableHead>
              <TableHead className="text-end" aria-sort={metric === "tokens" ? "descending" : undefined}>
                {t("customerPortal.analytics.tokens")}
              </TableHead>
              <TableHead className="pe-0 text-end" aria-sort={metric === "requests" ? "descending" : undefined}>
                {t("customerPortal.analytics.requests")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.slice(start, start + PAGE_SIZE).map((row, index) => (
              <TableRow key={row.id}>
                <TableCell className="ps-0 text-xs tabular-nums text-muted-foreground">{start + index + 1}</TableCell>
                <TableCell className="max-w-72 py-4">
                  {canDrillDown && row.id ? (
                    <button
                      type="button"
                      onClick={() => onDrillDown?.("teams", row.id)}
                      className="flex max-w-full items-center gap-2 text-start font-medium hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <bdi className="truncate">{row.label}</bdi>
                      <ChevronRight
                        aria-hidden="true"
                        className="rtl:-scale-x-100 size-3.5 shrink-0 text-muted-foreground"
                      />
                    </button>
                  ) : (
                    <span className="flex min-w-0 items-center gap-3" title={row.label}>
                      {dimension === "models" && (
                        <ModelMark model={row.id} color={colorForModel(row.id, colorByModel)} />
                      )}
                      <span className="min-w-0">
                        <bdi className="block truncate font-medium">{row.label}</bdi>
                        {dimension === "models" && providerForModel(row.id) && (
                          <span className="block text-xs text-muted-foreground">
                            {t("usage.breakdown.byProvider", { provider: providerForModel(row.id) })}
                          </span>
                        )}
                      </span>
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-end">
                  <div className="flex items-center justify-end gap-3">
                    <div
                      aria-hidden="true"
                      className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-muted md:block"
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{
                          width: `${Math.min(100, Math.max(0, row.share * 100))}%`,
                          ...(dimension === "models" ? { backgroundColor: colorForModel(row.id, colorByModel) } : {}),
                        }}
                      />
                    </div>
                    <span className="w-12 text-xs tabular-nums" dir="ltr">
                      {t("format.number", { val: row.share * 100, maximumFractionDigits: 1 })}%
                    </span>
                  </div>
                </TableCell>
                <TableCell className={cn("text-end tabular-nums", metric !== "spend" && "text-muted-foreground")}>
                  <bdi dir="ltr">{formatUsd(row.spend)}</bdi>
                </TableCell>
                <TableCell
                  title={t("format.number", { val: row.tokens })}
                  className={cn("text-end tabular-nums", metric !== "tokens" && "text-muted-foreground")}
                >
                  <bdi>{t("format.compactNumber", { val: row.tokens })}</bdi>
                </TableCell>
                <TableCell
                  title={t("format.number", { val: row.requests })}
                  className={cn("pe-0 text-end tabular-nums", metric !== "requests" && "text-muted-foreground")}
                >
                  <bdi>{t("format.compactNumber", { val: row.requests })}</bdi>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                  {t(search ? "customerPortal.analytics.noMatches" : "customerPortal.analytics.noBreakdown")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        {filtered.length > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
            <span>
              {t("customerPortal.analytics.pagination", {
                from: start + 1,
                to: Math.min(start + PAGE_SIZE, filtered.length),
                total: filtered.length,
              })}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={currentPage === 1}
                onClick={() => onPageChange(currentPage - 1)}
              >
                {t("customerPortal.analytics.previous")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={currentPage === lastPage}
                onClick={() => onPageChange(currentPage + 1)}
              >
                {t("customerPortal.analytics.next")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
