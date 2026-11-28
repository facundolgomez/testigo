"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import type { MuestraDetalleRespuesta } from "@/lib/tipos-api";
import { api, formatearFecha } from "@/lib/cliente/api";
import { useSesion } from "@/lib/cliente/useSesion";
import { aTexto } from "@/lib/numeros";
import { bpsATexto } from "@/lib/descuentos";
import { NOMBRES } from "@/components/Analisis";
import { AvisoTabla, Boton, BotonLink, Cargando, Encabezado, Logo, MensajeError, Pantalla, Tarjeta } from "@/components/ui";

export default function Comparacion() {
  const { id } = useParams<{ id: string }>();
  const { me } = useSesion();
  const [d, setD] = useState<MuestraDetalleRespuesta | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!me) return;
    api<MuestraDetalleRespuesta>(`/api/muestras/${encodeURIComponent(id)}`)
      .then(setD)
      .catch((e) => setError(e.message));
  }, [me, id]);

  if (!me) return <Pantalla><Cargando /></Pantalla>;
  if (!d) {
    return (
      <Pantalla>
        <Encabezado me={me} volver={`/muestras/${id}`} />
        {error ? <MensajeError>{error}</MensajeError> : <Cargando />}
      </Pantalla>
    );
  }

  const c = d.comparacion;
  const m = d.muestra;
  const a = d.analisis_comprador;
  const vendedor = m.vendedor?.nombre ?? "Vendedor";
  const comprador = m.comprador?.nombre ?? a?.cargado_por?.nombre ?? "Comprador";

  if (!c || !a) {
    return (
      <Pantalla>
        <Encabezado me={me} volver={`/muestras/${id}`} />
        <p className="text-verde/70">Todavía no hay análisis del comprador para comparar.</p>
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <Encabezado me={me} volver={`/muestras/${id}`} />

      {/* Carátula que solo aparece al imprimir (expediente) */}
      <div className="solo-imprimir mb-6">
        <div className="flex items-center gap-3 border-b-2 border-verde pb-3">
          <Logo tam={48} />
          <div>
            <div className="text-2xl font-bold">Expediente Testigo — {m.id}</div>
            <div className="text-sm">
              Vendedor: {vendedor} · Comprador: {comprador} · Generado: {formatearFecha(new Date().toISOString())}
            </div>
          </div>
        </div>
      </div>

      <h1 className="text-2xl font-bold">Comparación</h1>
      <p className="mt-1 mb-4 font-mono text-verde/70">{m.id}</p>

      {c.conflicto ? (
        <div className="mb-4 rounded-2xl border-2 border-alerta bg-alerta-claro p-4">
          <div className="text-lg font-bold text-alerta">⚠️ Conflicto detectado</div>
          <ul className="mt-1 list-disc pl-5 text-sm">
            {c.descuentoExcesivo ? <li>El descuento aplicado es mayor al que surge del propio análisis del comprador.</li> : null}
            {c.descuentoNoSustentado ? <li>El descuento aplicado es mayor al que surge de la muestra sellada en origen.</li> : null}
            {c.parametros_fuera_tolerancia.length ? (
              <li>
                Diferencia fuera de tolerancia en: {c.parametros_fuera_tolerancia.map((p) => NOMBRES[p].corto.toLowerCase()).join(", ")}.
              </li>
            ) : null}
          </ul>
        </div>
      ) : (
        <div className="mb-4 rounded-2xl border-2 border-ok bg-ok-claro p-4 font-bold text-ok">✅ Sin conflicto: el descuento coincide con la tabla acordada.</div>
      )}

      <div className="space-y-3">
        <Numero titulo={`Según el análisis de ${vendedor}`} valor={c.descuentoSegunVendedor} />
        <Numero titulo={`Según el análisis de ${comprador}`} valor={c.descuentoSegunComprador} />
        <Numero titulo={`Aplicado por ${comprador}`} valor={c.descuentoAplicado} destacado={c.descuentoExcesivo || c.descuentoNoSustentado} />
      </div>

      <Tarjeta className="mt-5 overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-crema text-left">
            <tr>
              <th className="px-3 py-2">Parámetro</th>
              <th className="px-2 py-2 text-right">Origen</th>
              <th className="px-2 py-2 text-right">Destino</th>
              <th className="px-2 py-2 text-right">Dif.</th>
              <th className="px-3 py-2 text-center"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borde">
            {c.detalle.map((p) => (
              <tr key={p.parametro} className={p.fuera_tolerancia ? "bg-alerta-claro" : ""}>
                <td className="px-3 py-2">
                  {NOMBRES[p.parametro].corto}
                  <div className="text-xs text-verde/50">tolerancia {aTexto(p.tolerancia)}</div>
                </td>
                <td className="px-2 py-2 text-right tabular-nums">{aTexto(p.vendedor)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{aTexto(p.comprador)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{aTexto(p.diferencia)}</td>
                <td className="px-3 py-2 text-center">{p.fuera_tolerancia ? "⚠️" : "✅"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Tarjeta>
      <p className="mt-2 text-xs text-verde/60">
        Origen = {vendedor}. Destino = {comprador}
        {a.origen === "DECLARADO_POR_VENDEDOR" ? " (declarado por el vendedor según la liquidación)" : ""}.
      </p>

      <div className="mt-4">
        <AvisoTabla />
      </div>

      <p className="mt-4 text-sm text-verde/70">
        El contrato no decide quién tiene razón sobre el grano: deja asentados los dos análisis y el cálculo. La muestra física
        lacrada con el precinto <b>{m.id}</b> se conserva para re-análisis.
      </p>

      {/* Prueba de integridad: visible en pantalla plegada y completa al imprimir */}
      <Tarjeta className="mt-5 text-xs break-all">
        <h2 className="mb-2 text-sm font-bold">Prueba de integridad</h2>
        <p>
          <b>Muestra sellada:</b> {formatearFecha(m.capturada_en)} · huella <code className="font-mono">{m.hash_registro}</code>
        </p>
        {m.tx_url ? (
          <p className="mt-1">
            <a href={m.tx_url} target="_blank" rel="noreferrer" className="text-oro-oscuro underline">
              {m.tx_url}
            </a>
          </p>
        ) : null}
        <p className="mt-2">
          <b>Análisis del comprador:</b> {formatearFecha(a.cargado_en)} · huella <code className="font-mono">{a.hash}</code>
        </p>
        {a.tx_url ? (
          <p className="mt-1">
            <a href={a.tx_url} target="_blank" rel="noreferrer" className="text-oro-oscuro underline">
              {a.tx_url}
            </a>
          </p>
        ) : null}
        <p className="mt-2">
          Verificación pública: {typeof window !== "undefined" ? `${window.location.origin}/verificar/${m.id}` : `/verificar/${m.id}`}
        </p>
      </Tarjeta>

      <div className="no-imprimir mt-6 space-y-3">
        {c.conflicto ? <Boton onClick={() => window.print()}>📄 Generar expediente para la Cámara Arbitral</Boton> : null}
        <BotonLink href="/inicio" variante="secundario">
          Volver al inicio
        </BotonLink>
      </div>
    </Pantalla>
  );
}

function Numero({ titulo, valor, destacado = false }: { titulo: string; valor: number; destacado?: boolean }) {
  return (
    <div className={`flex items-center justify-between rounded-2xl border-2 p-4 ${destacado ? "border-alerta bg-alerta-claro" : "border-borde bg-white"}`}>
      <span className="pr-3 text-sm">{titulo}</span>
      <span className={`text-3xl font-bold tabular-nums ${destacado ? "text-alerta" : ""}`}>{bpsATexto(valor)}</span>
    </div>
  );
}
