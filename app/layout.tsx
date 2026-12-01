import type { Metadata, Viewport } from "next";
import { Anton, Old_Standard_TT, UnifrakturMaguntia } from "next/font/google";
import "./globals.css";

const scream = Anton({ weight: "400", subsets: ["latin"], variable: "--font-scream" });
const news = Old_Standard_TT({ weight: ["400", "700"], style: ["normal", "italic"], subsets: ["latin"], variable: "--font-news" });
const gothic = UnifrakturMaguntia({ weight: "400", subsets: ["latin"], variable: "--font-gothic" });

export const metadata: Metadata = {
  title: "The Daily Dropping: Whodunnit?",
  description: "Snap a photo of street poop. We'll print the verdict: dog or human.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#d71920",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${scream.variable} ${news.variable} ${gothic.variable}`}>
      <body>{children}</body>
    </html>
  );
}
