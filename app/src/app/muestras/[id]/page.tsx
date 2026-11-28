"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import type { DemoRespuesta, MuestraDetalleRespuesta } from "@/lib/tipos-api";
import { api, ErrorApi, formatearFecha } from "@/lib/cliente/api";
import { useSesion } from "@/lib/cliente/useSesion";
import { bpsATexto } from "@/lib/descuentos";
import { TablaAnalisis } from "@/components/Analisis";
import {
  BotonLink,
  Cargando,
  ChipEstado,
  Comprobante,
  Encabezado,
  EstadoGrande,
  MensajeError,
  Pantalla,
  Tarjeta,
} from "@/components/ui";

export default function DetalleMuestra() {
  const { id } = useParams<{ id: string }>();
  const { me } = useSesion();
  const [d, setD] = useState<MuestraDetalleRespuesta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noExiste, setNoExiste] = useState(false);
  const [precinto, setPrecinto] = useState<"si" | "no" | null>(null);

  const cargar = useCallback(() => {
    setError(null);
    api<MuestraDetalleRespuesta>(`/api/muestras/${encodeURIComponent(id)}`)
      .then(setD)
      .catch((e) => {
        if (e instanceof ErrorApi && e.status === 404) setNoExiste(true);
        else setError(e.message);
      });
  }, [id]);

  useEffect(() => {
    if (me) cargar();
  }, [me, cargar]);

  if (!me) return <Pantalla><Cargando /></Pantalla>;

  if (noExiste) {
    return (
      <Pantalla>
        <Encabezado me={me} volver="/inicio" />
        <EstadoGrande estado="NO_ENCONTRADO" />
        <p className="mt-4 text-center font-mono">{decodeURIComponent(id)}</p>
      </Pantalla>
    );
  }

  if (!d) {
    return (
      <Pantalla>
        <Encabezado me={me} volver="/inicio" />
        {error ? <MensajeError>{error}</MensajeError> : <Cargando texto="Verificando contra la blockchain…" />}
      </Pantalla>
    );
  }

  const m = d.muestra;
  const esComprador = me.organizacion.tipo === "MOLINO";

  return (
    <Pantalla>
      <Encabezado me={me} volver="/inicio" />
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="font-mono text-2xl font-bold">{m.id}</h1>
        <ChipEstado estado={m.estado} />
      </div>

      <EstadoGrande estado={d.verificacion} />

      <div className="mt-5 space-y-4">
        {d.foto_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={d.foto_url} alt="Foto de la muestra sellada" className="max-h-80 w-full rounded-2xl object-cover shadow-sm" />
        ) : null}

        <Tarjeta>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-verde/70">Registrada por</dt>
              <dd className="text-right font-semibold">{m.vendedor?.nombre ?? "—"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-verde/70">Fecha y hora</dt>
              <dd className="text-right font-semibold">{formatearFecha(m.capturada_en)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-verde/70">Lugar</dt>
              <dd className="text-right font-semibold">
                {m.gps ? (
                  <a
                    className="text-oro-oscuro underline"
                    target="_blank"
                    rel="noreferrer"
                    href={`https://www.google.com/maps?q=${m.gps.lat},${m.gps.lon}`}
                  >
                    Ver en el mapa ↗
                  </a>
                ) : (
                  "Sin ubicación"
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-verde/70">Peso de la carga</dt>
              <dd className="text-right font-semibold">{m.peso_carga_kg.toLocaleString("es-AR")} kg</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-verde/70">Comprador</dt>
              <dd className="text-right font-semibold">{m.comprador?.nombre ?? "Todavía no la recibió"}</dd>
            </div>
          </dl>
        </Tarjeta>

        <Tarjeta>
          <h2 className="mb-1 font-bold">Análisis del acopio (en origen)</h2>
          <TablaAnalisis analisis={m.analisis} />
        </Tarjeta>

        {esComprador && !d.analisis_comprador ? (
          <Tarjeta>
            <h2 className="mb-2 font-bold">¿El precinto está intacto?</h2>
            <div className="grid grid-cols-2 gap-2">
              {(["si", "no"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setPrecinto(v)}
                  className={`min-h-12 rounded-xl border-2 font-semibold ${
                    precinto === v ? (v === "si" ? "border-ok bg-ok-claro" : "border-mal bg-mal-claro") : "border-borde"
                  }`}
                >
                  {v === "si" ? "Sí, intacto" : "No, está roto"}
                </button>
              ))}
            </div>
            {precinto === "no" ? (
              <p className="mt-2 text-sm text-mal">
                Anotalo en el remito: la muestra pierde valor como contraprueba, pero el registro de origen sigue valiendo.
              </p>
            ) : null}
          </Tarjeta>
        ) : null}

        {d.analisis_comprador ? (
          <Tarjeta>
            <h2 className="mb-1 font-bold">
              Análisis del comprador
              {d.analisis_comprador.origen === "DECLARADO_POR_VENDEDOR" ? (
                <span className="ml-2 rounded-full bg-crema px-2 py-0.5 text-xs font-normal">declarado por el vendedor</span>
              ) : null}
            </h2>
            <TablaAnalisis analisis={d.analisis_comprador.analisis} />
            <div className="mt-2 flex justify-between border-t border-borde pt-2">
              <span>Descuento aplicado</span>
              <b>{bpsATexto(d.analisis_comprador.descuento_aplicado)}</b>
            </div>
          </Tarjeta>
        ) : null}

        {d.comparacion ? (
          <BotonLink href={`/muestras/${m.id}/comparacion`}>
            {d.comparacion.conflicto ? "⚠️ Ver comparación" : "Ver comparación"}
          </BotonLink>
        ) : d.puede_cargar_analisis && d.origen_si_carga === "PROPIO" ? (
          <BotonLink href={`/muestras/${m.id}/analisis`}>Cargar mi análisis</BotonLink>
        ) : d.origen_si_carga === "DECLARADO_POR_VENDEDOR" ? (
          <div className="space-y-2">
            <div className="rounded-2xl border-2 border-dashed border-oro bg-crema p-4 text-center">
              <div className="text-2xl">⏳</div>
              <div className="font-semibold">Esperando al comprador</div>
              <p className="mt-1 text-sm text-verde/70">
                Cuando llegue el camión, el comprador escanea el QR del precinto y carga su análisis. Acá vas a ver la
                comparación.
              </p>
            </div>
            {d.puede_cargar_analisis ? (
              <a href={`/muestras/${m.id}/analisis`} className="block text-center text-sm text-verde/70 underline">
                ¿El comprador no usa Testigo? Cargá el análisis de su liquidación
              </a>
            ) : null}
          </div>
        ) : null}

        <Comprobante txUrl={m.tx_url} hash={m.hash_registro} />
        <PanelDemo id={m.id} onCambio={cargar} />
      </div>
    </Pantalla>
  );
}

/** Para el momento 7 de la demo: alterar un dato en la base y ver ❌. Solo funciona con DEMO_MODE=true. */
function PanelDemo({ id, onCambio }: { id: string; onCambio: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function correr(accion: "alterar" | "reset") {
    setOcupado(true);
    setMsg(null);
    try {
      const r = await api<DemoRespuesta>(`/api/demo/${accion}/${encodeURIComponent(id)}`, { method: "POST" });
      setMsg(`Granos picados en la base: ${(r.granos_picados / 100).toFixed(2).replace(".", ",")} % → ${r.verificacion}`);
      onCambio();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <details className="no-imprimir rounded-xl border border-dashed border-borde px-4 py-3 text-sm text-verde/70">
      <summary className="cursor-pointer">Modo demo</summary>
      <p className="mt-2">Simula que alguien cambia un dato en el servidor (picados 0,40 → 0,20).</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button disabled={ocupado} onClick={() => correr("alterar")} className="min-h-11 rounded-xl bg-mal text-white disabled:opacity-50">
          Alterar dato
        </button>
        <button disabled={ocupado} onClick={() => correr("reset")} className="min-h-11 rounded-xl border-2 border-verde disabled:opacity-50">
          Restaurar
        </button>
      </div>
      {msg ? <p className="mt-2">{msg}</p> : null}
    </details>
  );
}
