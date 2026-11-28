"use client";
import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import type { PrecintosRespuesta } from "@/lib/tipos-api";
import { api } from "@/lib/cliente/api";
import { useSesion } from "@/lib/cliente/useSesion";
import { Boton, Cargando, Encabezado, Logo, MensajeError, Pantalla, Tarjeta } from "@/components/ui";

interface Hoja {
  titulo: string;
  items: { id: string; qr: string }[];
}

const OPCIONES = [1, 3, 6, 12];

async function armarQrs(ids: string[]) {
  const origen = window.location.origin;
  return Promise.all(
    ids.map(async (id) => ({
      id,
      qr: await QRCode.toDataURL(`${origen}/verificar/${id}`, {
        errorCorrectionLevel: "M",
        margin: 1,
        width: 360,
        color: { dark: "#1e2a1c", light: "#ffffff" },
      }),
    })),
  );
}

/**
 * Precintos con numeración automática: el acopio elige cuántos y el sistema asigna los números
 * (MUESTRA-0231, 0232, …). Cada QR lleva solo el link /verificar/<ID>.
 */
export default function Precintos() {
  const { me } = useSesion();
  const [pendientes, setPendientes] = useState<string[] | null>(null);
  const [cantidad, setCantidad] = useState(6);
  const [generando, setGenerando] = useState(false);
  const [hoja, setHoja] = useState<Hoja | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargarPendientes = useCallback(() => {
    api<PrecintosRespuesta>("/api/precintos")
      .then((r) => setPendientes(r.precintos.map((p) => p.id)))
      .catch((e) => {
        setPendientes([]);
        setError(e.message);
      });
  }, []);

  useEffect(() => {
    if (me?.organizacion.tipo === "ACOPIO") cargarPendientes();
  }, [me, cargarPendientes]);

  async function generar() {
    setGenerando(true);
    setError(null);
    try {
      const r = await api<PrecintosRespuesta>("/api/precintos", {
        method: "POST",
        body: JSON.stringify({ cantidad }),
      });
      const ids = r.precintos.map((p) => p.id);
      setHoja({ titulo: `${ids.length} precinto${ids.length === 1 ? "" : "s"} nuevo${ids.length === 1 ? "" : "s"}`, items: await armarQrs(ids) });
      cargarPendientes();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGenerando(false);
    }
  }

  async function reimprimir() {
    if (!pendientes?.length) return;
    setHoja({ titulo: `${pendientes.length} precintos sin usar`, items: await armarQrs(pendientes) });
  }

  if (!me) return <Pantalla><Cargando /></Pantalla>;

  if (me.organizacion.tipo !== "ACOPIO") {
    return (
      <Pantalla>
        <Encabezado me={me} volver="/inicio" />
        <MensajeError>Los precintos los genera el vendedor (acopio).</MensajeError>
      </Pantalla>
    );
  }

  return (
    <>
      <Pantalla>
        <Encabezado me={me} volver="/inicio" />
        <div className="no-imprimir space-y-5">
          <div>
            <h1 className="text-2xl font-bold">Precintos con QR</h1>
            <p className="mt-1 text-verde/80">
              Elegí cuántos necesitás: Testigo les asigna el número automáticamente. Imprimilos y pegá uno en cada bolsa de
              muestra.
            </p>
          </div>

          <Tarjeta>
            <span className="mb-2 block text-sm font-semibold">¿Cuántos precintos nuevos?</span>
            <div className="grid grid-cols-4 gap-2">
              {OPCIONES.map((n) => (
                <button
                  key={n}
                  onClick={() => setCantidad(n)}
                  className={`min-h-14 rounded-xl border-2 text-xl font-bold ${
                    cantidad === n ? "border-oro bg-oro-claro" : "border-borde bg-white"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <Boton className="mt-4" onClick={generar} disabled={generando}>
              {generando ? "Generando…" : `Generar ${cantidad} precinto${cantidad === 1 ? "" : "s"}`}
            </Boton>
          </Tarjeta>

          <MensajeError>{error}</MensajeError>

          {pendientes === null ? (
            <Cargando texto="Buscando precintos sin usar…" />
          ) : pendientes.length ? (
            <Tarjeta>
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm">
                  <b>{pendientes.length}</b> precinto{pendientes.length === 1 ? "" : "s"} generado
                  {pendientes.length === 1 ? "" : "s"} y sin usar
                  <div className="font-mono text-xs text-verde/60">
                    {pendientes.slice(0, 4).join(", ")}
                    {pendientes.length > 4 ? "…" : ""}
                  </div>
                </div>
                <button onClick={reimprimir} className="shrink-0 rounded-xl border-2 border-verde px-3 py-2 text-sm font-semibold">
                  Volver a imprimir
                </button>
              </div>
            </Tarjeta>
          ) : null}

          {hoja ? (
            <div className="space-y-2">
              <Boton variante="secundario" onClick={() => window.print()}>
                🖨️ Imprimir {hoja.titulo}
              </Boton>
              <p className="text-center text-xs text-verde/60">
                El QR lleva solo el link de verificación ({window.location.host}/verificar/…). Imprimilos desde la versión
                publicada para que abran en cualquier celular.
              </p>
            </div>
          ) : null}
        </div>
      </Pantalla>

      {hoja ? (
        <div className="mx-auto grid max-w-3xl grid-cols-2 gap-4 px-4 pb-16 sm:grid-cols-3 print:max-w-none print:grid-cols-3 print:gap-3 print:p-0">
          {hoja.items.map((p) => (
            <div
              key={p.id}
              className="flex break-inside-avoid flex-col items-center rounded-2xl border-2 border-dashed border-verde/40 bg-white p-3 text-center"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase">
                <Logo tam={16} /> Testigo · Precinto de muestra
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.qr} alt={`QR ${p.id}`} className="mt-2 aspect-square w-full max-w-44" />
              <div className="mt-1 font-mono text-lg font-bold tracking-wide">{p.id}</div>
              <div className="text-[10px] text-verde/60">Escaneá para verificar</div>
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}
