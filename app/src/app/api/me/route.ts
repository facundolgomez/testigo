import { NextResponse } from "next/server";
import { manejar } from "@/lib/errores";
import { usuarioDesdeRequest } from "@/lib/supabase";
import type { MeRespuesta } from "@/lib/tipos-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/me — perfil + organización del usuario logueado. */
export const GET = manejar(async (req: Request) => {
  const u = await usuarioDesdeRequest(req);
  const body: MeRespuesta = {
    usuario: { id: u.userId, email: u.email, nombre: u.perfil.nombre },
    organizacion: u.organizacion,
  };
  return NextResponse.json(body);
});
