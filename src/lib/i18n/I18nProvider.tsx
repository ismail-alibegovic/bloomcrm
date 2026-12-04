"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { bsDictionary } from "./dictionaries/bs";
import { enDictionary } from "./dictionaries/en";
import type { AppLocale } from "@/config/brand";

type Dict = typeof bsDictionary;

interface I18nContextValue {
  locale: AppLocale;
  t: Dict;
  setLocale: (next: AppLocale) => Promise<void>;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "bs",
  t: bsDictionary,
  setLocale: async () => undefined,
});

export function I18nProvider({
  initialLocale = "bs",
  children,
}: {
  initialLocale?: AppLocale;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<AppLocale>(initialLocale);

  useEffect(() => {
    const match = document.cookie.match(/(?:^|; )dentora_locale=(bs|en)/);
    if (match && (match[1] === "bs" || match[1] === "en")) {
      setLocaleState(match[1]);
    }
  }, []);

  const setLocale = async (next: AppLocale) => {
    setLocaleState(next);
    document.cookie = `dentora_locale=${next}; path=/; max-age=31536000; samesite=lax`;
    await fetch("/api/auth/locale", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: next }),
    }).catch(() => undefined);
  };

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      t: (locale === "en" ? enDictionary : bsDictionary) as Dict,
      setLocale,
    }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
