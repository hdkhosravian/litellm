import { useDirection } from "@base-ui/react/direction-provider";
import { act, render, screen } from "@testing-library/react";
import i18next, { type InitOptions } from "i18next";
import { useState } from "react";
import { createPortal } from "react-dom";
import { I18nextProvider, initReactI18next, useTranslation } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LanguageGate } from "./I18nProvider";
import { LOCALES, Locales, Messages } from "./languages";
import en from "./locales/en.json";

const JAPANESE_LOGOUT = "ログアウト";
const japanese: Messages = { shell: { sidebarAccountMenu: { logout: JAPANESE_LOGOUT } } };

const options: InitOptions = {
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
  resources: { en: { translation: en } },
  initAsync: false,
};

const createI18n = () => {
  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init(options);
  return instance;
};

function AccountMenuLabels() {
  const { t, i18n } = useTranslation();
  const [labelReadOnce] = useState(() => i18n.t("shell.sidebarAccountMenu.logout"));
  return (
    <>
      <p dir={useDirection()} data-testid="logout">
        {t("shell.sidebarAccountMenu.logout")}
      </p>
      <p data-testid="logout-read-once">{labelReadOnce}</p>
      <p data-testid="change-password">{t("shell.sidebarAccountMenu.changePassword")}</p>
    </>
  );
}

const renderGate = (stored: string | null, locales: Locales) => {
  const instance = createI18n();
  const view = render(
    <I18nextProvider i18n={instance}>
      <LanguageGate i18n={instance} locales={locales} store={{ read: () => stored, write: vi.fn() }}>
        <AccountMenuLabels />
      </LanguageGate>
    </I18nextProvider>,
  );
  return { instance, ...view };
};

afterEach(() => {
  document.documentElement.lang = "en";
  document.documentElement.dir = "ltr";
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("LanguageGate", () => {
  it("shows the stored language, with English for strings it hasn't translated", async () => {
    renderGate("ja", new Map([["ja", async () => japanese]]));

    expect(await screen.findByTestId("logout")).toHaveTextContent(JAPANESE_LOGOUT);
    expect(screen.getByTestId("logout-read-once")).toHaveTextContent(JAPANESE_LOGOUT);
    expect(screen.getByTestId("change-password")).toHaveTextContent(en.shell.sidebarAccountMenu.changePassword);
    expect(document.documentElement.lang).toBe("ja");
  });

  it.each([null, "en", "fr"])("shows English without loading anything when the stored value is %j", (stored) => {
    const load = vi.fn(async () => japanese);
    renderGate(stored, new Map([["ja", load]]));

    expect(screen.getByTestId("logout")).toHaveTextContent(en.shell.sidebarAccountMenu.logout);
    expect(load).not.toHaveBeenCalled();
    expect(document.documentElement.lang).toBe("en");
  });

  it("loads Persian and gives Base UI the document direction", async () => {
    renderGate("fa", LOCALES);
    expect(await screen.findByTestId("logout")).toHaveTextContent("خروج");
    expect(screen.getByTestId("logout")).toHaveAttribute("dir", "rtl");
    expect(document.documentElement.lang).toBe("fa");
    expect(document.documentElement.dir).toBe("rtl");
  });

  it.each([
    ["fa", "rtl", "خروج"],
    ["en", "ltr", "Logout"],
    ["zh-CN", "ltr", "退出登录"],
  ])("keeps a portalled menu aligned with the active %s document", async (language, direction, label) => {
    const instance = createI18n();
    const { container } = render(
      <I18nextProvider i18n={instance}>
        <LanguageGate i18n={instance} locales={LOCALES} store={{ read: () => language, write: vi.fn() }}>
          {createPortal(<AccountMenuLabels />, document.body)}
        </LanguageGate>
      </I18nextProvider>,
    );

    const logout = await screen.findByTestId("logout");
    expect(container).not.toContainElement(logout);
    expect(logout).toHaveTextContent(label);
    expect(logout).toHaveAttribute("dir", direction);
    expect(instance.resolvedLanguage).toBe(language);
    expect(document.documentElement.lang).toBe(language);
    expect(document.documentElement.dir).toBe(direction);
  });

  it("ignores a translation that arrives after the gate unmounts", async () => {
    const { instance, unmount } = renderGate("fa", new Map([["fa", async () => japanese]]));
    unmount();
    await act(async () => {});
    expect(instance.language).toBe("en");
    expect(document.documentElement.dir).toBe("ltr");
  });

  it("restores English when the requested catalog never arrives", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    renderGate("fa", new Map([["fa", () => new Promise<Messages>(() => {})]]));
    await act(() => vi.advanceTimersByTimeAsync(15000));
    expect(screen.getByTestId("logout")).toHaveTextContent(en.shell.sidebarAccountMenu.logout);
    expect(screen.getByTestId("logout")).toHaveAttribute("dir", "ltr");
  });

  it("falls back to English when the translations fail to load", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    document.documentElement.dir = "rtl";
    renderGate("fa", new Map([["fa", () => Promise.reject(new Error("offline"))]]));

    expect(await screen.findByTestId("logout")).toHaveTextContent(en.shell.sidebarAccountMenu.logout);
    expect(document.documentElement.dir).toBe("ltr");
    expect(document.documentElement.lang).toBe("en");
  });
});
