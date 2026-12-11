import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito, Lexend } from "next/font/google";
import { AppShell } from "@/components/shell";
import "./globals.css";

const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], weight: ["500", "600", "700"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["400", "600", "700", "800"] });
const lexend = Lexend({ variable: "--font-lexend", subsets: ["latin"], weight: ["400", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "Understudy — your material, your tutor", template: "%s · Understudy" },
  description:
    "Add your own notes, slides or a web page and get a tutor that asks real understanding questions, marks your answers with quotes from your material, and keeps coming back to your weak topics.",
  applicationName: "Understudy",
};

export const viewport: Viewport = {
  themeColor: "#fff7ec",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fredoka.variable} ${nunito.variable} ${lexend.variable} h-full antialiased`}>
      <body className="min-h-full">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
