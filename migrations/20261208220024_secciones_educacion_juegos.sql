-- Nuevas secciones E (Educación: trivia por edades) y J (Juegos: minijuegos por turnos).
-- Como con Idiomas, los perfiles existentes no las reciben solas: la familia las activa en el panel.
alter table public.children drop constraint if exists children_sections_check;
alter table public.children add constraint children_sections_check
  check (sections <@ array['L','U','M','I','P','E','J'] and cardinality(sections) >= 1);
alter table public.children alter column sections set default array['L','U','M','I','P','E','J'];

alter table public.messages drop constraint if exists messages_section_check;
alter table public.messages add constraint messages_section_check
  check (section in ('L','U','M','I','P','E','J'));
