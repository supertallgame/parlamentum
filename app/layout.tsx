import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Parlamentum Cup",
  description:
    "World Cup for Parlamentum: watch live matches, enter your player code, join your nation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${outfit.variable} ${fraunces.variable}`}>
      <body className="min-h-screen bg-[#07140f] font-[family-name:var(--font-outfit)] text-foreground antialiased">
        <div
          className="min-h-screen bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.18),_transparent_55%),linear-gradient(180deg,#07140f_0%,#0a1a12_50%,#050d0a_100%)]"
        >
          {children}
        </div>
        <Analytics />
      </body>
    </html>
  );
}
