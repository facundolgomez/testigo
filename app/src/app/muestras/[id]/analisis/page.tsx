"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import type { AnalisisRespuesta, DatosAnalisis, MuestraDetalleRespuesta } from "@/lib/tipos-api";
import { api } from "@/lib/cliente/api";
import { useSesion } from "@/lib/cliente/useSesion";
import { PARAMETROS } from "@/lib/descuentos";
import { ANALISIS_VACIO, type AnalisisTexto, CamposAnalisis, VistaPreviaDescuento, analisisAEnteros, valorValido } from "@/components/Analisis";
import { AvisoTabla, Boton, Cargando, CampoTexto, Encabezado, MensajeError, Pantalla } from "@/components/ui";

export default function CargarAnalisis() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { me } = useSesion();
  const [d, setD] = useState<MuestraDetalleRespuesta | null>(null);
  const [analisis, setAnalisis] = useState<AnalisisTexto>(ANALISIS_VACIO);
  const [descuento, setDescuento] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!me) return;
    api<MuestraDetalleRespuesta>(`/api/muestras/${encodeURIComponent(id)}`)
      .then(setD)
      .catch((e) => setError(e.message));
  }, [me, id]);

  if (!me || (!d && !error)) return <Pantalla><Cargando /></Pantalla>;

  const declarado = d?.origen_si_carga === "DECLARADO_POR_VENDEDOR";
  const listo = analisisAEnteros(analisis) !== null && descuento.trim() !== "" && valorValido(descuento);

  async function enviar() {
    setEnviando(true);
    setError(null);
    const datos: DatosAnalisis = {
      analisis: Object.fromEntries(PARAMETROS.map((p) => [p, analisis[p]])) as DatosAnalisis["analisis"],
      descuento_aplicado: descuento,
    };
    try {
      await api<AnalisisRespuesta>(`/api/muestras/${encodeURIComponent(id)}/analisis`, {
        method: "POST",
        body: JSON.stringify(datos),
      });
      router.replace(`/muestras/${id}/comparacion`);
    } catch (e) {
      setError((e as Error).message);
      setEnviando(false);
    }
  }

  return (
    <Pantalla>
      <Encabezado me={me} volver={`/muestras/${id}`} />
      <h1 className="text-2xl font-bold">{declarado ? "Análisis de la liquidación" : "Mi análisis"}</h1>
      <p className="mt-1 mb-5 font-mono text-verde/70">{id}</p>

      {d && !d.puede_cargar_analisis ? (
        <MensajeError>Esta muestra ya tiene el análisis del comprador o no te corresponde cargarlo.</MensajeError>
      ) : (
        <div className="space-y-4">
          {declarado ? (
            <p className="rounded-xl bg-crema p-3 text-sm">
              Datos <b>transcriptos por el vendedor</b> desde la liquidación del comprador. Quedan marcados como declarados.
            </p>
          ) : null}
          <CamposAnalisis valores={analisis} onChange={setAnalisis} />
          <VistaPreviaDescuento
            valores={analisis}
            titulo={declarado ? "Según la tabla acordada, ese análisis implica" : "Según la tabla acordada, tu análisis implica un descuento de"}
          />
          <CampoTexto
            etiqueta={declarado ? "Descuento que aplicó el comprador (%)" : "Descuento aplicado (%)"}
            inputMode="decimal"
            placeholder="4,00"
            value={descuento}
            onChange={(e) => setDescuento(e.target.value)}
          />
          <AvisoTabla />
          <MensajeError>{error}</MensajeError>
          <Boton onClick={enviar} disabled={!listo || enviando}>
            {enviando ? (
              <>
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-verde/30 border-t-verde" /> Registrando…
              </>
            ) : (
              "Registrar y comparar"
            )}
          </Boton>
        </div>
      )}
    </Pantalla>
  );
}
