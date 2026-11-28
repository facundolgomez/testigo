/**
 * Quién puede ver una muestra y quién puede cargar el análisis del comprador. Solo servidor.
 */
import type { Origen } from "./tipos-api";
import type { MuestraRow, Usuario } from "./supabase";

/** Partes: el vendedor, el comprador, o cualquier molino si la muestra no tiene comprador asignado. */
export function esParte(u: Usuario, m: MuestraRow): boolean {
  const org = u.organizacion;
  if (m.vendedor_org_id === org.id) return true;
  if (m.comprador_org_id === org.id) return true;
  return m.comprador_org_id === null && org.tipo === "MOLINO";
}

/**
 * Origen con el que el usuario cargaría el análisis, o null si no puede.
 * - El molino comprador (o cualquier molino si no hay comprador) → PROPIO.
 * - El vendedor, cuando el comprador no usa Testigo y le pasa el análisis → DECLARADO_POR_VENDEDOR (A17).
 */
export function origenPara(u: Usuario, m: MuestraRow): Origen | null {
  const org = u.organizacion;
  if (org.tipo === "MOLINO" && (m.comprador_org_id === org.id || m.comprador_org_id === null)) return "PROPIO";
  if (m.vendedor_org_id === org.id) return "DECLARADO_POR_VENDEDOR";
  return null;
}
