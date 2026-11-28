"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { MuestrasRespuesta } from "@/lib/tipos-api";
import { api } from "@/lib/cliente/api";
import { useSesion } from "@/lib/cliente/useSesion";
import { Boton, Cargando, CampoTexto, Encabezado, Logo, MensajeError, Pantalla } from "@/components/ui";

interface Precinto {
  id: string;
  qr: string; // data URL
  usado: boolean;
}

const PREFIJO = "MUESTRA-";
const MAX = 40;

function idDe(n: number) {
  return `${PREFIJO}${String(n).padStart(4, "0")}`;
}

/**
 * Genera precintos con QR para imprimir y pegar en las bolsitas.
 * El QR solo lleva la URL pública de verificación: /verificar/MUESTRA-NNNN (ningún dato de la muestra).
 */
export default function Precintos() {
  const { me } = useSesion();
  const [usados, setUsados] = useState<Set<string> | null>(null);
  const [desde, setDesde] = useState("");
  const [cantidad, setCantidad] = useState("6");
  const [precintos, setPrecintos] = useState<Precinto[]>([]);
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sugerir el próximo número libre según las muestras ya registradas
  useEffect(() => {
    if (!me) return;
    api<MuestrasRespuesta>("/api/muestras")
      .then((r) => {
        const ids = new Set(r.muestras.map((m) => m.id));
        setUsados(ids);
        const nums = [...ids].map((id) => id.match(/^MUESTRA-(\d+)$/)?.[1]).filter(Boolean).map(Number);
        setDesde(String(nums.length ? Math.max(...nums) + 1 : 1));
      })
      .catch(() => {
        setUsados(new Set());
        setDesde("1");
      });
  }, [me]);

  async function generar(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    const inicio = Number(desde);
    const n = Number(cantidad);
    if (!Number.isInteger(inicio) || inicio < 1 || inicio > 9999) return setError("El número inicial tiene que ser entre 1 y 9999.");
    if (!Number.isInteger(n) || n < 1 || n > MAX) return setError(`La cantidad tiene que ser entre 1 y ${MAX}.`);
    setGenerando(true);
    const origen = window.location.origin;
    const lista: Precinto[] = [];
    for (let i = 0; i < n && inicio + i <= 9999; i++) {
      const id = idDe(inicio + i);
      const qr = await QRCode.toDataURL(`${origen}/verificar/${id}`, {
        errorCorrectionLevel: "M",
        margin: 1,
        width: 360,
        color: { dark: "#1e2a1c", light: "#ffffff" },
      });
      lista.push({ id, qr, usado: usados?.has(id) ?? false });
    }
    setPrecintos(lista);
    setGenerando(false);
  }

  if (!me || usados === null) return <Pantalla><Cargando /></Pantalla>;

  if (me.organizacion.tipo !== "ACOPIO") {
    return (
      <Pantalla>
        <Encabezado me={me} volver="/inicio" />
        <MensajeError>Los precintos los genera el vendedor (acopio).</MensajeError>
      </Pantalla>
    );
  }

  const algunoUsado = precintos.some((p) => p.usado);

  return (
    <>
      <Pantalla>
        <Encabezado me={me} volver="/inicio" />
        <div className="no-imprimir">
          <h1 className="text-2xl font-bold">Precintos con QR</h1>
          <p className="mt-1 mb-5 text-verde/80">
            Generá los QR, imprimilos y pegá uno en cada bolsa de muestra. Cada número se usa <b>una sola vez</b>.
          </p>
          <form onSubmit={generar} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <CampoTexto
                etiqueta="Desde el número"
                inputMode="numeric"
                value={desde}
                onChange={(e) => setDesde(e.target.value.replace(/\D/g, ""))}
                ayuda={desde ? idDe(Number(desde) || 0) : undefined}
              />
              <CampoTexto
                etiqueta="Cantidad"
                inputMode="numeric"
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value.replace(/\D/g, ""))}
                ayuda={`Máximo ${MAX}`}
              />
            </div>
            <MensajeError>{error}</MensajeError>
            <Boton type="submit" disabled={generando}>
              {generando ? "Generando…" : "Generar precintos"}
            </Boton>
          </form>

          {precintos.length ? (
            <div className="mt-6 space-y-3">
              {algunoUsado ? (
                <MensajeError>
                  Algunos números ya fueron usados (marcados en rojo). Esos no se pueden volver a sellar: cambiá el número inicial.
                </MensajeError>
              ) : null}
              <Boton variante="secundario" onClick={() => window.print()}>
                🖨️ Imprimir {precintos.length} precinto{precintos.length === 1 ? "" : "s"}
              </Boton>
              <p className="text-center text-xs text-verde/60">
                El QR lleva solo el link de verificación ({window.location.host}/verificar/…). Para que funcione en otros
                celulares, imprimilos desde la versión publicada (Vercel), no desde localhost.
              </p>
            </div>
          ) : null}
        </div>
      </Pantalla>

      {precintos.length ? (
        <div className="mx-auto grid max-w-3xl grid-cols-2 gap-4 px-4 pb-16 sm:grid-cols-3 print:max-w-none print:grid-cols-3 print:gap-3 print:p-0">
          {precintos.map((p) => (
            <div
              key={p.id}
              className={`flex break-inside-avoid flex-col items-center rounded-2xl border-2 border-dashed bg-white p-3 text-center ${
                p.usado ? "border-mal" : "border-verde/40"
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase">
                <Logo tam={16} /> Testigo · Precinto de muestra
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.qr} alt={`QR ${p.id}`} className="mt-2 aspect-square w-full max-w-44" />
              <div className="mt-1 font-mono text-lg font-bold tracking-wide">{p.id}</div>
              <div className="text-[10px] text-verde/60">Escaneá para verificar</div>
              {p.usado ? <div className="no-imprimir mt-1 text-xs font-semibold text-mal">Ya usado</div> : null}
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}
