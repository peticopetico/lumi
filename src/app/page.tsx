import Link from "next/link";
import { SECTIONS } from "@/lib/sections";
import { LumiLogo } from "@/components/LumiLogo";

const TRUST = [
  ["🌍", "Datos en la UE", "IA y base de datos en Estocolmo (AWS eu-north-1)."],
  ["🚫", "Sin anuncios", "Ni publicidad ni venta de datos. Nunca."],
  ["🔒", "No entrena con sus chats", "Amazon Bedrock no usa las conversaciones para entrenar modelos."],
  ["👨‍👩‍👧", "El adulto decide", "Secciones, límites, voz e historial bajo control familiar."],
];

const STEPS = [
  ["1", "Crea tu cuenta de adulto", "Solo mayores de edad. Tus hijos nunca dan su correo ni su nombre real."],
  ["2", "Configura cada perfil", "Un alias, su edad, las secciones que quieres y cuántos mensajes al día."],
  ["3", "Lumi aprende a su ritmo", "Adapta lenguaje, voz y retos a su edad. Tú ves el resumen semanal."],
];

const SAFETY = [
  ["Filtro de entrada", "Detecta temas no aptos y datos personales (teléfono, dirección, contraseñas) antes de que lleguen a la IA."],
  ["Instrucciones por edad", "Tres estilos distintos (6-9, 10-13, 14-17): no hace los deberes, guía para pensar."],
  ["Filtro de salida", "Cada respuesta, y en voz cada frase antes de sonar, pasa otra revisión. Sin enlaces externos."],
  ["Señales de alarma", "Si detecta angustia, lo deriva a un adulto y al 116 111 (ayuda a la infancia)."],
];

const COMPARE: [string, string, string][] = [
  ["Diseñado para menores de 6 a 17 años", "✓", "—"],
  ["Cuenta del adulto, perfiles con alias", "✓", "—"],
  ["Límites diarios y secciones a elección de la familia", "✓", "—"],
  ["Resumen semanal e historial borrable por la familia", "✓", "—"],
  ["Personaje y voz que crecen con la edad", "✓", "—"],
  ["Datos tratados en la UE", "✓", "Depende"],
];

const FAQ = [
  ["¿Cuánto cuesta?", "Lumi es gratis durante la beta. Cada familia decide cuántos mensajes al día puede usar cada perfil."],
  ["¿Se graba la voz de mi hijo?", "No. La voz solo se envía para entenderla y responder; no se guarda audio. En el historial queda el texto. La voz está desactivada hasta que el adulto la permite."],
  ["¿Puede Lumi equivocarse?", "Sí: es una IA. Por eso hay filtros en los dos sentidos, historial para la familia y la recomendación de usarla siempre con supervisión."],
  ["¿Puedo borrar todo?", "Sí. Puedes borrar el historial de cada perfil, el perfil entero o tu cuenta, cuando quieras y al momento."],
];

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <section className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
        <div className="text-center md:text-left">
          <p className="inline-block rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-bold tracking-wide text-cyan-200">
            ✦ Compañera de IA para aprender · de 6 a 17 años
          </p>
          <h1 className="mt-4 text-6xl font-black tracking-tight sm:text-7xl"><LumiLogo /></h1>
          <p className="mt-3 text-2xl font-bold text-indigo-50 sm:text-3xl">
            La IA que tus hijos pueden usar.<br className="hidden sm:block" /> Y tú puedes ver.
          </p>
          <p className="mx-auto mt-3 max-w-xl text-slate-300 md:mx-0">
            Cuentos, ciencia, imaginación, retos e idiomas, por escrito o hablando. Lumi crece con ellos y la
            familia tiene siempre el control: secciones, límites, voz e historial completo.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3 md:justify-start">
            <Link href="/acceso" className="btn-primary">Crear cuenta familiar gratis</Link>
            <a href="#seguridad" className="btn-ghost">Cómo la protegemos</a>
          </div>
        </div>
        <div className="lumi-stage relative mx-auto" style={{ width: 230, ["--float" as string]: "3.4s", ["--hop" as string]: "10px" }}>
          <div className="lumi-float">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/lumi/lumi-6-9.webp" alt="Lumi, la compañera digital de luz" className="lumi-img w-full" />
            <div className="lumi-halo" aria-hidden />
          </div>
        </div>
      </section>

      <section className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Compromisos">
        {TRUST.map(([icon, t, d]) => (
          <div key={t} className="glass flex gap-3 rounded-2xl p-4">
            <span className="text-2xl" aria-hidden>{icon}</span>
            <div>
              <div className="font-extrabold text-white">{t}</div>
              <div className="text-xs leading-snug text-slate-400">{d}</div>
            </div>
          </div>
        ))}
      </section>

      <section className="mt-16">
        <h2 className="text-center text-sm font-bold uppercase tracking-[0.2em] text-slate-400">Siete mundos para explorar</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Object.values(SECTIONS).map((s) => (
            <div key={s.letter} className="glass flex flex-col items-center rounded-2xl px-3 py-4 text-center">
              <span className={`orb orb-xs orb-${s.letter}`} style={{ animation: "none" }} aria-hidden>
                <span className="orb-emoji">{s.emoji}</span>
              </span>
              <h3 className="mt-2 font-extrabold text-white">{s.name}</h3>
              <p className="mt-1 text-xs leading-snug text-slate-400">{s.tagline}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-center text-3xl font-black"><span className="text-aurora">Listo en dos minutos</span></h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {STEPS.map(([n, t, d]) => (
            <li key={n} className="card">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-amber-300 to-pink-300 font-black text-indigo-950">{n}</span>
              <h3 className="mt-3 text-lg font-extrabold text-white">{t}</h3>
              <p className="mt-1 text-sm text-slate-300">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16">
        <h2 className="text-center text-3xl font-black"><span className="text-aurora">Lumi crece con ellos</span></h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-slate-300">
          Cambia su aspecto, su voz, su forma de hablar y lo exigente de sus retos en cada etapa.
        </p>
        <div className="mt-8 grid items-end gap-4 sm:grid-cols-3">
          {[
            ["6 a 9 años", "/lumi/lumi-6-9.webp", 200, "Frases cortas, cuentos y mucha ayuda. Respuestas tocables para no depender del teclado."],
            ["10 a 13 años", "/lumi/lumi-10-13.webp", 262, "Explica y pregunta. Ayuda a pensar, no hace los deberes."],
            ["14 a 17 años", "/lumi/lumi-14-17.webp", 300, "Conversación más abierta, pensamiento crítico y filtro siempre activo."],
          ].map(([t, src, h, d]) => (
            <div key={t as string} className="card flex flex-col items-center text-center">
              <div className="lumi-stage" style={{ ["--float" as string]: "3.6s", ["--hop" as string]: "8px" }}>
                <div className="lumi-float">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src as string} alt={`Lumi a los ${t}`} style={{ height: h as number }} className="lumi-img w-auto" />
                  <div className="lumi-halo" aria-hidden />
                </div>
              </div>
              <h3 className="text-aurora mt-4 inline-block text-lg font-extrabold">{t}</h3>
              <p className="mt-1 text-sm text-slate-300">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="seguridad" className="mt-16 scroll-mt-8">
        <h2 className="text-center text-3xl font-black"><span className="text-aurora">Seguridad en cuatro capas</span></h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-slate-300">
          Ninguna IA es perfecta. Por eso Lumi no confía en una sola barrera.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {SAFETY.map(([t, d], i) => (
            <div key={t} className="card flex gap-4">
              <span className="text-aurora text-3xl font-black">{i + 1}</span>
              <div>
                <h3 className="font-extrabold text-white">{t}</h3>
                <p className="mt-1 text-sm text-slate-300">{d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-center text-3xl font-black"><span className="text-aurora">¿Por qué no un chatbot cualquiera?</span></h2>
        <div className="glass mx-auto mt-6 max-w-3xl overflow-hidden rounded-3xl">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.06] text-xs uppercase tracking-widest text-slate-400">
              <tr>
                <th className="px-5 py-3 font-bold"><span className="sr-only">Característica</span></th>
                <th className="px-5 py-3 text-center font-black text-white">Lumi</th>
                <th className="px-5 py-3 text-center font-bold">Chatbot generalista</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([f, a, b]) => (
                <tr key={f} className="border-t border-white/10">
                  <td className="px-5 py-3 text-slate-200">{f}</td>
                  <td className="px-5 py-3 text-center text-lg font-black text-emerald-300">{a}</td>
                  <td className="px-5 py-3 text-center text-slate-400">{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-3xl">
        <h2 className="text-center text-3xl font-black"><span className="text-aurora">Preguntas de familias</span></h2>
        <div className="mt-6 space-y-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="glass group rounded-2xl px-5 py-4">
              <summary className="cursor-pointer list-none font-extrabold text-white">
                <span className="mr-2 inline-block transition group-open:rotate-90">›</span>
                {q}
              </summary>
              <p className="mt-2 text-sm text-slate-300">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="glass mt-16 rounded-3xl p-8 text-center">
        <h2 className="text-3xl font-black text-white">Que aprendan con luz propia.</h2>
        <p className="mt-2 text-slate-300">Gratis durante la beta. Sin tarjeta. Borra tus datos cuando quieras.</p>
        <Link href="/acceso" className="btn-primary mt-6">Empezar ahora</Link>
      </section>
    </div>
  );
}
