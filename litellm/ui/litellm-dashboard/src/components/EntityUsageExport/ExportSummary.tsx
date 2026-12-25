import React from "react";
import { useTranslation } from "react-i18next";
import type { DateRangePickerValue } from "@/components/shared/date_picker_types";
import { dateLocale } from "@/i18n/dateLocale";

interface ExportSummaryProps {
  dateRange: DateRangePickerValue;
  selectedFilters: readonly string[];
}

const ExportSummary: React.FC<ExportSummaryProps> = ({ dateRange, selectedFilters }) => {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith("en") ? undefined : dateLocale(i18n.language);
  return (
    <div className="text-sm text-muted-foreground">
      <bdi dir="ltr">
        {dateRange.from?.toLocaleDateString(locale)} - {dateRange.to?.toLocaleDateString(locale)}
      </bdi>
      {selectedFilters.length > 0 && ` · ${t("usage.export.summary.filterCount", { count: selectedFilters.length })}`}
    </div>
  );
};

export default ExportSummary;
