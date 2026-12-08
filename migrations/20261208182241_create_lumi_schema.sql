-- create lumi schema
-- Lumi v0.1: cuentas de padres/madres, perfiles infantiles por bloque de edad e historial.
-- Toda fila pertenece a la cuenta del adulto (owner_id). Los menores NO tienen cuenta propia.

-- 1. Consentimiento parental: una fila por adulto, escrita al registrarse.
create table public.guardians (
  id               text primary key default auth.uid() references auth."user"(id) on delete cascade,
  display_name     text not null check (char_length(display_name) between 1 and 60),
  is_adult_guardian boolean not null check (is_adult_guardian),   -- declara ser mayor de edad y tutor legal
  consent_version  text not null,
  consent_at       timestamptz not null default now()
);

alter table public.guardians enable row level security;
create policy "guardians_select_own" on public.guardians for select
  to authenticated using ((select auth.uid()) = id);
create policy "guardians_insert_own" on public.guardians for insert
  to authenticated with check ((select auth.uid()) = id);
create policy "guardians_update_own" on public.guardians for update
  to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "guardians_delete_own" on public.guardians for delete
  to authenticated using ((select auth.uid()) = id);
grant select, insert, update, delete on public.guardians to authenticated;

-- 2. Perfiles infantiles: solo un alias (nunca el nombre real) y el bloque de edad.
create table public.children (
  id               bigint generated always as identity primary key,
  owner_id         text not null default auth.uid() references auth."user"(id) on delete cascade,
  nickname         text not null check (char_length(nickname) between 1 and 30),
  age_band         text not null check (age_band in ('6-9', '10-13', '14-17')),
  sections         text[] not null default array['L','U','M','I']
                   check (sections <@ array['L','U','M','I'] and cardinality(sections) >= 1),
  daily_message_limit integer not null default 40 check (daily_message_limit between 5 and 200),
  created_at       timestamptz not null default now()
);

create index children_owner_id_idx on public.children (owner_id);
alter table public.children enable row level security;
create policy "children_select_own" on public.children for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "children_insert_own" on public.children for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "children_update_own" on public.children for update
  to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "children_delete_own" on public.children for delete
  to authenticated using ((select auth.uid()) = owner_id);
grant select, insert, update, delete on public.children to authenticated;

-- 3. Mensajes: el historial que el adulto puede revisar y borrar.
create table public.messages (
  id          bigint generated always as identity primary key,
  owner_id    text not null default auth.uid() references auth."user"(id) on delete cascade,
  child_id    bigint not null references public.children(id) on delete cascade,
  section     text not null check (section in ('L','U','M','I')),
  role        text not null check (role in ('child', 'lumi')),
  content     text not null check (char_length(content) between 1 and 4000),
  blocked     boolean not null default false,   -- true si el filtro de seguridad intervino
  created_at  timestamptz not null default now()
);

create index messages_owner_id_idx on public.messages (owner_id);
create index messages_child_created_idx on public.messages (child_id, created_at);
alter table public.messages enable row level security;
create policy "messages_select_own" on public.messages for select
  to authenticated using ((select auth.uid()) = owner_id);
-- Solo se puede escribir en el historial de un perfil infantil propio.
create policy "messages_insert_own" on public.messages for insert
  to authenticated with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.children c where c.id = child_id and c.owner_id = (select auth.uid()))
  );
create policy "messages_delete_own" on public.messages for delete
  to authenticated using ((select auth.uid()) = owner_id);
grant select, insert, delete on public.messages to authenticated;
