import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Orbit CRM",
  description: "A focused CRM for turning good-fit prospects into great client work.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
