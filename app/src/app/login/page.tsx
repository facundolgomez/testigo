"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/cliente/api";
import { Boton, CampoTexto, Logo, MensajeError, Pantalla } from "@/components/ui";

function FormLogin() {
  const router = useRouter();
  const volver = useSearchParams().get("volver") || "/";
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
    router.replace(volver.startsWith("/") ? volver : "/");
  }

  return (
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
      <Boton type="submit" disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </Boton>
    </form>
  );
}

export default function Login() {
  return (
    <Pantalla>
      <div className="flex min-h-dvh flex-col justify-center gap-8 py-10">
        <div className="flex flex-col items-center gap-3 text-center">
          <Logo tam={96} />
          <h1 className="text-4xl font-bold tracking-tight">Testigo</h1>
          <p className="max-w-xs text-verde/70">La prueba de calidad de tu grano que nadie puede cambiar.</p>
        </div>
        <Suspense>
          <FormLogin />
        </Suspense>
      </div>
    </Pantalla>
  );
}
