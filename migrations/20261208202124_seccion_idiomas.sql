-- Nueva sección P: práctica de idiomas. Los perfiles existentes no la reciben
-- automáticamente: la activa la familia desde el panel.
alter table public.children drop constraint if exists children_sections_check;
alter table public.children add constraint children_sections_check
  check (sections <@ array['L','U','M','I','P'] and cardinality(sections) >= 1);
alter table public.children alter column sections set default array['L','U','M','I','P'];

alter table public.messages drop constraint if exists messages_section_check;
alter table public.messages add constraint messages_section_check
  check (section in ('L','U','M','I','P'));
