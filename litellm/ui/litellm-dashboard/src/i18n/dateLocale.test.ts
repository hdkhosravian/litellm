import { describe, expect, it } from "vitest";
import { dateLocale } from "./dateLocale";

describe("dateLocale", () => {
  it("keeps the UTC billing day Gregorian with Persian digits", () => {
    const instant = new Date("2026-01-01T00:00:00Z");
    const options = { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" } as const;
    expect(instant.toLocaleDateString(dateLocale("fa"), options)).toBe(
      instant.toLocaleDateString("fa", { ...options, calendar: "gregory" }),
    );
  });

  it("retains numbering preferences and existing non-Persian defaults", () => {
    expect(new Intl.Locale(dateLocale("fa-IR-u-nu-latn") ?? "en").numberingSystem).toBe("latn");
    expect(dateLocale("en-US")).toBe("en-US");
    expect(dateLocale("zh-CN")).toBe("zh-CN");
    expect(dateLocale(undefined)).toBeUndefined();
  });
});
