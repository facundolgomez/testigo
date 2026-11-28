"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { MeRespuesta } from "@/lib/tipos-api";
import { api, ErrorApi, supabase } from "./api";

/** Exige sesión: si no hay, manda a /login y vuelve después. Devuelve el usuario y su organización. */
export function useSesion() {
  const router = useRouter();
  const ruta = usePathname();
  const [me, setMe] = useState<MeRespuesta | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data } = await supabase().auth.getSession();
      if (!data.session) {
        router.replace(`/login?volver=${encodeURIComponent(ruta)}`);
        return;
      }
      try {
        const r = await api<MeRespuesta>("/api/me");
        if (vivo) setMe(r);
      } catch (e) {
        if (e instanceof ErrorApi && e.status === 401) {
          await supabase().auth.signOut({ scope: "local" });
          router.replace(`/login?volver=${encodeURIComponent(ruta)}`);
          return;
        }
        if (vivo) setError((e as Error).message);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [router, ruta]);

  return { me, error };
}

export async function cerrarSesion() {
  await supabase().auth.signOut({ scope: "local" });
  window.location.href = "/login";
}
