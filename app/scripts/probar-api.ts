/**
 * Prueba end-to-end de TODA la API (Supabase + cadena), como lo haría el frontend.
 *
 *   1. Tener la app corriendo:  cd app && npm run dev          (o probar contra Vercel con API_URL=https://...)
 *   2. cd app && npm run probar-api
 *
 * Usa .env.local (service role) para conseguir sesiones de acopio@demo.test y molino@demo.test
 * sin contraseña (magic link de admin). Crea una muestra PRUEBA-<hora>, recorre todo el flujo y al final
 * borra las filas de la base (en la cadena queda, no molesta).
 */
import { createClient } from "@supabase/supabase-js";
import { BUCKET_FOTOS, supabaseAdmin } from "../src/lib/supabase";

const API = (process.env.API_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const MOLINO = "22222222-2222-4222-8222-222222222222";

function ok(cond: unknown, msg: string, extra?: unknown) {
  if (!cond) {
    console.error(`  ✘ ${msg}`, extra !== undefined ? JSON.stringify(extra, null, 2) : "");
    throw new Error(`FALLÓ: ${msg}`);
  }
  console.log(`  ✔ ${msg}`);
}

async function token(email: string): Promise<string> {
  const { data, error } = await supabaseAdmin().auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw new Error(`No se pudo generar sesión para ${email}: ${error.message}`);
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const r = await anon.auth.verifyOtp({ token_hash: data.properties.hashed_token, type: "magiclink" });
  if (r.error || !r.data.session) throw new Error(`verifyOtp ${email}: ${r.error?.message}`);
  return r.data.session.access_token;
}

async function llamar(metodo: string, ruta: string, tok?: string, body?: BodyInit | object) {
  const headers: Record<string, string> = {};
  if (tok) headers.Authorization = `Bearer ${tok}`;
  let cuerpo: BodyInit | undefined;
  if (body instanceof FormData) cuerpo = body;
  else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    cuerpo = JSON.stringify(body);
  }
  const t0 = Date.now();
  const r = await fetch(`${API}${ruta}`, { method: metodo, headers, body: cuerpo });
  const json = await r.json().catch(() => null);
  console.log(`${metodo} ${ruta} → ${r.status} (${Date.now() - t0} ms)`);
  return { status: r.status, json };
}

async function main() {
  const id = `PRUEBA-${new Date().toISOString().slice(11, 19).replace(/:/g, "")}`;
  console.log(`API: ${API} · muestra de prueba: ${id}\n`);

  const salud = await llamar("GET", "/api/salud");
  ok(salud.json?.chain?.ok, "la app ve el contrato", salud.json);
  ok(salud.json?.supabase?.ok, "la app ve Supabase", salud.json);

  const acopio = await token("acopio@demo.test");
  const molino = await token("molino@demo.test");

  const me = await llamar("GET", "/api/me", acopio);
  ok(me.json?.organizacion?.tipo === "ACOPIO", "GET /api/me (acopio)", me.json);
  ok((await llamar("GET", "/api/me")).status === 401, "sin token → 401");

  const orgs = await llamar("GET", "/api/organizaciones?tipo=MOLINO", acopio);
  ok(orgs.json?.organizaciones?.some((o: { id: string }) => o.id === MOLINO), "GET /api/organizaciones", orgs.json);

  // --- sellar
  const form = new FormData();
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  form.append("foto", new Blob([png], { type: "image/png" }), "foto.png");
  form.append(
    "datos",
    JSON.stringify({
      id,
      comprador_org_id: MOLINO,
      peso_carga_kg: "30000",
      capturada_en: new Date().toISOString(),
      gps: { lat: -33.894512, lon: -60.573021, precision_m: 8 },
      analisis: { humedad: "13,50", granos_picados: "0,40", granos_danados: "0,50", materias_extranas: "0,30", peso_hectolitrico: "79" },
    }),
  );
  const sello = await llamar("POST", "/api/muestras", acopio, form);
  ok(sello.status === 201 && sello.json?.tx_hash, "POST /api/muestras sella", sello.json);
  console.log(`    tx: ${sello.json.tx_url}`);
  ok((await llamar("POST", "/api/muestras", molino, form)).status === 403, "un molino no puede sellar → 403");

  // --- verificar / alterar / reset
  let v = await llamar("GET", `/api/verificar/${id}`);
  ok(v.json?.estado === "VERIFICADO", "verificar → VERIFICADO", v.json);
  ok(v.json?.foto_url, "verificar trae la foto (signed URL)");
  ok((await llamar("GET", "/api/verificar/NO-EXISTE-123")).json?.estado === "NO_ENCONTRADO", "ID inexistente → NO_ENCONTRADO");

  const alt = await llamar("POST", `/api/demo/alterar/${id}`);
  ok(alt.json?.verificacion === "ALTERADO", "demo/alterar → ALTERADO", alt.json);
  v = await llamar("GET", `/api/verificar/${id}`);
  ok(v.json?.estado === "ALTERADO", "verificar después de alterar → ALTERADO", v.json);
  const rst = await llamar("POST", `/api/demo/reset/${id}`);
  ok(rst.json?.verificacion === "VERIFICADO" && rst.json?.granos_picados === 40, "demo/reset → VERIFICADO (40)", rst.json);

  // --- detalle y análisis del molino
  const det = await llamar("GET", `/api/muestras/${id}`, molino);
  ok(det.json?.puede_cargar_analisis && det.json?.origen_si_carga === "PROPIO", "molino puede cargar (PROPIO)", det.json);
  ok(det.json?.verificacion === "VERIFICADO", "detalle → VERIFICADO");

  const an = await llamar("POST", `/api/muestras/${id}/analisis`, molino, {
    analisis: { humedad: "13,60", granos_picados: "0,80", granos_danados: "0,50", materias_extranas: "0,30", peso_hectolitrico: "79" },
    descuento_aplicado: "4",
  });
  const c = an.json?.comparacion;
  ok(
    an.status === 201 && c?.descuentoSegunVendedor === 0 && c?.descuentoSegunComprador === 150 && c?.descuentoAplicado === 400,
    "análisis → 0 / 150 / 400",
    an.json,
  );
  ok(c.fueraTolerancia === 2 && c.conflicto && an.json.estado === "EN_CONFLICTO", "conflicto, picados fuera de tolerancia");
  const dup = await llamar("POST", `/api/muestras/${id}/analisis`, molino, {
    analisis: { humedad: "13,60", granos_picados: "0,80", granos_danados: "0,50", materias_extranas: "0,30", peso_hectolitrico: "79" },
    descuento_aplicado: "4",
  });
  ok(dup.status === 409 && dup.json?.error?.codigo === "ANALISIS_DUPLICADO", "segundo análisis → 409 ANALISIS_DUPLICADO", dup.json);

  const det2 = await llamar("GET", `/api/muestras/${id}`, acopio);
  ok(det2.json?.comparacion?.detalle?.length === 5 && det2.json?.muestra?.estado === "EN_CONFLICTO", "detalle con comparación");
  const lista = await llamar("GET", "/api/muestras", acopio);
  ok(lista.json?.muestras?.some((m: { id: string }) => m.id === id), "GET /api/muestras la incluye");

  // --- A17: el vendedor carga el análisis que le pasó el comprador (DECLARADO_POR_VENDEDOR)
  const id2 = `${id}-D`;
  const form2 = new FormData();
  form2.append("foto", new Blob([png], { type: "image/png" }), "foto.png");
  const datos2 = JSON.parse(String(form.get("datos")));
  form2.append("datos", JSON.stringify({ ...datos2, id: id2, comprador_org_id: null }));
  const sello2 = await llamar("POST", "/api/muestras", acopio, form2);
  ok(sello2.status === 201, "sella una muestra sin comprador", sello2.json);
  const det3 = await llamar("GET", `/api/muestras/${id2}`, acopio);
  ok(det3.json?.origen_si_carga === "DECLARADO_POR_VENDEDOR", "el vendedor cargaría como DECLARADO_POR_VENDEDOR", det3.json);
  const an2 = await llamar("POST", `/api/muestras/${id2}/analisis`, acopio, {
    analisis: { humedad: "13,50", granos_picados: "0,40", granos_danados: "0,50", materias_extranas: "0,30", peso_hectolitrico: "79" },
    descuento_aplicado: "0",
  });
  ok(
    an2.status === 201 && an2.json?.analisis_comprador?.origen === "DECLARADO_POR_VENDEDOR" && an2.json?.estado === "SIN_CONFLICTO",
    "análisis declarado por el vendedor → SIN_CONFLICTO",
    an2.json,
  );

  // --- Flujo sin comprador asignado: el molino escanea el QR, carga su análisis y queda como comprador
  const id3 = `${id}-E`;
  const form3 = new FormData();
  form3.append("foto", new Blob([png], { type: "image/png" }), "foto.png");
  form3.append("datos", JSON.stringify({ ...datos2, id: id3, comprador_org_id: null }));
  const sello3 = await llamar("POST", "/api/muestras", acopio, form3);
  ok(sello3.status === 201, "sella sin elegir comprador", sello3.json);
  const det4 = await llamar("GET", `/api/muestras/${id3}`, molino);
  ok(det4.json?.origen_si_carga === "PROPIO" && det4.json?.puede_cargar_analisis, "el molino que escanea puede cargar (PROPIO)", det4.json);
  const an3 = await llamar("POST", `/api/muestras/${id3}/analisis`, molino, {
    analisis: { humedad: "13,60", granos_picados: "0,80", granos_danados: "0,50", materias_extranas: "0,30", peso_hectolitrico: "79" },
    descuento_aplicado: "4",
  });
  ok(an3.status === 201 && an3.json?.analisis_comprador?.origen === "PROPIO", "análisis del molino sin comprador previo", an3.json);
  const listaMolino = await llamar("GET", "/api/muestras", molino);
  const enMolino = listaMolino.json?.muestras?.find((m: { id: string }) => m.id === id3);
  ok(enMolino?.comprador?.id === MOLINO, "aparece en la lista del molino, con él como comprador", enMolino);
  const listaAcopio = await llamar("GET", "/api/muestras", acopio);
  const enAcopio = listaAcopio.json?.muestras?.find((m: { id: string }) => m.id === id3);
  ok(enAcopio?.comprador?.id === MOLINO, "el acopio ve quién la recibió", enAcopio);
  const ver3 = await llamar("GET", `/api/verificar/${id3}`);
  ok(ver3.json?.estado === "VERIFICADO", "sigue VERIFICADO (el comprador no entra al hash)", ver3.json);

  // --- limpieza (la base; en la cadena queda)
  const sb = supabaseAdmin();
  for (const [mid, s] of [
    [id, sello],
    [id2, sello2],
    [id3, sello3],
  ] as const) {
    const sha = s.json?.muestra?.foto_sha256;
    await sb.from("analisis_comprador").delete().eq("muestra_id", mid);
    await sb.from("muestras").delete().eq("id", mid);
    if (sha) await sb.storage.from(BUCKET_FOTOS).remove([`${mid}/${sha.slice(0, 16)}.png`]);
  }
  console.log(`\nTodo OK ✅ (se borraron ${id}, ${id2} y ${id3} de la base)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
