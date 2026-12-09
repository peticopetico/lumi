import type { MetadataRoute } from "next";

/** ES: Instalable en tablets y móviles (pantalla completa, sin barra del navegador). / EN: Installable on tablets and phones (full screen, no browser bar). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lumi · Aprender con luz propia",
    short_name: "Lumi",
    description: "Compañera de IA para aprender, de 6 a 17 años, con control parental.",
    start_url: "/panel",
    display: "standalone",
    background_color: "#0b0f2a",
    theme_color: "#0b0f2a",
    lang: "es",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
