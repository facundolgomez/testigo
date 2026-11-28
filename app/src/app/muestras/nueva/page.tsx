"use client";
import { useEffect, useState } from "react";
import type { DatosNuevaMuestra, OrganizacionesRespuesta, SellarRespuesta } from "@/lib/tipos-api";
import { achicarFoto, api, formatearFecha } from "@/lib/cliente/api";
import { useSesion } from "@/lib/cliente/useSesion";
import { PARAMETROS } from "@/lib/descuentos";
import { aEntero } from "@/lib/numeros";
import { LectorQr } from "@/components/LectorQr";
import {
  ANALISIS_VACIO,
  type AnalisisTexto,
  CamposAnalisis,
  NOMBRES,
  VistaPreviaDescuento,
  analisisAEnteros,
} from "@/components/Analisis";
import {
  AvisoTabla,
  Boton,
  BotonLink,
  Cargando,
  CampoTexto,
  Comprobante,
  Encabezado,
  MensajeError,
  Pantalla,
  Tarjeta,
} from "@/components/ui";

type Gps = { lat: number; lon: number; precision_m: number | null };
const PASOS = ["Precinto", "Foto", "Análisis", "Sellar"];

export default function NuevaMuestra() {
  const { me } = useSesion();
  const [paso, setPaso] = useState(0);
  const [id, setId] = useState("");
  const [foto, setFoto] = useState<Blob | null>(null);
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [capturadaEn, setCapturadaEn] = useState<string | null>(null);
  const [gps, setGps] = useState<Gps | null>(null);
  const [gpsEstado, setGpsEstado] = useState<"buscando" | "ok" | "sin">("buscando");
  const [analisis, setAnalisis] = useState<AnalisisTexto>(ANALISIS_VACIO);
  const [peso, setPeso] = useState("");
  const [compradores, setCompradores] = useState<OrganizacionesRespuesta["organizaciones"]>([]);
  const [compradorId, setCompradorId] = useState<string>("");
  const [sellando, setSellando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<SellarRespuesta | null>(null);

  useEffect(() => {
    if (!me) return;
    api<OrganizacionesRespuesta>("/api/organizaciones?tipo=MOLINO")
      .then((r) => setCompradores(r.organizaciones))
      .catch(() => {});
  }, [me]);

  // GPS en cuanto se llega al paso de la foto
  useEffect(() => {
    if (paso !== 1 || gps) return;
    if (!("geolocation" in navigator)) {
      setGpsEstado("sin");
      return;
    }
    setGpsEstado("buscando");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGps({ lat: p.coords.latitude, lon: p.coords.longitude, precision_m: Math.round(p.coords.accuracy) });
        setGpsEstado("ok");
      },
      () => setGpsEstado("sin"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }, [paso, gps]);

  async function elegirFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    setCapturadaEn(new Date().toISOString());
    const chica = await achicarFoto(archivo);
    setFoto(chica);
    if (fotoUrl) URL.revokeObjectURL(fotoUrl);
    setFotoUrl(URL.createObjectURL(chica));
  }

  const analisisOk = analisisAEnteros(analisis) !== null;
  const pesoOk = /^\d[\d.\s]*$/.test(peso.trim()) && Number(peso.replace(/[.\s]/g, "")) > 0;

  async function sellar() {
    if (!foto) return;
    setSellando(true);
    setError(null);
    const datos: DatosNuevaMuestra = {
      id,
      comprador_org_id: compradorId || null,
      peso_carga_kg: peso,
      capturada_en: capturadaEn ?? undefined,
      gps,
      analisis: Object.fromEntries(PARAMETROS.map((p) => [p, analisis[p]])) as DatosNuevaMuestra["analisis"],
    };
    const form = new FormData();
    form.append("foto", foto, `${id}.jpg`);
    form.append("datos", JSON.stringify(datos));
    try {
      const r = await api<SellarRespuesta>("/api/muestras", { method: "POST", body: form });
      setResultado(r);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSellando(false);
    }
  }

  if (!me) return <Pantalla><Cargando /></Pantalla>;

  if (me.organizacion.tipo !== "ACOPIO") {
    return (
      <Pantalla>
        <Encabezado me={me} volver="/inicio" />
        <MensajeError>Solo el vendedor (acopio) registra muestras.</MensajeError>
      </Pantalla>
    );
  }

  if (resultado) {
    return (
      <Pantalla>
        <Encabezado me={me} />
        <div className="space-y-5 pt-4">
          <div className="rounded-3xl bg-ok p-8 text-center text-white shadow-lg">
            <div className="text-6xl">✅</div>
            <h1 className="mt-2 text-3xl font-bold">Muestra sellada</h1>
            <p className="mt-2 font-mono text-lg">{resultado.muestra.id}</p>
            <p className="mt-1 text-white/90">{formatearFecha(resultado.muestra.capturada_en)}</p>
          </div>
          <p className="text-center text-verde/80">
            Desde ahora, este registro <b>no lo puede cambiar nadie</b>. Ni nosotros.
          </p>
          <Comprobante txUrl={resultado.tx_url} hash={resultado.muestra.hash_registro} />
          <BotonLink href={`/muestras/${resultado.muestra.id}`}>Ver la muestra</BotonLink>
          <BotonLink href="/inicio" variante="secundario">
            Volver al inicio
          </BotonLink>
        </div>
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <Encabezado me={me} volver="/inicio" />
      <h1 className="text-2xl font-bold">Registrar muestra</h1>
      <ol className="mt-3 mb-5 flex gap-1">
        {PASOS.map((nombre, i) => (
          <li key={nombre} className="flex-1">
            <div className={`h-1.5 rounded-full ${i <= paso ? "bg-oro" : "bg-borde"}`} />
            <div className={`mt-1 text-center text-xs ${i === paso ? "font-bold" : "text-verde/50"}`}>{nombre}</div>
          </li>
        ))}
      </ol>

      {paso === 0 ? (
        <div className="space-y-4">
          <p className="text-verde/80">Escaneá el QR del precinto que cierra la bolsa de la muestra.</p>
          <LectorQr
            onId={(nuevo) => {
              setId(nuevo);
              setPaso(1);
            }}
          />
        </div>
      ) : null}

      {paso === 1 ? (
        <div className="space-y-4">
          <Tarjeta className="flex items-center justify-between">
            <span className="text-verde/70">Precinto</span>
            <span className="font-mono text-lg font-bold">{id}</span>
          </Tarjeta>
          <p className="text-verde/80">
            Sacale una foto a la bolsa cerrada, <b>que se vea el QR</b>.
          </p>
          <label className="block cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed border-oro bg-crema">
            {fotoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={fotoUrl} alt="Foto de la muestra" className="max-h-80 w-full object-cover" />
            ) : (
              <div className="flex flex-col items-center gap-2 p-10 text-center">
                <div className="text-5xl">📸</div>
                <span className="font-semibold">Tocá para sacar la foto</span>
              </div>
            )}
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={elegirFoto} />
          </label>
          {fotoUrl ? <p className="text-center text-sm text-verde/60">Tocá la foto para sacar otra.</p> : null}
          <div className="space-y-1 rounded-xl bg-white p-3 text-sm">
            <div>🕒 {capturadaEn ? formatearFecha(capturadaEn) : "La hora se registra al sacar la foto"}</div>
            <div>
              📍{" "}
              {gpsEstado === "ok" && gps
                ? `Ubicación registrada (±${gps.precision_m} m)`
                : gpsEstado === "buscando"
                  ? "Buscando ubicación…"
                  : "Sin GPS: la muestra se sella igual, marcada sin ubicación"}
            </div>
          </div>
          <Boton onClick={() => setPaso(2)} disabled={!foto}>
            Siguiente
          </Boton>
          <Boton variante="fantasma" onClick={() => setPaso(0)}>
            Cambiar precinto
          </Boton>
        </div>
      ) : null}

      {paso === 2 ? (
        <div className="space-y-4">
          <p className="text-verde/80">Cargá el análisis del acopio y los datos de la carga.</p>
          <CamposAnalisis valores={analisis} onChange={setAnalisis} />
          <VistaPreviaDescuento valores={analisis} titulo="Según la tabla acordada, este análisis implica un descuento de" />
          <CampoTexto
            etiqueta="Peso de la carga (kg)"
            inputMode="numeric"
            placeholder="30000"
            value={peso}
            onChange={(e) => setPeso(e.target.value)}
          />
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Comprador</span>
            <select
              value={compradorId}
              onChange={(e) => setCompradorId(e.target.value)}
              className="w-full rounded-xl border-2 border-borde bg-white px-4 py-3 text-lg outline-none focus:border-oro"
            >
              <option value="">No usa Testigo / lo cargo después</option>
              {compradores.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </label>
          <AvisoTabla />
          <Boton onClick={() => setPaso(3)} disabled={!analisisOk || !pesoOk}>
            Siguiente
          </Boton>
          <Boton variante="fantasma" onClick={() => setPaso(1)}>
            Volver a la foto
          </Boton>
        </div>
      ) : null}

      {paso === 3 ? (
        <div className="space-y-4">
          <Tarjeta>
            <div className="flex gap-4">
              {fotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={fotoUrl} alt="" className="h-24 w-24 rounded-xl object-cover" />
              ) : null}
              <div className="min-w-0 text-sm">
                <div className="font-mono text-lg font-bold">{id}</div>
                <div>{formatearFecha(capturadaEn)}</div>
                <div>{gps ? "📍 Con ubicación" : "📍 Sin ubicación"}</div>
                <div>⚖️ {Number(peso.replace(/[.\s]/g, "")).toLocaleString("es-AR")} kg</div>
                <div>🏭 {compradores.find((c) => c.id === compradorId)?.nombre ?? "Comprador sin Testigo"}</div>
              </div>
            </div>
            <dl className="mt-3 divide-y divide-borde text-sm">
              {PARAMETROS.map((p) => (
                <div key={p} className="flex justify-between py-1.5">
                  <dt className="text-verde/70">{NOMBRES[p].corto}</dt>
                  <dd className="font-semibold tabular-nums">
                    {(() => {
                      const n = aEntero(analisis[p]);
                      return `${Math.floor(n / 100)},${String(n % 100).padStart(2, "0")}`;
                    })()}{" "}
                    {NOMBRES[p].unidad}
                  </dd>
                </div>
              ))}
            </dl>
          </Tarjeta>
          <p className="text-sm text-verde/70">
            Al sellar, la huella de estos datos y de la foto queda registrada en blockchain. Después no se puede modificar.
          </p>
          <MensajeError>{error}</MensajeError>
          <Boton onClick={sellar} disabled={sellando}>
            {sellando ? (
              <>
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-verde/30 border-t-verde" /> Sellando…
              </>
            ) : (
              "🔒 Sellar muestra"
            )}
          </Boton>
          {sellando ? <p className="text-center text-xs text-verde/60">Puede tardar unos segundos.</p> : null}
          <Boton variante="fantasma" onClick={() => setPaso(2)} disabled={sellando}>
            Corregir datos
          </Boton>
        </div>
      ) : null}
    </Pantalla>
  );
}
