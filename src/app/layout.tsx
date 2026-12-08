import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "Lumi · Aprender con luz propia",
  description:
    "La IA que tus hijos pueden usar y tú puedes ver. Cuentos, ciencia, imaginación, retos e idiomas para 6 a 17 años, con control parental y datos en la UE.",
  applicationName: "Lumi",
  openGraph: {
    title: "Lumi · Aprender con luz propia",
    description: "La IA que tus hijos pueden usar y tú puedes ver. Datos en la UE, sin anuncios, control parental.",
    images: [{ url: "/lumi/lumi-6-9.webp", alt: "Lumi, la compañera digital de luz" }],
    locale: "es_ES",
    type: "website",
  },
  appleWebApp: { capable: true, title: "Lumi", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#0b0f2a", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${nunito.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#fffaf0] text-indigo-50 font-sans">
        <div className="border-b border-white/10 bg-white/[0.04] py-1 text-center text-xs text-indigo-200/80 backdrop-blur">
          Versión beta: Lumi es una IA y puede equivocarse. Uso siempre con supervisión de un adulto.
        </div>
        <main className="flex-1 flex flex-col">{children}</main>
        <footer className="text-center text-xs text-slate-400 py-6 space-x-4">
          <Link href="/" className="hover:underline">Inicio</Link>
          <Link href="/privacidad" className="hover:underline">Privacidad</Link>
          <span>
            © 2026{" "}
            <Link href="/privacidad#creador" className="hover:underline">LumiArtsStudios</Link> · Licencia MIT
          </span>
        </footer>
      </body>
    </html>
  );
}
