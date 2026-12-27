import i18n from "@/i18n/i18n";
import fa from "@/i18n/locales/fa.json";
import { renderWithProviders, screen } from "@/../tests/test-utils";
import { describe, expect, it } from "vitest";
import EndpointUsageTable from "./EndpointUsageTable";

const mockEndpointData = {
  "endpoint-1": {
    metrics: {
      spend: 100.5,
      prompt_tokens: 5000,
      completion_tokens: 3000,
      total_tokens: 8000,
      api_requests: 100,
      successful_requests: 95,
      failed_requests: 5,
      cache_read_input_tokens: 0,
      cache_creation_input_tokens: 0,
    },
    metadata: {},
    api_key_breakdown: {},
  },
};

describe("EndpointUsageTable", () => {
  it("displays Persian counts and two-decimal success rates without reversing endpoint identifiers", async () => {
    i18n.addResourceBundle("fa", "translation", fa);
    await i18n.changeLanguage("fa");
    try {
      renderWithProviders(<EndpointUsageTable endpointData={mockEndpointData} />);
      expect(screen.getByText("۹۵٫۰۰٪")).toBeInTheDocument();
      expect(screen.getByText("۸٬۰۰۰")).toBeInTheDocument();
      expect(screen.getByText("۱۰۰")).toBeInTheDocument();
      expect(screen.getByText("endpoint-1")).toHaveAttribute("dir", "ltr");
    } finally {
      await i18n.changeLanguage("en");
    }
  });

  it("should render", () => {
    renderWithProviders(<EndpointUsageTable endpointData={mockEndpointData} />);

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Endpoint",
      "Successful / Failed",
      "Total Request",
      "Success Rate",
      "Total Tokens",
      "Spend",
    ]);
    expect(screen.getByText("endpoint-1")).toBeInTheDocument();
    expect(screen.getByText("95.00%")).toBeInTheDocument();
    expect(screen.getByText("$100.50")).toBeInTheDocument();
  });
});
