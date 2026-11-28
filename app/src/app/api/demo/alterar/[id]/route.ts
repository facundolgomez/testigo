import { NextResponse } from "next/server";
import { fijarPicados } from "@/lib/demo";
import { manejar } from "@/lib/errores";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/demo/alterar/:id — DEMO_MODE=true. granos_picados = 20 en la base → la verificación da ALTERADO. */
export const POST = manejar(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  return NextResponse.json(await fijarPicados((await ctx.params).id, 20));
});
