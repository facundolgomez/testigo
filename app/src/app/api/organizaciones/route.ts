import { NextResponse } from "next/server";
import { ApiError, manejar } from "@/lib/errores";
import { supabaseAdmin, usuarioDesdeRequest, type Organizacion } from "@/lib/supabase";
import type { OrganizacionesRespuesta } from "@/lib/tipos-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/organizaciones?tipo=MOLINO — para elegir el comprador. */
export const GET = manejar(async (req: Request) => {
  await usuarioDesdeRequest(req);
  const tipo = new URL(req.url).searchParams.get("tipo")?.toUpperCase();
  if (tipo && tipo !== "ACOPIO" && tipo !== "MOLINO") {
    throw new ApiError(400, "TIPO_INVALIDO", "tipo tiene que ser ACOPIO o MOLINO");
  }
  let q = supabaseAdmin().from("organizaciones").select("id, nombre, tipo").order("nombre");
  if (tipo) q = q.eq("tipo", tipo);
  const { data, error } = await q;
  if (error) throw error;
  const body: OrganizacionesRespuesta = { organizaciones: data as Organizacion[] };
  return NextResponse.json(body);
});
