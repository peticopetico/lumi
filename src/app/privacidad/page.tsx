/**
 * Política de privacidad en los dos idiomas (texto legal: cada versión entera en su componente).
 * Privacy policy in both languages (legal text: each version whole in its own component).
 */
import { getLang } from "@/lib/i18n-server";

function Es() {
  return (
    <>
      <h1 className="text-3xl font-extrabold text-aurora">Privacidad y protección de menores</h1>
      <p className="rounded-2xl border border-amber-300/30 bg-amber-400/10 p-4 text-sm">
        Lumi está en <strong>versión beta</strong>. Este texto es un resumen provisional y no sustituye a una
        política de privacidad revisada legalmente, que se publicará antes de cualquier versión comercial.
      </p>

      <h2 className="text-xl font-bold">Quién tiene la cuenta</h2>
      <p>
        Solo personas adultas pueden crear una cuenta, declarando ser madre, padre o tutor legal. Los menores
        no se registran ni dan datos propios: usan Lumi desde un perfil que crea el adulto, identificado solo por
        un alias y un rango de edad (6-9, 10-13 o 14-17 años).
      </p>

      <h2 className="text-xl font-bold">Qué datos guardamos</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Del adulto: nombre, correo electrónico, contraseña cifrada y la fecha y versión de su consentimiento.</li>
        <li>De cada perfil infantil: alias, rango de edad, secciones permitidas y límite diario.</li>
        <li>Las conversaciones, para que el adulto pueda revisarlas. Se pueden borrar en cualquier momento desde el panel.</li>
      </ul>
      <p>No pedimos ni guardamos nombres reales completos, fotos, grabaciones de voz, ubicación ni datos del colegio.</p>

      <h2 className="text-xl font-bold">Dónde se guardan</h2>
      <p>
        En servidores de Amazon Web Services en la Unión Europea (Estocolmo, Suecia). Los modelos de IA (Amazon Nova)
        se ejecutan en la misma región. Los datos no se usan para entrenar modelos ni se venden a terceros.
      </p>

      <h2 className="text-xl font-bold">Cómo protegemos a los menores</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Instrucciones de comportamiento adaptadas a cada edad.</li>
        <li>Filtro de seguridad en lo que escribe el menor y en lo que responde la IA, en castellano y en inglés.</li>
        <li>Detección de datos personales (teléfono, correo, dirección) para que el menor no los comparta.</li>
        <li>Si el menor expresa que está en apuros, Lumi le anima a hablar con un adulto y le indica el teléfono 116 111.</li>
        <li>Límite diario de mensajes y secciones elegidas por el adulto.</li>
      </ul>

      <h2 className="text-xl font-bold">Tus derechos</h2>
      <p>
        Puedes borrar perfiles e historiales desde el panel. Si pides que se borre tu cuenta, se eliminan con ella
        todos los datos asociados. Para ejercer tus derechos de acceso, rectificación o supresión (RGPD), escribe al responsable del proyecto a
        través del repositorio público de Lumi en GitHub.
      </p>

      <h2 id="creador" className="scroll-mt-8 text-xl font-bold">Quién crea Lumi</h2>
      <p>
        Lumi es un proyecto de <strong>LumiArtsStudios</strong>, creado por <strong>Andrés Alejandro Villaverde Rodríguez</strong>,
        responsable del proyecto. El código se publica bajo licencia MIT.
      </p>
    </>
  );
}

function En() {
  return (
    <>
      <h1 className="text-3xl font-extrabold text-aurora">Privacy and child protection</h1>
      <p className="rounded-2xl border border-amber-300/30 bg-amber-400/10 p-4 text-sm">
        Lumi is in <strong>beta</strong>. This text is a provisional summary and does not replace a legally reviewed
        privacy policy, which will be published before any commercial version.
      </p>

      <h2 className="text-xl font-bold">Who owns the account</h2>
      <p>
        Only adults can create an account, declaring that they are a mother, father or legal guardian. Children do not
        register or give any data of their own: they use Lumi from a profile the adult creates, identified only by a
        nickname and an age range (6-9, 10-13 or 14-17).
      </p>

      <h2 className="text-xl font-bold">What data we keep</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>About the adult: name, email address, encrypted password and the date and version of their consent.</li>
        <li>About each child profile: nickname, age range, allowed sections and daily limit.</li>
        <li>The conversations, so the adult can review them. They can be deleted at any time from the dashboard.</li>
      </ul>
      <p>We do not ask for or keep full real names, photos, voice recordings, location or school details.</p>

      <h2 className="text-xl font-bold">Where it is stored</h2>
      <p>
        On Amazon Web Services servers in the European Union (Stockholm, Sweden). The AI models (Amazon Nova) run in the
        same region. The data is not used to train models and is never sold to third parties.
      </p>

      <h2 className="text-xl font-bold">How we protect children</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Behaviour instructions adapted to each age.</li>
        <li>A safety filter on what the child writes and on what the AI replies, in Spanish and English.</li>
        <li>Detection of personal data (phone, email, address) so the child doesn&apos;t share it.</li>
        <li>If the child says they are in trouble, Lumi encourages them to talk to an adult and gives them the 116 111 helpline.</li>
        <li>A daily message limit and sections chosen by the adult.</li>
      </ul>

      <h2 className="text-xl font-bold">Your rights</h2>
      <p>
        You can delete profiles and histories from the dashboard. If you ask for your account to be deleted, all its
        associated data is deleted with it. To exercise your rights of access, rectification or erasure (GDPR), contact
        the project owner through Lumi&apos;s public repository on GitHub.
      </p>

      <h2 id="creador" className="scroll-mt-8 text-xl font-bold">Who makes Lumi</h2>
      <p>
        Lumi is a <strong>LumiArtsStudios</strong> project, created by <strong>Andrés Alejandro Villaverde Rodríguez</strong>,
        who is responsible for it. The code is published under the MIT license.
      </p>
    </>
  );
}

export default async function Privacidad() {
  const lang = await getLang();
  return (
    <article className="mx-auto w-full max-w-3xl space-y-4 px-6 py-12 leading-relaxed">{lang === "en" ? <En /> : <Es />}</article>
  );
}
