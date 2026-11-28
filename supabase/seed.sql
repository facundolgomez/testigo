-- Testigo — datos de la demo (SPEC-TECNICO.md §6)
-- Correr DESPUÉS de schema.sql, en Supabase → SQL Editor.
-- Los UUIDs son fijos a propósito: la API, el script seed-demo y los tests los usan.

insert into organizaciones (id, nombre, tipo) values
  ('11111111-1111-4111-8111-111111111111', 'Acopio La Esperanza', 'ACOPIO'),
  ('22222222-2222-4222-8222-222222222222', 'Molino del Sur',      'MOLINO')
on conflict (id) do update set nombre = excluded.nombre, tipo = excluded.tipo;

-- ---------------------------------------------------------------------------
-- PERFILES (paso manual)
-- 1. Supabase → Authentication → Users → "Add user" → "Create new user":
--      acopio@demo.test  (con una contraseña; tildar "Auto Confirm User")
--      molino@demo.test  (ídem)
-- 2. Copiar el "UID" de cada usuario (columna UID de la lista).
-- 3. Reemplazar los dos <UID-...> de abajo, descomentar (sacar los "--") y Run.
--    Alternativa sin copiar UIDs: el bloque "por mail" de más abajo.
-- ---------------------------------------------------------------------------

-- insert into perfiles (user_id, organizacion_id, nombre) values
--   ('<UID-ACOPIO>', '11111111-1111-4111-8111-111111111111', 'Operario Acopio'),
--   ('<UID-MOLINO>', '22222222-2222-4222-8222-222222222222', 'Laboratorio Molino')
-- on conflict (user_id) do nothing;

-- Por mail (no hace falta copiar UIDs; los usuarios tienen que existir ya):
-- insert into perfiles (user_id, organizacion_id, nombre)
-- select id, '11111111-1111-4111-8111-111111111111', 'Operario Acopio' from auth.users where email = 'acopio@demo.test'
-- union all
-- select id, '22222222-2222-4222-8222-222222222222', 'Laboratorio Molino' from auth.users where email = 'molino@demo.test'
-- on conflict (user_id) do nothing;

-- La MUESTRA-0230 (respaldo de la demo) NO se carga acá: necesita foto, hash y
-- la transacción en la cadena. La deja lista el script `app/scripts/seed-demo.ts` (tarea A16).
