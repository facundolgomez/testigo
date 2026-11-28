"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { MuestrasRespuesta } from "@/lib/tipos-api";
import { api, formatearFecha } from "@/lib/cliente/api";
import { useSesion } from "@/lib/cliente/useSesion";
import { BotonLink, Cargando, ChipEstado, Encabezado, MensajeError, Pantalla } from "@/components/ui";

export default function Inicio() {
  const { me, error: errorSesion } = useSesion();
  const [datos, setDatos] = useState<MuestrasRespuesta | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!me) return;
    api<MuestrasRespuesta>("/api/muestras")
      .then(setDatos)
      .catch((e) => setError(e.message));
  }, [me]);

  if (!me) return <Pantalla>{errorSesion ? <MensajeError>{errorSesion}</MensajeError> : <Cargando />}</Pantalla>;

  const esAcopio = me.organizacion.tipo === "ACOPIO";

  return (
    <Pantalla>
      <Encabezado me={me} />
      <div className="space-y-3">
        {esAcopio ? (
          <BotonLink href="/muestras/nueva">＋ Registrar muestra</BotonLink>
        ) : (
          <BotonLink href="/escanear">📷 Escanear QR</BotonLink>
        )}
        {esAcopio ? (
          <>
            <BotonLink href="/precintos" variante="secundario">
              🖨️ Imprimir precintos QR
            </BotonLink>
            <BotonLink href="/escanear" variante="secundario">
              📷 Buscar una muestra por QR
            </BotonLink>
          </>
        ) : null}
      </div>

      <h2 className="mt-8 mb-3 text-lg font-bold">Mis muestras</h2>
      <MensajeError>{error}</MensajeError>
      {!datos && !error ? <Cargando /> : null}
      {datos && datos.muestras.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-borde p-6 text-center text-verde/60">
          {esAcopio ? "Todavía no registraste muestras." : "Todavía no recibiste muestras."}
        </p>
      ) : null}
      <ul className="space-y-2">
        {datos?.muestras.map((m) => {
          const otra = esAcopio
            ? m.comprador
              ? `Para ${m.comprador.nombre}`
              : "Esperando al comprador"
            : `De ${m.vendedor?.nombre ?? "—"}`;
          return (
            <li key={m.id}>
              <Link
                href={`/muestras/${m.id}`}
                className="flex items-center gap-3 rounded-2xl border border-borde bg-white p-4 shadow-sm active:bg-crema"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-mono font-bold">{m.id}</div>
                  <div className="truncate text-sm text-verde/70">
                    {otra} · {formatearFecha(m.capturada_en)}
                  </div>
                </div>
                <ChipEstado estado={m.estado} />
              </Link>
            </li>
          );
        })}
      </ul>
    </Pantalla>
  );
}
