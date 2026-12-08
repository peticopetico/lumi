-- Conversación por voz con Lumi (Amazon Nova 2 Sonic).
-- La voz de un menor es un dato personal: va DESACTIVADA por defecto y solo
-- el adulto dueño del perfil puede activarla (la política children_update_own
-- de la migración anterior ya limita la actualización al dueño).

alter table public.children
  add column voice_enabled boolean not null default false;

-- Para que el panel de padres distinga lo escrito de lo hablado.
-- El audio nunca se guarda: solo la transcripción y la respuesta en texto.
alter table public.messages
  add column via text not null default 'text' check (via in ('text', 'voice'));
