/**
 * Portada pública: qué es Lumi, sus secciones, cómo protege a los niños y cómo empezar.
 * Public home page: what Lumi is, its sections, how it protects children and how to start.
 */
import Link from "next/link";
import { sectionsIn } from "@/lib/sections";
import { getLang } from "@/lib/i18n-server";
import { LumiLogo } from "@/components/LumiLogo";

/** ES: Textos de la portada. / EN: Home page texts. */
const T = {
  es: {
    badge: "✦ Compañera de IA para aprender · de 6 a 17 años",
    claimA: "La IA que tus hijos pueden usar.",
    claimB: "Y tú puedes ver.",
    lead: "Cuentos, ciencia, imaginación, retos e idiomas, por escrito o hablando. Lumi crece con ellos y la familia tiene siempre el control: secciones, límites, voz e historial completo.",
    create: "Crear cuenta familiar",
    signin: "Ya tengo cuenta: entrar",
    how: "Cómo la protegemos",
    alt: "Lumi, la compañera digital de luz",
    commitments: "Compromisos",
    trust: [
      ["🌍", "Datos en la UE", "IA y base de datos en Estocolmo (AWS eu-north-1)."],
      ["🚫", "Sin anuncios", "Ni publicidad ni venta de datos. Nunca."],
      ["🔒", "No entrena con sus chats", "Amazon Bedrock no usa las conversaciones para entrenar modelos."],
      ["👨‍👩‍👧", "El adulto decide", "Secciones, límites, voz e historial bajo control familiar."],
    ],
    worlds: "Siete mundos para explorar",
    ready: "Listo en dos minutos",
    steps: [
      ["1", "Crea tu cuenta de adulto", "Solo mayores de edad. Tus hijos nunca dan su correo ni su nombre real."],
      ["2", "Configura cada perfil", "Un alias, su edad, las secciones que quieres y cuántos mensajes al día."],
      ["3", "Lumi aprende a su ritmo", "Adapta lenguaje, voz y retos a su edad. Tú ves el resumen semanal."],
    ],
    grows: "Lumi crece con ellos",
    growsLead: "Cambia su aspecto, su voz, su forma de hablar y lo exigente de sus retos en cada etapa.",
    ages: [
      ["6 a 9 años", "Frases cortas, cuentos y mucha ayuda. Respuestas tocables para no depender del teclado."],
      ["10 a 13 años", "Explica y pregunta. Ayuda a pensar, no hace los deberes."],
      ["14 a 17 años", "Conversación más abierta, pensamiento crítico y filtro siempre activo."],
    ],
    ageAlt: (a: string) => `Lumi a los ${a}`,
    safetyTitle: "Seguridad en cuatro capas",
    safetyLead: "Ninguna IA es perfecta. Por eso Lumi no confía en una sola barrera.",
    safety: [
      ["Filtro de entrada", "Detecta temas no aptos y datos personales (teléfono, dirección, contraseñas) antes de que lleguen a la IA."],
      ["Instrucciones por edad", "Tres estilos distintos (6-9, 10-13, 14-17): no hace los deberes, guía para pensar."],
      ["Filtro de salida", "Cada respuesta, y en voz cada frase antes de sonar, pasa otra revisión. Sin enlaces externos."],
      ["Señales de alarma", "Si detecta angustia, lo deriva a un adulto y al 116 111 (ayuda a la infancia)."],
    ],
    whyTitle: "¿Por qué no un chatbot cualquiera?",
    feature: "Característica",
    generic: "Chatbot generalista",
    compare: [
      ["Diseñado para menores de 6 a 17 años", "✓", "—"],
      ["Cuenta del adulto, perfiles con alias", "✓", "—"],
      ["Límites diarios y secciones a elección de la familia", "✓", "—"],
      ["Resumen semanal e historial borrable por la familia", "✓", "—"],
      ["Personaje y voz que crecen con la edad", "✓", "—"],
      ["En castellano y en inglés", "✓", "Depende"],
      ["Datos tratados en la UE", "✓", "Depende"],
    ],
    faqTitle: "Preguntas de familias",
    faq: [
      ["¿Cuánto cuesta?", "Lumi es gratis durante la beta, que de momento es solo con invitación. Cada familia decide cuántos mensajes al día puede usar cada perfil."],
      ["¿Se graba la voz de mi hijo?", "No. La voz solo se envía para entenderla y responder; no se guarda audio. En el historial queda el texto. La voz está desactivada hasta que el adulto la permite."],
      ["¿Puede Lumi equivocarse?", "Sí: es una IA. Por eso hay filtros en los dos sentidos, historial para la familia y la recomendación de usarla siempre con supervisión."],
      ["¿Puedo borrar todo?", "Sí. Puedes borrar el historial de cada perfil, el perfil entero o tu cuenta, cuando quieras y al momento."],
    ],
    endTitle: "Que aprendan con luz propia.",
    endLead: "Gratis durante la beta. Sin tarjeta. Borra tus datos cuando quieras.",
    start: "Tengo un código de invitación",
  },
  en: {
    badge: "✦ An AI learning companion · ages 6 to 17",
    claimA: "The AI your kids can use.",
    claimB: "And you can see.",
    lead: "Stories, science, imagination, puzzles and languages, by typing or talking. Lumi grows with them and the family is always in control: sections, limits, voice and the full history.",
    create: "Create a family account",
    signin: "I have an account: sign in",
    how: "How we keep them safe",
    alt: "Lumi, the digital companion made of light",
    commitments: "Our commitments",
    trust: [
      ["🌍", "Data in the EU", "AI and database in Stockholm (AWS eu-north-1)."],
      ["🚫", "No ads", "No advertising and no selling of data. Ever."],
      ["🔒", "No training on their chats", "Amazon Bedrock doesn't use conversations to train models."],
      ["👨‍👩‍👧", "The adult decides", "Sections, limits, voice and history under family control."],
    ],
    worlds: "Seven worlds to explore",
    ready: "Ready in two minutes",
    steps: [
      ["1", "Create your adult account", "Adults only. Your children never give their email or real name."],
      ["2", "Set up each profile", "A nickname, their age, the sections you want and how many messages a day."],
      ["3", "Lumi learns at their pace", "It adapts language, voice and challenges to their age. You see the weekly summary."],
    ],
    grows: "Lumi grows with them",
    growsLead: "Her look, her voice, the way she talks and how demanding her challenges are change at every stage.",
    ages: [
      ["Ages 6 to 9", "Short sentences, stories and lots of help. Tap-to-answer replies so they don't depend on the keyboard."],
      ["Ages 10 to 13", "Explains and asks. Helps them think, never does their homework."],
      ["Ages 14 to 17", "More open conversation, critical thinking and the filter always on."],
    ],
    ageAlt: (a: string) => `Lumi for ${a.toLowerCase()}`,
    safetyTitle: "Four layers of safety",
    safetyLead: "No AI is perfect. That's why Lumi never relies on a single barrier.",
    safety: [
      ["Input filter", "Catches unsuitable topics and personal data (phone, address, passwords) before they reach the AI."],
      ["Age-based instructions", "Three different styles (6-9, 10-13, 14-17): it never does their homework, it guides them to think."],
      ["Output filter", "Every reply, and in voice every sentence before it plays, gets a second check. No external links."],
      ["Warning signs", "If it detects distress, it points them to a trusted adult and to 116 111 (the child helpline)."],
    ],
    whyTitle: "Why not just any chatbot?",
    feature: "Feature",
    generic: "General-purpose chatbot",
    compare: [
      ["Designed for children aged 6 to 17", "✓", "—"],
      ["Adult account, nickname profiles", "✓", "—"],
      ["Daily limits and sections chosen by the family", "✓", "—"],
      ["Weekly summary and history the family can delete", "✓", "—"],
      ["A character and voice that grow with age", "✓", "—"],
      ["In Spanish and English", "✓", "Depends"],
      ["Data processed in the EU", "✓", "Depends"],
    ],
    faqTitle: "Questions from families",
    faq: [
      ["How much does it cost?", "Lumi is free during the beta, which is invitation-only for now. Each family decides how many messages a day each profile can use."],
      ["Is my child's voice recorded?", "No. The voice is only sent to understand it and reply; no audio is stored. The history keeps the text. Voice is off until the adult allows it."],
      ["Can Lumi make mistakes?", "Yes: it's an AI. That's why there are filters in both directions, a history for the family and the advice to always use it with supervision."],
      ["Can I delete everything?", "Yes. You can delete each profile's history, the whole profile or your account, whenever you like and instantly."],
    ],
    endTitle: "Let them learn with their own light.",
    endLead: "Free during the beta. No card. Delete your data whenever you like.",
    start: "I have an invitation code",
  },
};

/** ES: Lumi en cada edad (imagen y altura en px), de menor a mayor. / EN: Lumi at each age (image and height in px), youngest first. */
const LUMI_AGES: [string, number][] = [
  ["/lumi/lumi-6-9.webp", 200],
  ["/lumi/lumi-10-13.webp", 262],
  ["/lumi/lumi-14-17.webp", 300],
];

export default async function Home() {
  const lang = await getLang();
  const t = T[lang];
  const SECTIONS = sectionsIn(lang);
  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <section className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
        <div className="text-center md:text-left">
          <p className="inline-block rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-bold tracking-wide text-cyan-200">
            {t.badge}
          </p>
          <h1 className="mt-4 text-6xl font-black tracking-tight sm:text-7xl"><LumiLogo /></h1>
          <p className="mt-3 text-2xl font-bold text-indigo-50 sm:text-3xl">
            {t.claimA}
            <br className="hidden sm:block" /> {t.claimB}
          </p>
          <p className="mx-auto mt-3 max-w-xl text-slate-300 md:mx-0">{t.lead}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3 md:justify-start">
            <Link href="/acceso?registro" className="btn-primary">{t.create}</Link>
            <Link href="/acceso" className="btn-ghost">{t.signin}</Link>
          </div>
          <a href="#seguridad" className="mt-3 inline-block text-sm text-slate-400 underline">{t.how}</a>
        </div>
        <div className="lumi-stage relative mx-auto" style={{ width: 230, ["--float" as string]: "3.4s", ["--hop" as string]: "10px" }}>
          <div className="lumi-float">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/lumi/lumi-6-9.webp" alt={t.alt} className="lumi-img w-full" />
            <div className="lumi-halo" aria-hidden />
          </div>
        </div>
      </section>

      <section className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label={t.commitments}>
        {t.trust.map(([icon, title, d]) => (
          <div key={title} className="glass flex gap-3 rounded-2xl p-4">
            <span className="text-2xl" aria-hidden>{icon}</span>
            <div>
              <div className="font-extrabold text-white">{title}</div>
              <div className="text-xs leading-snug text-slate-400">{d}</div>
            </div>
          </div>
        ))}
      </section>

      <section className="mt-16">
        <h2 className="text-center text-sm font-bold uppercase tracking-[0.2em] text-slate-400">{t.worlds}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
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
        <h2 className="text-center text-3xl font-black"><span className="text-aurora">{t.ready}</span></h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {t.steps.map(([n, title, d]) => (
            <li key={n} className="card">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-amber-300 to-pink-300 font-black text-indigo-950">{n}</span>
              <h3 className="mt-3 text-lg font-extrabold text-white">{title}</h3>
              <p className="mt-1 text-sm text-slate-300">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16">
        <h2 className="text-center text-3xl font-black"><span className="text-aurora">{t.grows}</span></h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-slate-300">{t.growsLead}</p>
        <div className="mt-8 grid items-end gap-4 sm:grid-cols-3">
          {t.ages.map(([title, d], i) => (
            <div key={title} className="card flex flex-col items-center text-center">
              <div className="lumi-stage" style={{ ["--float" as string]: "3.6s", ["--hop" as string]: "8px" }}>
                <div className="lumi-float">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={LUMI_AGES[i][0]} alt={t.ageAlt(title)} style={{ height: LUMI_AGES[i][1] }} className="lumi-img w-auto" />
                  <div className="lumi-halo" aria-hidden />
                </div>
              </div>
              <h3 className="text-aurora mt-4 inline-block text-lg font-extrabold">{title}</h3>
              <p className="mt-1 text-sm text-slate-300">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="seguridad" className="mt-16 scroll-mt-8">
        <h2 className="text-center text-3xl font-black"><span className="text-aurora">{t.safetyTitle}</span></h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-slate-300">{t.safetyLead}</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {t.safety.map(([title, d], i) => (
            <div key={title} className="card flex gap-4">
              <span className="text-aurora text-3xl font-black">{i + 1}</span>
              <div>
                <h3 className="font-extrabold text-white">{title}</h3>
                <p className="mt-1 text-sm text-slate-300">{d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-center text-3xl font-black"><span className="text-aurora">{t.whyTitle}</span></h2>
        <div className="glass mx-auto mt-6 max-w-3xl overflow-hidden rounded-3xl">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.06] text-xs uppercase tracking-widest text-slate-400">
              <tr>
                <th className="px-5 py-3 font-bold"><span className="sr-only">{t.feature}</span></th>
                <th className="px-5 py-3 text-center font-black text-white">Lumi</th>
                <th className="px-5 py-3 text-center font-bold">{t.generic}</th>
              </tr>
            </thead>
            <tbody>
              {t.compare.map(([f, a, b]) => (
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
        <h2 className="text-center text-3xl font-black"><span className="text-aurora">{t.faqTitle}</span></h2>
        <div className="mt-6 space-y-3">
          {t.faq.map(([q, a]) => (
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
        <h2 className="text-3xl font-black text-white">{t.endTitle}</h2>
        <p className="mt-2 text-slate-300">{t.endLead}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/acceso?registro" className="btn-primary">{t.start}</Link>
          <Link href="/acceso" className="btn-ghost">{t.signin}</Link>
        </div>
      </section>
    </div>
  );
}
