"use client";
import type { AnalisisValores } from "@/lib/tipos-api";
import { aEntero, aTexto } from "@/lib/numeros";
import { PARAMETROS, bpsATexto, calcularDescuento, type NombreParametro } from "@/lib/descuentos";

export const NOMBRES: Record<NombreParametro, { corto: string; unidad: string; ejemplo: string }> = {
  humedad: { corto: "Humedad", unidad: "%", ejemplo: "13,50" },
  granos_picados: { corto: "Granos picados", unidad: "%", ejemplo: "0,40" },
  granos_danados: { corto: "Granos dañados", unidad: "%", ejemplo: "0,50" },
  materias_extranas: { corto: "Materias extrañas", unidad: "%", ejemplo: "0,30" },
  peso_hectolitrico: { corto: "Peso hectolítrico", unidad: "kg/hl", ejemplo: "79,00" },
};

export type AnalisisTexto = Record<NombreParametro, string>;
export const ANALISIS_VACIO: AnalisisTexto = {
  humedad: "",
  granos_picados: "",
  granos_danados: "",
  materias_extranas: "",
  peso_hectolitrico: "",
};

/** null si falta algo o hay un número mal escrito. */
export function analisisAEnteros(a: AnalisisTexto): Record<NombreParametro, number> | null {
  try {
    const r = {} as Record<NombreParametro, number>;
    for (const p of PARAMETROS) r[p] = aEntero(a[p]);
    return r;
  } catch {
    return null;
  }
}

export function valorValido(v: string) {
  if (!v.trim()) return true;
  try {
    aEntero(v);
    return true;
  } catch {
    return false;
  }
}

export function CamposAnalisis({ valores, onChange }: { valores: AnalisisTexto; onChange: (v: AnalisisTexto) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {PARAMETROS.map((p) => {
        const ok = valorValido(valores[p]);
        return (
          <label key={p} className={p === "peso_hectolitrico" ? "col-span-2 block" : "block"}>
            <span className="mb-1 block text-sm font-semibold">
              {NOMBRES[p].corto} <span className="font-normal text-verde/60">({NOMBRES[p].unidad})</span>
            </span>
            <input
              inputMode="decimal"
              autoComplete="off"
              placeholder={NOMBRES[p].ejemplo}
              value={valores[p]}
              onChange={(e) => onChange({ ...valores, [p]: e.target.value })}
              className={`w-full rounded-xl border-2 bg-white px-4 py-3 text-lg outline-none focus:border-oro ${ok ? "border-borde" : "border-mal"}`}
            />
          </label>
        );
      })}
    </div>
  );
}

/** "Según la tabla acordada, este análisis implica un descuento de X %". */
export function VistaPreviaDescuento({ valores, titulo }: { valores: AnalisisTexto; titulo: string }) {
  const enteros = analisisAEnteros(valores);
  return (
    <div className="rounded-xl bg-crema px-4 py-3 text-sm">
      {enteros ? (
        <>
          {titulo} <b className="text-base">{bpsATexto(calcularDescuento(enteros).total)}</b>
        </>
      ) : (
        <span className="text-verde/60">Completá los 5 valores para ver el descuento que corresponde.</span>
      )}
    </div>
  );
}

export function TablaAnalisis({ analisis }: { analisis: AnalisisValores }) {
  return (
    <dl className="divide-y divide-borde">
      {PARAMETROS.map((p) => (
        <div key={p} className="flex justify-between py-2">
          <dt className="text-verde/80">{NOMBRES[p].corto}</dt>
          <dd className="font-semibold tabular-nums">
            {aTexto(analisis[p])} {NOMBRES[p].unidad}
          </dd>
        </div>
      ))}
    </dl>
  );
}
