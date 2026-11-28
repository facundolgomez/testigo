// Crea (o resetea) los usuarios de demo en Supabase Auth y sus perfiles.
// Uso, desde app/:   node --env-file=.env.local scripts/crear-usuarios-demo.mjs
// Las contraseñas generadas quedan en app/.env.usuarios-demo (ignorado por git).
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL || !KEY) {
  console.error("Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local");
  process.exit(1);
}

const USUARIOS = [
  { email: "acopio@demo.test", org: "11111111-1111-4111-8111-111111111111", nombre: "Operario Acopio" },
  { email: "molino@demo.test", org: "22222222-2222-4222-8222-222222222222", nombre: "Laboratorio Molino" },
];

const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };

async function api(path, init = {}) {
  const r = await fetch(`${URL}${path}`, { ...init, headers: { ...headers, ...init.headers } });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${init.method ?? "GET"} ${path} → ${r.status}: ${texto}`);
  return texto ? JSON.parse(texto) : null;
}

const { users } = await api("/auth/v1/admin/users?per_page=1000");
const lineas = ["# Usuarios de demo de Testigo. NO COMMITEAR."];

for (const u of USUARIOS) {
  const password = randomBytes(9).toString("base64url");
  const existente = users.find((x) => x.email === u.email);
  const user = existente
    ? await api(`/auth/v1/admin/users/${existente.id}`, { method: "PUT", body: JSON.stringify({ password, email_confirm: true }) })
    : await api("/auth/v1/admin/users", { method: "POST", body: JSON.stringify({ email: u.email, password, email_confirm: true }) });

  await api("/rest/v1/perfiles?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ user_id: user.id, organizacion_id: u.org, nombre: u.nombre }),
  });

  lineas.push(`${u.email} ${password}`);
  console.log(`${existente ? "Reseteado" : "Creado"}: ${u.email}`);
}

writeFileSync(new globalThis.URL("../.env.usuarios-demo", import.meta.url), lineas.join("\n") + "\n");
console.log("Contraseñas guardadas en app/.env.usuarios-demo");
