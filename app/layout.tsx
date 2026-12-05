import "./globals.css";
import type { Metadata, Viewport } from "next";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: BRAND.name,
  description: `Learning management for ${BRAND.teacher}'s ${BRAND.subject.toLowerCase()} classes – ${BRAND.college}`,
  icons: { icon: BRAND.logo("icon.png"), apple: BRAND.logo("apple-icon.png") },
  appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: BRAND.colors.theme, width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme={BRAND.theme}>
      <body>{children}</body>
    </html>
  );
}
