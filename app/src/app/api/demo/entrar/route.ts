import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { exigirDemo } from "@/lib/demo";
import { ApiError, manejar } from "@/lib/errores";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Usuarios de demo (los crea scripts/crear-usuarios-demo.mjs). */
const USUARIOS = { ACOPIO: "acopio@demo.test", MOLINO: "molino@demo.test" } as const;

/** GET /api/demo/entrar — 200 si la entrada rápida está disponible (DEMO_MODE=true), 404 si no. */
export const GET = manejar(async () => {
  exigirDemo();
  return NextResponse.json({ disponible: true });
});

/**
 * POST /api/demo/entrar { rol: "ACOPIO" | "MOLINO" } — DEMO_MODE=true.
 * Entrada rápida sin contraseña: el servidor genera la sesión con la service role
 * (magic link de admin) y devuelve los tokens. Ninguna contraseña viaja al navegador.
 */
export const POST = manejar(async (req: Request) => {
  exigirDemo();
  const body = (await req.json().catch(() => ({}))) as { rol?: string };
  const email = USUARIOS[body.rol as keyof typeof USUARIOS];
  if (!email) throw new ApiError(400, "ROL_INVALIDO", 'rol tiene que ser "ACOPIO" o "MOLINO"');

  const { data, error } = await supabaseAdmin().auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw new ApiError(502, "ERROR_AUTH", `No se pudo generar la sesión: ${error.message}`);

  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const r = await anon.auth.verifyOtp({ token_hash: data.properties.hashed_token, type: "magiclink" });
  if (r.error || !r.data.session) throw new ApiError(502, "ERROR_AUTH", `No se pudo iniciar la sesión: ${r.error?.message}`);

  return NextResponse.json({
    access_token: r.data.session.access_token,
    refresh_token: r.data.session.refresh_token,
  });
});
