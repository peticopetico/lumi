-- Registro solo por invitación (prueba de concepto). Cada código sirve una vez.
-- Solo se guarda el hash SHA-256 del código; los códigos en claro no están en el repositorio.
-- Nadie salvo el servidor (service_role) puede leer ni tocar esta tabla: sin grants ni políticas.
create table public.invites (
  code_hash text primary key,
  used_by text,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.invites enable row level security;
revoke all on public.invites from anon, authenticated;

insert into public.invites (code_hash) values
  ('9a99f079724382033a56fa67a6b85694a004881cb7e3a2764d7126ead079bb09'),
  ('cedef504cd6722c8fb9f051d8c44c2c0ce06e75158536d011fb2ca1dc61b2754'),
  ('523a6a07416723ee751a1086708670e33e4b7412d9c450268fad68b88ea39c0a'),
  ('7dfe8344525aeec99ac350bff224f95f7db49c69657645cdd1b7158d3f085ee5'),
  ('46cafc5d0215db7741d931606a26d8e6f1e4774ef9993458effa7aa8500a53e8'),
  ('7c11b0c684fb63792608aa5d8749bf782340040c610ff47ad3ebae0a14f41d2c'),
  ('3f3cd9a2325c4f42fe0a0d8adf05671e1eeeb611c2b4e34478cb8868718ca2ca'),
  ('45cfee235368c16fbda6ddb85183c07b3abda4e57a1ec100b7b47c52649f49c2'),
  ('8d777b4715b3a7e15773b04a6f2b3729e9c2a1511d2d31031df356035112e3ed'),
  ('9fefbb9d81a854e45da33c32273fe7579d1ee4e943ef7853ba5f30d947f01290');
