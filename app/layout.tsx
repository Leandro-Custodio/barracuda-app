import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "maplibre-gl/dist/maplibre-gl.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APPLICATION_URL ?? "https://barracudamapa.vercel.app"),
  title: {
    default: "Motorhome Barracuda — Mapa & Diário de Bordo",
    template: "%s | Motorhome Barracuda",
  },
  description:
    "Diário de viagens do Agrale Barracuda (São Francisco do Sul - SC): mapa interativo de cidades visitadas, pontos de parada, conquistas e álbum da família.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: process.env.APPLICATION_URL ?? "https://barracudamapa.vercel.app",
    siteName: "Motorhome Barracuda",
    title: "Motorhome Barracuda — Mapa & Diário de Bordo",
    description:
      "Acompanhe as rotas, cidades coloridas no mapa, pontos de parada e histórias do Motorhome Barracuda na estrada.",
    images: [
      {
        url: "/images/logo.png",
        width: 1200,
        height: 630,
        alt: "Logo e identidade do Motorhome Barracuda",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Motorhome Barracuda — Mapa & Diário de Bordo",
    description:
      "Mapa interativo, pontos de parada e diário de viagens do Motorhome Barracuda.",
    images: ["/images/logo.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
