import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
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
  title: "Night purse",
  description:
    "A closed night of contracts: rank 20, with the purse still above 1,400 gold.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${outfit.variable} ${fraunces.variable}`}>
      <body className="min-h-screen bg-[#14110e] font-[family-name:var(--font-outfit)] text-foreground antialiased">
        <div className="font-[family-name:var(--font-fraunces)] [&_p]:font-[family-name:var(--font-outfit)] [&_button]:font-[family-name:var(--font-outfit)]">
          {children}
        </div>
      </body>
    </html>
  );
}
