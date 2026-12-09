/**
 * Textos de la página de acceso (entrar o crear cuenta con código de invitación).
 * Texts of the sign-in page (sign in, or create an account with an invite code).
 */
import type { Lang } from "@/lib/i18n";

export const T = {
  es: {
    errors: {
      INVALID_EMAIL_OR_PASSWORD: "Correo o contraseña incorrectos.",
      USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya existe una cuenta con ese correo. Inicia sesión.",
      PASSWORD_TOO_SHORT: "La contraseña debe tener al menos 8 caracteres.",
      INVALID_INVITE: "Ese código de invitación no es válido o ya se ha usado.",
      BAD_REQUEST: "Revisa los datos: correo, contraseña de 8 caracteres o más, nombre y código.",
    } as Record<string, string>,
    offline: "No se puede conectar con el servidor. Inténtalo de nuevo.",
    generic: "Algo ha fallado. Inténtalo de nuevo.",
    checks: "Para crear la cuenta tienes que confirmar las dos casillas.",
    consent: "No se pudo guardar el consentimiento. Inténtalo de nuevo.",
    checking: "Comprobando sesión…",
    titleUp: "Crear cuenta familiar",
    titleIn: "Entrar",
    lead: "Solo para personas adultas. Los menores usan Lumi desde el perfil que les crees.",
    code: "Código de invitación",
    codeNote: "Lumi está en beta privada: de momento solo se entra con invitación.",
    name: "Tu nombre",
    email: "Correo electrónico",
    password: "Contraseña (mínimo 8 caracteres)",
    adult: "Soy mayor de edad y madre, padre o tutor legal de los menores que usarán Lumi.",
    privacyA: "He leído la ",
    privacyLink: "política de privacidad",
    privacyB: " y autorizo el uso de Lumi por mis hijos/as bajo mi supervisión.",
    wait: "Un momento…",
    create: "Crear cuenta",
    enter: "Entrar",
    haveAccount: "¿Ya tienes cuenta? ",
    haveCode: "¿Tienes un código de invitación? ",
  },
  en: {
    errors: {
      INVALID_EMAIL_OR_PASSWORD: "Wrong email or password.",
      USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "There's already an account with that email. Please sign in.",
      PASSWORD_TOO_SHORT: "The password must have at least 8 characters.",
      INVALID_INVITE: "That invitation code isn't valid or has already been used.",
      BAD_REQUEST: "Please check your details: email, a password of 8 characters or more, name and code.",
    } as Record<string, string>,
    offline: "Can't connect to the server. Please try again.",
    generic: "Something went wrong. Please try again.",
    checks: "To create the account you need to tick both boxes.",
    consent: "Your consent couldn't be saved. Please try again.",
    checking: "Checking your session…",
    titleUp: "Create a family account",
    titleIn: "Sign in",
    lead: "For adults only. Children use Lumi from the profile you create for them.",
    code: "Invitation code",
    codeNote: "Lumi is in private beta: for now you can only join with an invitation.",
    name: "Your name",
    email: "Email",
    password: "Password (at least 8 characters)",
    adult: "I am an adult and the mother, father or legal guardian of the children who will use Lumi.",
    privacyA: "I have read the ",
    privacyLink: "privacy policy",
    privacyB: " and I allow my children to use Lumi under my supervision.",
    wait: "Just a moment…",
    create: "Create account",
    enter: "Sign in",
    haveAccount: "Already have an account? ",
    haveCode: "Have an invitation code? ",
  },
} satisfies Record<Lang, unknown>;

/** ES: Textos de un idioma. / EN: Texts for one language. */
export type AccessTexts = (typeof T)[Lang];
