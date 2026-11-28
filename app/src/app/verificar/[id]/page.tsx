"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { VerificarRespuesta } from "@/lib/tipos-api";
import { api, formatearFecha } from "@/lib/cliente/api";
import { TablaAnalisis } from "@/components/Analisis";
import { Cargando, Comprobante, EstadoGrande, Logo, MensajeError, Pantalla, Tarjeta } from "@/components/ui";

/** Página pública (sin login): es lo que abre el QR del precinto con cualquier celular. */
export default function Verificar() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<VerificarRespuesta | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<VerificarRespuesta>(`/api/verificar/${encodeURIComponent(id)}`)
      .then(setD)
      .catch((e) => setError(e.message));
  }, [id]);

  return (
    <Pantalla>
      <header className="-mx-4 mb-5 flex items-center gap-2 border-b border-borde px-4 py-3">
        <Logo tam={28} />
        <span className="text-lg font-bold">Testigo</span>
        <span className="ml-auto text-xs text-verde/60">Verificación pública</span>
      </header>

      <h1 className="mb-4 font-mono text-2xl font-bold">{decodeURIComponent(id).toUpperCase()}</h1>
      {error ? <MensajeError>{error}</MensajeError> : null}
      {!d && !error ? <Cargando texto="Verificando contra la blockchain…" /> : null}

      {d ? (
        <div className="space-y-4">
          <EstadoGrande estado={d.estado} />
          {d.estado !== "NO_ENCONTRADO" ? (
            <>
              {d.foto_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={d.foto_url} alt="Foto de la muestra sellada" className="max-h-80 w-full rounded-2xl object-cover" />
              ) : null}
              <Tarjeta>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-verde/70">Registrada por</dt>
                    <dd className="text-right font-semibold">{d.organizacion ?? "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-verde/70">Fecha y hora</dt>
                    <dd className="text-right font-semibold">{formatearFecha(d.capturada_en)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-verde/70">Lugar</dt>
                    <dd className="text-right font-semibold">
                      {d.gps ? (
                        <a
                          className="text-oro-oscuro underline"
                          target="_blank"
                          rel="noreferrer"
                          href={`https://www.google.com/maps?q=${d.gps.lat},${d.gps.lon}`}
                        >
                          Ver en el mapa ↗
                        </a>
                      ) : (
                        "Sin ubicación"
                      )}
                    </dd>
                  </div>
                </dl>
              </Tarjeta>
              {d.analisis_vendedor ? (
                <Tarjeta>
                  <h2 className="mb-1 font-bold">Análisis en origen</h2>
                  <TablaAnalisis analisis={d.analisis_vendedor} />
                </Tarjeta>
              ) : null}
              <Comprobante txUrl={d.tx_url} hash={d.hash_registro} titulo="Prueba en blockchain" />
              {d.contrato_url ? (
                <a href={d.contrato_url} target="_blank" rel="noreferrer" className="block text-center text-sm text-oro-oscuro underline">
                  Ver el contrato con las reglas ↗
                </a>
              ) : null}
            </>
          ) : null}
          <Link href={`/muestras/${encodeURIComponent(id)}`} className="block pt-2 text-center text-sm underline">
            ¿Sos parte de esta operación? Entrá a Testigo
          </Link>
        </div>
      ) : null}
    </Pantalla>
  );
}
