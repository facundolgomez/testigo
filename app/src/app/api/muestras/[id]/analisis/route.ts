import { NextResponse } from "next/server";
import * as chain from "@/lib/chain";
import { ApiError, manejar } from "@/lib/errores";
import { normalizarId, parsearAnalisis, parsearDescuento } from "@/lib/entrada";
import { hashAnalisisComprador, type FilaAnalisisComprador } from "@/lib/hash";
import { origenPara } from "@/lib/permisos";
import {
  buscarAnalisis,
  buscarMuestra,
  buscarOrganizaciones,
  supabaseAdmin,
  usuarioDesdeRequest,
  type AnalisisRow,
} from "@/lib/supabase";
import type { AnalisisRespuesta, EstadoMuestra } from "@/lib/tipos-api";
import { analisisApi, comparacionApi, valores } from "@/lib/vistas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/muestras/:id/analisis — JSON { analisis: {...}, descuento_aplicado }.
 * MOLINO comprador → origen PROPIO. Vendedor → origen DECLARADO_POR_VENDEDOR.
 * Inserta, hashea, llama a registrarAnalisisComprador, lee getComparacion, la guarda y actualiza el estado.
 */
export const POST = manejar(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await usuarioDesdeRequest(req);
  const id = normalizarId((await ctx.params).id);

  let datos: Record<string, unknown>;
  try {
    datos = await req.json();
  } catch {
    throw new ApiError(400, "DATOS_INVALIDOS", "Se espera un JSON con analisis y descuento_aplicado");
  }
  const analisis = parsearAnalisis(datos.analisis);
  const descuento = parsearDescuento(datos.descuento_aplicado);

  const m = await buscarMuestra(id);
  if (!m) throw new ApiError(404, "NO_ENCONTRADA", `No existe la muestra ${id}`);
  const origen = origenPara(u, m);
  if (!origen) throw new ApiError(403, "SIN_PERMISO", "Tu organización no puede cargar el análisis de esta muestra");
  if (!m.tx_registro) throw new ApiError(409, "MUESTRA_NO_SELLADA", "La muestra todavía no está sellada en la blockchain");

  const sb = supabaseAdmin();
  const previo = await buscarAnalisis(id);
  if (previo?.tx) throw new ApiError(409, "ANALISIS_DUPLICADO", "La muestra ya tiene un análisis del comprador");
  if (previo) await sb.from("analisis_comprador").delete().eq("muestra_id", id); // intento anterior que no llegó a la cadena

  const fila: FilaAnalisisComprador = {
    muestra_id: id,
    origen,
    cargado_por_org: u.organizacion.id,
    cargado_en: new Date().toISOString(),
    ...analisis,
    descuento_aplicado: descuento,
  };
  const hash = hashAnalisisComprador(fila);
  const { error: errInsert } = await sb.from("analisis_comprador").insert({ ...fila, hash });
  if (errInsert) {
    if (errInsert.code === "23505") throw new ApiError(409, "ANALISIS_DUPLICADO", "La muestra ya tiene un análisis");
    throw errInsert;
  }
  await sb.from("muestras").update({ estado: "ANALIZADA" }).eq("id", id);

  let txHash: `0x${string}`;
  try {
    ({ txHash } = await chain.registrarAnalisisComprador(id, hash, analisis, descuento, origen));
  } catch (e) {
    const salio = e instanceof ApiError && e.extra?.tx_hash;
    if (salio) {
      await sb.from("analisis_comprador").update({ tx: String(e.extra!.tx_hash) }).eq("muestra_id", id);
    } else {
      await sb.from("analisis_comprador").delete().eq("muestra_id", id);
      await sb.from("muestras").update({ estado: "SELLADA" }).eq("id", id);
    }
    throw e;
  }

  const comparacion = await chain.getComparacion(id);
  const estado: EstadoMuestra = comparacion.conflicto ? "EN_CONFLICTO" : "SIN_CONFLICTO";
  const { data: final, error: errUpd } = await sb
    .from("analisis_comprador")
    .update({ tx: txHash, comparacion })
    .eq("muestra_id", id)
    .select("*")
    .single();
  if (errUpd) throw errUpd;
  await sb.from("muestras").update({ estado }).eq("id", id);

  const orgs = await buscarOrganizaciones([u.organizacion.id]);
  const body: AnalisisRespuesta = {
    analisis_comprador: analisisApi(final as AnalisisRow, orgs),
    comparacion: comparacionApi(comparacion, valores(m), analisis),
    estado,
    tx_hash: txHash,
    tx_url: chain.txUrl(txHash),
  };
  return NextResponse.json(body, { status: 201 });
});
