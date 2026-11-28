import { NextResponse } from "next/server";
import { createPublicClient, formatEther, http } from "viem";
import { infoChain } from "@/lib/chain";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/salud — diagnóstico (público, no expone secretos): ¿la app ve la cadena, el contrato y Supabase?
 * Sirve para chequear las variables de entorno en Vercel (A15).
 */
export async function GET() {
  const out: Record<string, unknown> = { demo_mode: process.env.DEMO_MODE === "true" };

  try {
    const info = infoChain();
    const cliente = createPublicClient({ transport: http(process.env.RPC_URL, { timeout: 10_000 }) });
    const [bloque, saldo, codigo] = await Promise.all([
      cliente.getBlockNumber(),
      cliente.getBalance({ address: info.operador }),
      cliente.getCode({ address: info.contrato }),
    ]);
    out.chain = {
      ok: !!codigo && codigo !== "0x",
      chain_id: info.chainId,
      contrato: info.contrato,
      contrato_desplegado: !!codigo && codigo !== "0x",
      operador: info.operador,
      saldo_operador: formatEther(saldo),
      bloque: Number(bloque),
    };
  } catch (e) {
    out.chain = { ok: false, error: e instanceof Error ? e.message : String(e) };
  }

  try {
    const { error } = await supabaseAdmin().from("organizaciones").select("id", { count: "exact", head: true });
    out.supabase = error ? { ok: false, error: error.message } : { ok: true };
  } catch (e) {
    out.supabase = { ok: false, error: e instanceof Error ? e.message : String(e) };
  }

  return NextResponse.json(out);
}
