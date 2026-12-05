export const BRAND_CONFIG = {
  productName: process.env.NEXT_PUBLIC_APP_NAME || process.env.APP_NAME || "Clinic Lead Hub",
  defaultLocale: "bs" as const,
  supportedLocales: ["bs", "en"] as const,
  defaultTimezone: "Europe/Sarajevo",
  defaultCurrency: "BAM",
  demoMode: process.env.NEXT_PUBLIC_DEMO_MODE !== "false",
};

export type AppLocale = (typeof BRAND_CONFIG.supportedLocales)[number];
