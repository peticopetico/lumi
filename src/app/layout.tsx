import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import Link from "next/link";
import { getLang } from "@/lib/i18n-server";
import { LangProvider } from "@/components/LangProvider";
import { TopBar } from "@/components/TopBar";
import "./globals.css";

/** ES: Tipografía redondeada y legible para niños. / EN: Rounded, child-friendly typeface. */
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin", "latin-ext"] });

/** ES: Título y descripción por idioma (pestaña y buscadores). / EN: Title and description per language (tab and search engines). */
const META = {
  es: {
    title: "Lumi · Aprender con luz propia",
    description:
      "La IA que tus hijos pueden usar y tú puedes ver. Cuentos, ciencia, imaginación, retos e idiomas para 6 a 17 años, con control parental y datos en la UE.",
    og: "La IA que tus hijos pueden usar y tú puedes ver. Datos en la UE, sin anuncios, control parental.",
    alt: "Lumi, la compañera digital de luz",
    locale: "es_ES",
  },
  en: {
    title: "Lumi · Learning that shines",
    description:
      "The AI your kids can use and you can see. Stories, science, imagination, puzzles and languages for ages 6 to 17, with parental controls and data kept in the EU.",
    og: "The AI your kids can use and you can see. EU data, no ads, parental controls.",
    alt: "Lumi, the digital companion made of light",
    locale: "en_GB",
  },
};

/** ES: Enlaces del pie. / EN: Footer links. */
const FOOT = {
  es: { home: "Inicio", privacy: "Privacidad", license: "Licencia MIT" },
  en: { home: "Home", privacy: "Privacy", license: "MIT License" },
};

export async function generateMetadata(): Promise<Metadata> {
  const m = META[await getLang()];
  return {
    metadataBase: new URL(process.env.SITE_URL ?? "https://lumi.amplify.app"),
    title: m.title,
    description: m.description,
    applicationName: "Lumi",
    openGraph: {
      title: m.title,
      description: m.og,
      images: [{ url: "/lumi/lumi-6-9.webp", alt: m.alt }],
      locale: m.locale,
      alternateLocale: m.locale === "es_ES" ? "en_GB" : "es_ES",
      type: "website",
    },
    appleWebApp: { capable: true, title: "Lumi", statusBarStyle: "black-translucent" },
  };
}

export const viewport: Viewport = { themeColor: "#0b0f2a", colorScheme: "dark" };

// Todas las páginas dependen del idioma (cookie): se pintan en el servidor en cada petición, ya traducidas.
// Every page depends on the language (cookie): rendered on the server per request, already translated.
export const instant = false;

/** ES: Esqueleto común: idioma, barra superior, contenido y pie. / EN: Shared shell: language, top bar, content and footer. */
export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = await getLang();
  const f = FOOT[lang];
  return (
    <html lang={lang} className={`${nunito.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#fffaf0] text-indigo-50 font-sans">
        <LangProvider initial={lang}>
          <TopBar />
          <main className="flex-1 flex flex-col">{children}</main>
          <footer className="text-center text-xs text-slate-400 py-6 space-x-4">
            <Link href="/" className="hover:underline">{f.home}</Link>
            <Link href="/privacidad" className="hover:underline">{f.privacy}</Link>
            <span>
              © 2026{" "}
              <Link href="/privacidad#creador" className="hover:underline">LumiArtsStudios</Link> · {f.license}
            </span>
          </footer>
        </LangProvider>
      </body>
    </html>
  );
}
