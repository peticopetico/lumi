-- Invalida los códigos de la migración anterior: eran cortos y sus hashes iban a quedar en un
-- repositorio público. Los códigos nuevos (80 bits) se cargan directamente en cada base de datos
-- con service_role y sus hashes nunca entran en el repositorio.
delete from public.invites where used_by is null;
