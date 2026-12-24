import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LOCALES, englishName, Locales, nativeName } from "@/i18n/languages";

import LanguageField from "./LanguageField";

const locales: Locales = new Map([
  ["ja", async () => ({})],
  ["es", async () => ({})],
]);

const renderField = (fieldLocales: Locales) => {
  let stored: string | null = null;
  const store = {
    read: () => stored,
    write: vi.fn((value: string) => {
      stored = value;
    }),
  };
  const reload = vi.fn();
  const view = render(<LanguageField locales={fieldLocales} store={store} reload={reload} />);
  return { ...view, store, reload };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("LanguageField", () => {
  it("stays hidden while English is the only language", () => {
    const { container } = renderField(new Map());

    expect(container).toBeEmptyDOMElement();
  });

  it("lists each language by its own name with the English name beside it", async () => {
    renderField(locales);
    expect(screen.getByRole("combobox", { name: /Language/ })).toHaveTextContent(nativeName("en"));

    await userEvent.click(screen.getByRole("combobox", { name: /Language/ }));

    const japanese = await screen.findByRole("option", { name: new RegExp(nativeName("ja")) });
    expect(japanese).toHaveTextContent(englishName("ja"));
    expect(screen.getByRole("option", { name: new RegExp(nativeName("es")) })).toHaveTextContent(englishName("es"));
    expect(screen.getByRole("option", { name: nativeName("en") })).toBeInTheDocument();
  });

  it("links the fallback note to where translations live", () => {
    renderField(locales);

    expect(screen.getByRole("link", { name: "Help translate" })).toHaveAttribute(
      "href",
      expect.stringContaining("litellm/ui/litellm-dashboard/src/i18n/locales"),
    );
  });

  it("saves the chosen language and reloads the page", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const { store, reload } = renderField(locales);

    await userEvent.click(screen.getByRole("combobox", { name: /Language/ }));
    await userEvent.click(await screen.findByRole("option", { name: new RegExp(nativeName("ja")) }));

    expect(store.write).toHaveBeenCalledWith("ja");
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("offers Persian and keeps the current page when a reload is cancelled", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const { store, reload } = renderField(LOCALES);
    await userEvent.click(screen.getByRole("combobox", { name: /Language/ }));
    await userEvent.click(await screen.findByRole("option", { name: /فارسی/ }));
    expect(store.write).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it("reports a blocked write without reloading", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const { store, reload } = renderField(locales);
    store.write.mockImplementation(() => {});
    await userEvent.click(screen.getByRole("combobox", { name: /Language/ }));
    await userEvent.click(await screen.findByRole("option", { name: /日本語/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save");
    expect(reload).not.toHaveBeenCalled();
  });

  it("does nothing when the current language is picked again", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const { store, reload } = renderField(locales);

    await userEvent.click(screen.getByRole("combobox", { name: /Language/ }));
    await userEvent.click(await screen.findByRole("option", { name: nativeName("en") }));

    expect(store.write).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });
});
