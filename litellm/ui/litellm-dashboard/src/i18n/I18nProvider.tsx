"use client";

import { DirectionProvider } from "@base-ui/react/direction-provider";
import type { i18n as I18n } from "i18next";
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { I18nextProvider } from "react-i18next";

import LoadingScreen from "@/components/common_components/LoadingScreen";

import i18n from "./i18n";
import { DEFAULT_LANGUAGE } from "./defaultLanguage";
import { browserLanguageStore, LanguageStore, Locales, LOCALES, resolveLanguage } from "./languages";

type LanguageGateProps = {
  i18n: I18n;
  locales: Locales;
  store: LanguageStore;
  children: React.ReactNode;
};

const neverChanges = () => () => undefined;

export function LanguageGate({ i18n, locales, store, children }: LanguageGateProps) {
  const language = useSyncExternalStore(
    neverChanges,
    () => resolveLanguage(store.read(), locales),
    () => DEFAULT_LANGUAGE,
  );
  const [active, setActive] = useState({ requested: DEFAULT_LANGUAGE, language: DEFAULT_LANGUAGE });
  const direction = i18n.dir(active.language);

  useLayoutEffect(() => {
    document.documentElement.lang = active.language;
    document.documentElement.dir = direction;
  }, [active.language, direction]);

  useEffect(() => {
    let cancelled = false;
    const activate = async (target: string) => {
      if (i18n.language !== target) await i18n.changeLanguage(target);
      if (!cancelled) setActive({ requested: language, language: i18n.resolvedLanguage ?? target });
    };
    const load = locales.get(language);
    if (!load) {
      void activate(DEFAULT_LANGUAGE);
      return;
    }

    let timer: ReturnType<typeof setTimeout>;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Translation load timed out")), 15000);
    });
    const loadLanguage = async () => {
      try {
        const messages = await Promise.race([load(), timeout]);
        if (cancelled) return;
        i18n.addResourceBundle(language, "translation", messages);
        await activate(language);
      } catch (error) {
        if (cancelled) return;
        console.warn(`Couldn't load the "${language}" translations`, error);
        await activate(DEFAULT_LANGUAGE);
      } finally {
        clearTimeout(timer);
      }
    };
    void loadLanguage();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [i18n, language, locales]);

  return (
    <DirectionProvider direction={direction}>
      {language === active.requested ? children : <LoadingScreen />}
    </DirectionProvider>
  );
}

export default function I18nProvider({ children }: { children: React.ReactNode }) {
  return (
    <I18nextProvider i18n={i18n}>
      <LanguageGate i18n={i18n} locales={LOCALES} store={browserLanguageStore}>
        {children}
      </LanguageGate>
    </I18nextProvider>
  );
}
