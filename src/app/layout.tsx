import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "GeoGuess | Street-Level Geography Test",
  description: "Test your sense of direction. Explore the world at street level and pinpoint your location.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className={`${inter.className} min-h-full bg-slate-950 text-white selection:bg-blue-500/30`}>
        {children}
      </body>
    </html>
  );
}
