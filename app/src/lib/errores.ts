/**
 * Errores de la API. Formato (SPEC-TECNICO.md §7):
 *   { "error": { "codigo": "MUESTRA_DUPLICADA", "mensaje": "..." } }
 * Solo servidor.
 */
import { NextResponse } from "next/server";

export class ApiError extends Error {
  constructor(
    public status: number,
    public codigo: string,
    mensaje: string,
    public extra?: Record<string, unknown>,
  ) {
    super(mensaje);
  }
}

export function respuestaError(e: unknown): NextResponse {
  if (e instanceof ApiError) {
    return NextResponse.json(
      { error: { codigo: e.codigo, mensaje: e.message, ...(e.extra ?? {}) } },
      { status: e.status },
    );
  }
  console.error("[api] error inesperado:", e);
  const mensaje = e instanceof Error ? e.message : String(e);
  return NextResponse.json({ error: { codigo: "ERROR_INTERNO", mensaje } }, { status: 500 });
}

/** Envuelve un handler para que cualquier throw salga con el formato de error. */
export function manejar<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      return respuestaError(e);
    }
  };
}
