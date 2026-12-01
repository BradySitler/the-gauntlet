import type { Metadata, Viewport } from "next";
import { Courier_Prime, Special_Elite } from "next/font/google";
import "./globals.css";

const body = Courier_Prime({ variable: "--font-body", subsets: ["latin"], weight: ["400", "700"] });
const typewriter = Special_Elite({ variable: "--font-typewriter", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "Finding Glinda",
  description: "She is small. She is pink. She wants to be in your things.",
};

export const viewport: Viewport = {
  themeColor: "#0c080b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${typewriter.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
