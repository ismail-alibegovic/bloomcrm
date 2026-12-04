import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Toaster } from "sonner";
import { BRAND_CONFIG } from "@/config/brand";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND_CONFIG.productName} — Dental Practice Management`,
  description: "Multi-tenant Dental Practice Management & EHR SaaS",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get("dentora_locale")?.value;
  const initialLocale = cookieLocale === "en" ? "en" : "bs";

  return (
    <html lang={initialLocale}>
      <body className="min-h-screen bg-canvas text-text-primary antialiased">
        <I18nProvider initialLocale={initialLocale}>
          <QueryProvider>
            <AuthProvider>
              {children}
              <Toaster position="bottom-right" richColors closeButton />
            </AuthProvider>
          </QueryProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
