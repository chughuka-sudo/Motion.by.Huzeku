import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Huzeku AI Studio",
  description: "Multi-agent engineering studio with review, audit and usage tracking",
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
