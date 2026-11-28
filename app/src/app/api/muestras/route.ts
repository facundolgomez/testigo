import { NextResponse } from "next/server";
import * as chain from "@/lib/chain";
import { ApiError, manejar } from "@/lib/errores";
import { esUuid, normalizarId, parsearAnalisis, parsearFecha, parsearGps, parsearPeso } from "@/lib/entrada";
import { hashMuestra, sha256Hex, type FilaMuestra } from "@/lib/hash";
import {
  BUCKET_FOTOS,
  buscarMuestra,
  buscarOrganizaciones,
  exigirTipo,
  supabaseAdmin,
  usuarioDesdeRequest,
  type MuestraRow,
} from "@/lib/supabase";
import type { MuestrasRespuesta, SellarRespuesta } from "@/lib/tipos-api";
import { muestraApi, urlVerificar } from "@/lib/vistas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_FOTO_BYTES = 4 * 1024 * 1024; // Vercel corta los bodies en ~4,5 MB

/**
 * GET /api/muestras — muestras donde mi organización es vendedora o compradora.
 * Comprador = el asignado al sellar, o el molino que la escaneó y cargó su análisis (PROPIO).
 */
export const GET = manejar(async (req: Request) => {
  const u = await usuarioDesdeRequest(req);
  const orgId = u.organizacion.id;
  const sb = supabaseAdmin();

  // Muestras que mi molino reclamó al escanear y cargar su análisis
  const reclamadas = await sb.from("analisis_comprador").select("muestra_id").eq("cargado_por_org", orgId).eq("origen", "PROPIO");
  if (reclamadas.error) throw reclamadas.error;
  const idsReclamadas = (reclamadas.data ?? []).map((r) => r.muestra_id as string);

  let filtro = `vendedor_org_id.eq.${orgId},comprador_org_id.eq.${orgId}`;
  if (idsReclamadas.length) filtro += `,id.in.(${idsReclamadas.map((id) => `"${id}"`).join(",")})`;
  const { data, error } = await sb.from("muestras").select("*").or(filtro).order("creado_en", { ascending: false });
  if (error) throw error;
  const filas = data as MuestraRow[];

  // Comprador "por análisis" de las muestras selladas sin comprador
  const sinComprador = filas.filter((m) => !m.comprador_org_id).map((m) => m.id);
  const compradorPorAnalisis = new Map<string, string>();
  if (sinComprador.length) {
    const r = await sb
      .from("analisis_comprador")
      .select("muestra_id, cargado_por_org")
      .in("muestra_id", sinComprador)
      .eq("origen", "PROPIO");
    if (r.error) throw r.error;
    for (const a of r.data ?? []) compradorPorAnalisis.set(a.muestra_id as string, a.cargado_por_org as string);
  }

  const orgs = await buscarOrganizaciones(
    filas.flatMap((m) => [m.vendedor_org_id, m.comprador_org_id, compradorPorAnalisis.get(m.id) ?? null]),
  );
  const body: MuestrasRespuesta = { muestras: filas.map((m) => muestraApi(m, orgs, compradorPorAnalisis.get(m.id))) };
  return NextResponse.json(body);
});

/**
 * POST /api/muestras — solo ACOPIO. multipart/form-data con:
 *   foto:  la imagen
 *   datos: JSON (ver DatosNuevaMuestra en lib/tipos-api.ts)
 * Sube la foto, calcula su sha256, inserta, arma el hash, llama a registrarMuestra y guarda la tx.
 */
export const POST = manejar(async (req: Request) => {
  const u = await usuarioDesdeRequest(req);
  exigirTipo(u, "ACOPIO");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError(400, "FORMATO_INVALIDO", "Se espera multipart/form-data con los campos foto y datos");
  }
  const foto = form.get("foto");
  if (!(foto instanceof Blob) || foto.size === 0) throw new ApiError(400, "FOTO_FALTANTE", "Falta la foto");
  if (foto.size > MAX_FOTO_BYTES) {
    throw new ApiError(413, "FOTO_MUY_GRANDE", "La foto supera los 4 MB: achicala antes de subirla");
  }
  let datos: Record<string, unknown>;
  try {
    datos = JSON.parse(String(form.get("datos") ?? ""));
  } catch {
    throw new ApiError(400, "DATOS_INVALIDOS", 'El campo "datos" tiene que ser un JSON');
  }

  const id = normalizarId(datos.id);
  const compradorId = datos.comprador_org_id ?? null;
  if (compradorId !== null && !esUuid(compradorId)) {
    throw new ApiError(400, "COMPRADOR_INVALIDO", "comprador_org_id tiene que ser un UUID o null");
  }
  const analisis = parsearAnalisis(datos.analisis);
  const fila: FilaMuestra = {
    id,
    producto: "TRIGO",
    vendedor_org_id: u.organizacion.id,
    comprador_org_id: compradorId,
    foto_sha256: "",
    capturada_en: parsearFecha(datos.capturada_en),
    ...parsearGps(datos.gps),
    peso_carga_kg: parsearPeso(datos.peso_carga_kg),
    ...analisis,
  };

  const sb = supabaseAdmin();
  if (compradorId) {
    const orgs = await buscarOrganizaciones([compradorId]);
    if (orgs.get(compradorId)?.tipo !== "MOLINO") {
      throw new ApiError(400, "COMPRADOR_INVALIDO", "El comprador no existe o no es un molino");
    }
  }
  if (await buscarMuestra(id)) {
    throw new ApiError(409, "MUESTRA_DUPLICADA", `La muestra ${id} ya está registrada`);
  }

  // 1. Foto → Storage
  const bytes = new Uint8Array(await foto.arrayBuffer());
  fila.foto_sha256 = sha256Hex(bytes);
  const ext = (foto.type.split("/")[1] || "jpg").replace(/[^a-z0-9]/gi, "").slice(0, 5) || "jpg";
  const fotoPath = `${id}/${fila.foto_sha256.slice(0, 16)}.${ext}`;
  const subida = await sb.storage
    .from(BUCKET_FOTOS)
    .upload(fotoPath, bytes, { contentType: foto.type || "image/jpeg", upsert: true });
  if (subida.error) throw new ApiError(502, "ERROR_STORAGE", `No se pudo subir la foto: ${subida.error.message}`);

  // 2. Fila + hash
  const hashRegistro = hashMuestra(fila);
  const { data: insertada, error: errInsert } = await sb
    .from("muestras")
    .insert({ ...fila, foto_path: fotoPath, hash_registro: hashRegistro, estado: "SELLADA", registrada_por: u.userId })
    .select("*")
    .single();
  if (errInsert) {
    if (errInsert.code === "23505") throw new ApiError(409, "MUESTRA_DUPLICADA", `La muestra ${id} ya está registrada`);
    throw errInsert;
  }

  // 3. Cadena
  let txHash: `0x${string}`;
  try {
    ({ txHash } = await chain.registrarMuestra(id, hashRegistro, fila.vendedor_org_id, compradorId, analisis));
  } catch (e) {
    // Si la tx nunca salió, se deshace todo para poder reintentar. Si salió (timeout), se deja la fila.
    const salio = e instanceof ApiError && e.extra?.tx_hash;
    if (salio) {
      await sb.from("muestras").update({ tx_registro: String(e.extra!.tx_hash) }).eq("id", id);
    } else {
      await sb.from("muestras").delete().eq("id", id);
      await sb.storage.from(BUCKET_FOTOS).remove([fotoPath]);
    }
    throw e;
  }

  const { data: final, error: errUpd } = await sb
    .from("muestras")
    .update({ tx_registro: txHash })
    .eq("id", id)
    .select("*")
    .single();
  if (errUpd) throw errUpd;

  const orgs = await buscarOrganizaciones([fila.vendedor_org_id, compradorId]);
  const body: SellarRespuesta = {
    muestra: muestraApi((final ?? insertada) as MuestraRow, orgs),
    tx_hash: txHash,
    tx_url: chain.txUrl(txHash),
    verificar_url: urlVerificar(id),
  };
  return NextResponse.json(body, { status: 201 });
});
