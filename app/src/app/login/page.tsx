"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/cliente/api";
import { Boton, CampoTexto, Logo, MensajeError, Pantalla } from "@/components/ui";

type Rol = "ACOPIO" | "MOLINO";

function useDestino() {
  const v = useSearchParams().get("volver") || "/inicio";
  return v.startsWith("/") && v !== "/" ? v : "/inicio";
}

/** Entrada rápida de la demo: solo aparece si el servidor tiene DEMO_MODE=true. */
function EntradaRapida({ onError }: { onError: (m: string | null) => void }) {
  const router = useRouter();
  const destino = useDestino();
  const [disponible, setDisponible] = useState(false);
  const [entrando, setEntrando] = useState<Rol | null>(null);

  useEffect(() => {
    fetch("/api/demo/entrar", { cache: "no-store" })
      .then((r) => setDisponible(r.ok))
      .catch(() => setDisponible(false));
  }, []);

  async function entrar(rol: Rol) {
    setEntrando(rol);
    onError(null);
    try {
      const r = await fetch("/api/demo/entrar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rol }),
      });
      const cuerpo = await r.json();
      if (!r.ok) throw new Error(cuerpo?.error?.mensaje ?? "No se pudo entrar");
      const { error } = await supabase().auth.setSession({
        access_token: cuerpo.access_token,
        refresh_token: cuerpo.refresh_token,
      });
      if (error) throw error;
      router.replace(destino);
    } catch (e) {
      onError((e as Error).message);
      setEntrando(null);
    }
  }

  if (!disponible) return null;

  return (
    <div className="space-y-3">
      <p className="text-center text-sm font-semibold text-verde/70">Entrá directo a la demo</p>
      <button
        onClick={() => entrar("ACOPIO")}
        disabled={entrando !== null}
        className="flex min-h-20 w-full items-center gap-4 rounded-2xl border-2 border-oro bg-white px-5 text-left shadow-sm transition hover:bg-crema disabled:opacity-50"
      >
        <span className="text-4xl">🌾</span>
        <span>
          <span className="block text-lg font-bold">{entrando === "ACOPIO" ? "Entrando…" : "Soy el acopio"}</span>
          <span className="block text-sm text-verde/70">Acopio La Esperanza · sella las muestras</span>
        </span>
      </button>
      <button
        onClick={() => entrar("MOLINO")}
        disabled={entrando !== null}
        className="flex min-h-20 w-full items-center gap-4 rounded-2xl border-2 border-verde bg-white px-5 text-left shadow-sm transition hover:bg-crema disabled:opacity-50"
      >
        <span className="text-4xl">🏭</span>
        <span>
          <span className="block text-lg font-bold">{entrando === "MOLINO" ? "Entrando…" : "Soy el molino"}</span>
          <span className="block text-sm text-verde/70">Molino del Sur · verifica y analiza</span>
        </span>
      </button>
      <div className="flex items-center gap-3 pt-2 text-xs text-verde/50">
        <div className="h-px flex-1 bg-borde" />o con tu cuenta
        <div className="h-px flex-1 bg-borde" />
      </div>
    </div>
  );
}

function FormLogin() {
  const router = useRouter();
  const destino = useDestino();
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password: clave });
    if (error) {
      setError(error.message.includes("Invalid") ? "Mail o contraseña incorrectos." : error.message);
      setEnviando(false);
      return;
    }
    router.replace(destino);
  }

  return (
    <div className="space-y-4">
      <EntradaRapida onError={setError} />
      <form onSubmit={entrar} className="space-y-4">
        <CampoTexto etiqueta="Mail" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <CampoTexto
          etiqueta="Contraseña"
          type="password"
          autoComplete="current-password"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          required
        />
        <MensajeError>{error}</MensajeError>
        <Boton type="submit" variante="secundario" disabled={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </Boton>
      </form>
    </div>
  );
}

export default function Login() {
  return (
    <Pantalla>
      <div className="flex min-h-dvh flex-col justify-center gap-8 py-10">
        <Link href="/" className="flex flex-col items-center gap-3 text-center">
          <Logo tam={80} />
          <h1 className="text-4xl font-bold tracking-tight">Testigo</h1>
          <p className="max-w-xs text-verde/70">La prueba de calidad de tu grano que nadie puede cambiar.</p>
        </Link>
        <Suspense>
          <FormLogin />
        </Suspense>
      </div>
    </Pantalla>
  );
}
