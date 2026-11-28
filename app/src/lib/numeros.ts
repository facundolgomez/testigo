/**
 * Conversión entre lo que tipea el usuario ("0,40") y los enteros escalados ×100
 * que se guardan en la base, entran al hash y van al contrato (40).
 *
 * Es el ÚNICO lugar donde se hace esta conversión. Ver SPEC-TECNICO.md §4.1.
 */

const FORMATO = /^\d+([.,]\d+)?$/;

/**
 * "0,40" → 40 · "13.5" → 1350 · "79" → 7900 · 0.4 → 40
 * Acepta coma o punto decimal (sin separador de miles). Redondea a 2 decimales (mitad hacia arriba).
 * Se parsea como texto para no arrastrar errores de punto flotante.
 */
export function aEntero(valor: string | number): number {
  const texto = (typeof valor === "number" ? String(valor) : valor).trim();
  if (!FORMATO.test(texto)) {
    throw new Error(`Número inválido: "${valor}". Usá por ejemplo 0,40`);
  }
  const [entera, decimales = ""] = texto.replace(",", ".").split(".");
  const dos = (decimales + "00").slice(0, 2);
  const tercero = decimales.charAt(2);
  let resultado = Number(entera) * 100 + Number(dos);
  if (tercero !== "" && Number(tercero) >= 5) resultado += 1;
  if (!Number.isSafeInteger(resultado)) {
    throw new Error(`Número fuera de rango: "${valor}"`);
  }
  return resultado;
}

/** 40 → "0,40" · 1350 → "13,50" · 7900 → "79,00" */
export function aTexto(entero: number): string {
  if (!Number.isInteger(entero) || entero < 0) {
    throw new Error(`Se esperaba un entero no negativo y llegó ${entero}`);
  }
  const entera = Math.floor(entero / 100);
  const dec = String(entero % 100).padStart(2, "0");
  return `${entera},${dec}`;
}

/** Grados decimales de GPS → entero en millonésimas de grado (-33.1234567 → -33123457). */
export function gpsAEntero(grados: number): number {
  if (!Number.isFinite(grados)) throw new Error(`Coordenada inválida: ${grados}`);
  return Math.round(grados * 1_000_000);
}

/** Inverso de gpsAEntero, para mostrar en un mapa. */
export function gpsAGrados(entero: number): number {
  return entero / 1_000_000;
}
