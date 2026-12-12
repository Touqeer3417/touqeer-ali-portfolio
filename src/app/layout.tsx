import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/animation/Providers";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PageTransition } from "@/components/animation/PageTransition";
import { getSiteUrl, siteConfig } from "@/lib/site";
import ChatWidget from "@/components/chatbot/ChatWidget";
const geist = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),

  title: {
    default: `${siteConfig.name} — AI Engineer`,
    template: `%s — ${siteConfig.name}`,
  },

  description: siteConfig.description,

  alternates: {
    canonical: "/",
  },

  keywords: [
    "Touqeer Ali",
    "AI Engineer",
    "RAG Developer",
    "Agentic AI Developer",
    "AI Agent Developer",
    "LangGraph",
    "FastAPI",
    "Next.js",
  ],

  authors: [{ name: siteConfig.name }],
  creator: siteConfig.name,

  // Icons come from src/app/icon.tsx and apple-icon.tsx; the social preview
  // images from opengraph-image.tsx and twitter-image.tsx.
  openGraph: {
    type: "website",
    title: `${siteConfig.name} — AI Engineer`,
    description: siteConfig.description,
    url: siteUrl,
    siteName: siteConfig.name,
  },

  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.name} — AI Engineer`,
    description: siteConfig.description,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    {
      media: "(prefers-color-scheme: dark)",
      color: "#080b0d",
    },
    {
      media: "(prefers-color-scheme: light)",
      color: "#f4f5f1",
    },
  ],
};

// Structured data limited to facts already published on the site.
const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: siteConfig.name,
  jobTitle: siteConfig.role,
  description: siteConfig.description,
  url: siteUrl,
  sameAs: [siteConfig.github, siteConfig.linkedin],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geist.variable} ${geistMono.variable}`}>
        <script
          type="application/ld+json"
          // "<" is escaped so the JSON can never close the script element.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(personJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <Providers>
          <Navbar />

          <main>
            <PageTransition>{children}</PageTransition>
          </main>

          <Footer />
          <ChatWidget />
        </Providers>
      </body>
    </html>
  );
}
