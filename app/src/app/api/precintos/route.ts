import { NextResponse } from "next/server";
import { ApiError, manejar } from "@/lib/errores";
import { exigirTipo, supabaseAdmin, usuarioDesdeRequest } from "@/lib/supabase";
import type { PrecintoApi, PrecintosRespuesta } from "@/lib/tipos-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/precintos — precintos reservados por mi organización que todavía no se sellaron. */
export const GET = manejar(async (req: Request) => {
  const u = await usuarioDesdeRequest(req);
  exigirTipo(u, "ACOPIO");
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from("precintos")
    .select("id, creado_en")
    .eq("organizacion_id", u.organizacion.id)
    .order("id");
  if (error) throw error;
  const ids = (data ?? []).map((p) => p.id);
  let usados = new Set<string>();
  if (ids.length) {
    const r = await sb.from("muestras").select("id").in("id", ids);
    if (r.error) throw r.error;
    usados = new Set((r.data ?? []).map((m) => m.id));
  }
  const pendientes: PrecintoApi[] = (data ?? []).filter((p) => !usados.has(p.id));
  const cuerpo: PrecintosRespuesta = { precintos: pendientes };
  return NextResponse.json(cuerpo);
});

/** POST /api/precintos { cantidad } — reserva N números nuevos y consecutivos (MUESTRA-0231, 0232, …). */
export const POST = manejar(async (req: Request) => {
  const u = await usuarioDesdeRequest(req);
  exigirTipo(u, "ACOPIO");
  const body = (await req.json().catch(() => ({}))) as { cantidad?: unknown };
  const cantidad = Number(body.cantidad);
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 40) {
    throw new ApiError(400, "CANTIDAD_INVALIDA", "La cantidad tiene que ser entre 1 y 40");
  }
  const { data, error } = await supabaseAdmin().rpc("reservar_precintos", {
    p_org: u.organizacion.id,
    p_cantidad: cantidad,
  });
  if (error) throw error;
  const ids = ((data ?? []) as string[]).slice().sort();
  const cuerpo: PrecintosRespuesta = { precintos: ids.map((id) => ({ id, creado_en: new Date().toISOString() })) };
  return NextResponse.json(cuerpo, { status: 201 });
});
