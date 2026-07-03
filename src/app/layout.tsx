import type { Metadata } from "next";
import { Space_Grotesk, Syne } from "next/font/google";

import "./globals.css";
import { Providers } from "./providers";

// Syne — graphic, heavy display face for headings.
const syne = Syne({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-syne",
  display: "swap",
});

// Space Grotesk — body, labels, buttons.
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-space",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ITIA Art Studio",
  description: "Holders-only studio for generating professional ITIA-style art.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${syne.variable} ${spaceGrotesk.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
