import { NextResponse } from "next/server";
import { fijarPicados } from "@/lib/demo";
import { manejar } from "@/lib/errores";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/demo/reset/:id — DEMO_MODE=true. Restaura granos_picados al valor sellado (40) → VERIFICADO. */
export const POST = manejar(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  return NextResponse.json(await fijarPicados((await ctx.params).id, "ORIGINAL"));
});
