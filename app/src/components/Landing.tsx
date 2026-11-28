"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { idDesdeQr, supabase } from "@/lib/cliente/api";

/** CTA que cambia si ya hay sesión en este dispositivo. */
export function BotonesCta() {
  const [logueado, setLogueado] = useState(false);
  useEffect(() => {
    supabase()
      .auth.getSession()
      .then(({ data }) => setLogueado(!!data.session));
  }, []);
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      {logueado ? (
        <Link
          href="/inicio"
          className="flex min-h-14 items-center justify-center rounded-2xl bg-oro px-7 text-lg font-semibold text-verde transition hover:bg-oro-oscuro hover:text-white"
        >
          Ir a mis muestras →
        </Link>
      ) : (
        <Link
          href="/login"
          className="flex min-h-14 items-center justify-center rounded-2xl bg-oro px-7 text-lg font-semibold text-verde transition hover:bg-oro-oscuro hover:text-white"
        >
          Probar la demo →
        </Link>
      )}
      <a
        href="#como-funciona"
        className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-verde px-7 text-lg font-semibold transition hover:bg-crema"
      >
        Cómo funciona
      </a>
    </div>
  );
}

/** "Verificá una muestra": cualquiera puede chequear un precinto sin cuenta. */
export function VerificarMuestra() {
  const router = useRouter();
  const [valor, setValor] = useState("");
  const [error, setError] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const id = idDesdeQr(valor);
        if (!id) return setError(true);
        router.push(`/verificar/${id}`);
      }}
      className="flex flex-col gap-3 sm:flex-row"
    >
      <input
        value={valor}
        onChange={(e) => {
          setValor(e.target.value.toUpperCase());
          setError(false);
        }}
        placeholder="MUESTRA-0230"
        autoCapitalize="characters"
        className={`min-h-14 flex-1 rounded-2xl border-2 bg-white px-4 font-mono text-lg outline-none focus:border-oro ${error ? "border-mal" : "border-borde"}`}
      />
      <button className="min-h-14 rounded-2xl bg-verde px-7 text-lg font-semibold text-white transition hover:opacity-90">
        Verificar
      </button>
    </form>
  );
}
