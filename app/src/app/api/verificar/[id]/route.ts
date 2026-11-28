import { NextResponse } from "next/server";
import { contratoUrl, txUrl } from "@/lib/chain";
import { ApiError, manejar } from "@/lib/errores";
import { normalizarId } from "@/lib/entrada";
import { buscarMuestra, buscarOrganizaciones, urlFoto } from "@/lib/supabase";
import type { VerificarRespuesta } from "@/lib/tipos-api";
import { gps, valores, verificarFila } from "@/lib/vistas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/verificar/:id — PÚBLICO (es lo que abre el QR).
 * Lee la fila, recalcula el hash y lo compara con la cadena: VERIFICADO, ALTERADO o NO_ENCONTRADO.
 * Siempre responde 200 con `estado` (salvo errores de conexión).
 */
export const GET = manejar(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  let id: string;
  try {
    id = normalizarId((await ctx.params).id);
  } catch {
    id = String((await ctx.params).id);
  }

  const m = /^[A-Z0-9][A-Z0-9-]{2,39}$/.test(id) ? await buscarMuestra(id) : null;
  if (!m) {
    const body: VerificarRespuesta = {
      estado: "NO_ENCONTRADO",
      id,
      organizacion: null,
      capturada_en: null,
      gps: null,
      foto_url: null,
      tx_url: null,
      analisis_vendedor: null,
    };
    return NextResponse.json(body);
  }

  let estado: Awaited<ReturnType<typeof verificarFila>>;
  try {
    estado = await verificarFila(m);
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(503, "SIN_CONEXION_BLOCKCHAIN", "No se pudo consultar la blockchain. Probá de nuevo.");
  }

  const [orgs, fotoUrl] = await Promise.all([buscarOrganizaciones([m.vendedor_org_id]), urlFoto(m.foto_path)]);
  const body: VerificarRespuesta = {
    estado,
    id: m.id,
    organizacion: orgs.get(m.vendedor_org_id)?.nombre ?? null,
    capturada_en: m.capturada_en,
    gps: gps(m),
    foto_url: fotoUrl,
    tx_url: m.tx_registro ? txUrl(m.tx_registro) : null,
    analisis_vendedor: valores(m),
    hash_registro: m.hash_registro,
    contrato_url: contratoUrl(),
  };
  return NextResponse.json(body);
});
