import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "@/i18n/i18n";
import fa from "@/i18n/locales/fa.json";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CloudZeroIntegrationSettings } from "./CloudZeroIntegrationSettings";
import { CloudZeroSettings } from "./types";

const dryRun = vi.fn();
const exportCosts = vi.fn();

vi.mock("@/app/(dashboard)/hooks/useAuthorized", () => ({
  __esModule: true,
  default: () => ({
    accessToken: "test-token",
  }),
}));

vi.mock("@/app/(dashboard)/hooks/cloudzero/useCloudZeroDryRun", () => ({
  useCloudZeroDryRun: () => ({
    mutate: dryRun,
    isPending: false,
    data: null,
  }),
}));

vi.mock("@/app/(dashboard)/hooks/cloudzero/useCloudZeroExport", () => ({
  useCloudZeroExport: () => ({
    mutate: exportCosts,
    isPending: false,
  }),
}));

describe("CloudZeroIntegrationSettings", () => {
  let queryClient: QueryClient;
  const mockSettings = {
    connection_id: "test-connection-id",
    api_key_masked: "****",
    timezone: "UTC",
    status: "Active",
  } satisfies CloudZeroSettings;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
  });

  it("separates the Persian dry run from confirmed cost export to CloudZero", async () => {
    i18n.addResourceBundle("fa", "translation", fa);
    await i18n.changeLanguage("fa");
    const user = userEvent.setup();
    const view = render(
      <QueryClientProvider client={queryClient}>
        <CloudZeroIntegrationSettings settings={mockSettings} onSettingsUpdated={vi.fn()} />
      </QueryClientProvider>,
    );
    try {
      expect(screen.getByText(mockSettings.connection_id)).toBeVisible();
      await user.click(screen.getByRole("button", { name: "اجرای آزمایشی" }));
      expect(dryRun).toHaveBeenCalledWith({ limit: 10 }, expect.any(Object));
      await user.click(screen.getByRole("button", { name: "ارسال داده‌های هزینه به CloudZero" }));
      const dialog = await screen.findByRole("alertdialog", { name: "ارسال داده‌های هزینه به CloudZero" });
      expect(dialog).toHaveAccessibleDescription(/داده‌های هزینه.*CloudZero/);
      expect(exportCosts).not.toHaveBeenCalled();
      await user.click(within(dialog).getByRole("button", { name: "ارسال داده‌ها" }));
      expect(exportCosts).toHaveBeenCalledWith({ operation: "replace_hourly" }, expect.any(Object));
    } finally {
      view.unmount();
      await i18n.changeLanguage("en");
    }
  });

  it("should render", () => {
    render(
      <QueryClientProvider client={queryClient}>
        <CloudZeroIntegrationSettings settings={mockSettings} onSettingsUpdated={vi.fn()} />
      </QueryClientProvider>,
    );

    expect(screen.getByText("CloudZero Configuration")).toBeInTheDocument();
    expect(screen.getByText("API Key (Redacted)")).toBeInTheDocument();
    expect(screen.getByText("Connection ID")).toBeInTheDocument();
    expect(screen.getByText("Timezone")).toBeInTheDocument();
  });

  it("should display the correct values from settings", () => {
    render(
      <QueryClientProvider client={queryClient}>
        <CloudZeroIntegrationSettings settings={mockSettings} onSettingsUpdated={vi.fn()} />
      </QueryClientProvider>,
    );

    expect(screen.getByText(mockSettings.api_key_masked)).toBeInTheDocument();
    expect(screen.getByText(mockSettings.connection_id)).toBeInTheDocument();
  });
});
