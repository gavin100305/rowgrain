import type { Metadata } from "next";
import { DM_Sans, Instrument_Serif } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";

const heading = Instrument_Serif({ weight: "400", subsets: ["latin"], variable: "--font-heading" });
const body = DM_Sans({ subsets: ["latin"], variable: "--font-body" });

const title = "Rowgrain";
const description = "Preview CSV and Excel datasets, profile columns, and copy an analysis prompt for your AI agent.";
const socialImage = {
  url: "/rowgrain-social.jpg",
  width: 1200,
  height: 630,
  alt: "Rowgrain. Get to know your dataset. Explore CSV and Excel in your browser. A data table turns into a red line and bar chart.",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://rowgrain.vercel.app"),
  title,
  description,
  openGraph: {
    type: "website",
    siteName: title,
    title,
    description,
    images: [socialImage],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [socialImage],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable}`} suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
