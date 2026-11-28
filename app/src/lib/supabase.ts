/**
 * Cliente de Supabase con SERVICE ROLE. Solo servidor: nunca importar desde un componente.
 * (El frontend usa su propio cliente con la anon key, solo para el login.)
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "./errores";
import type { FilaAnalisisComprador, FilaMuestra } from "./hash";

export const BUCKET_FOTOS = "fotos";

export type TipoOrg = "ACOPIO" | "MOLINO";
export type EstadoMuestra = "SELLADA" | "ANALIZADA" | "SIN_CONFLICTO" | "EN_CONFLICTO";

export interface Organizacion {
  id: string;
  nombre: string;
  tipo: TipoOrg;
}

export interface Perfil {
  user_id: string;
  organizacion_id: string;
  nombre: string;
}

/** Fila completa de `muestras` (supabase/schema.sql). */
export interface MuestraRow extends FilaMuestra {
  foto_path: string;
  hash_registro: string;
  tx_registro: string | null;
  estado: EstadoMuestra;
  registrada_por: string | null;
  creado_en: string;
}

/** Fila completa de `analisis_comprador`. */
export interface AnalisisRow extends FilaAnalisisComprador {
  hash: string;
  tx: string | null;
  comparacion: Record<string, unknown> | null;
}

let cliente: SupabaseClient | null = null;

export function supabaseAdmin(): SupabaseClient {
  if (cliente) return cliente;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new ApiError(
      500,
      "CONFIG_SUPABASE",
      "Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno",
    );
  }
  cliente = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return cliente;
}

export interface Usuario {
  userId: string;
  email: string | null;
  perfil: Perfil;
  organizacion: Organizacion;
}

/**
 * Valida el `Authorization: Bearer <access token de Supabase>` y devuelve el perfil y la organización.
 * Tira ApiError 401 si no hay token o es inválido, 403 si el usuario no tiene perfil.
 */
export async function usuarioDesdeRequest(req: Request): Promise<Usuario> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!token) throw new ApiError(401, "NO_AUTENTICADO", "Falta el header Authorization: Bearer <token>");

  const sb = supabaseAdmin();
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) throw new ApiError(401, "TOKEN_INVALIDO", "La sesión no es válida o expiró");

  const { data: perfil, error: errPerfil } = await sb
    .from("perfiles")
    .select("user_id, organizacion_id, nombre, organizaciones(id, nombre, tipo)")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (errPerfil) throw errPerfil;
  if (!perfil) throw new ApiError(403, "SIN_PERFIL", "El usuario no tiene perfil ni organización asignada");

  const org = perfil.organizaciones as unknown as Organizacion | null;
  if (!org) throw new ApiError(403, "SIN_ORGANIZACION", "El perfil no tiene una organización válida");

  return {
    userId: data.user.id,
    email: data.user.email ?? null,
    perfil: { user_id: perfil.user_id, organizacion_id: perfil.organizacion_id, nombre: perfil.nombre },
    organizacion: org,
  };
}

export function exigirTipo(u: Usuario, tipo: TipoOrg) {
  if (u.organizacion.tipo !== tipo) {
    throw new ApiError(403, "SIN_PERMISO", `Esta acción es solo para organizaciones de tipo ${tipo}`);
  }
}

export async function buscarMuestra(id: string): Promise<MuestraRow | null> {
  const { data, error } = await supabaseAdmin().from("muestras").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as MuestraRow | null;
}

export async function buscarAnalisis(muestraId: string): Promise<AnalisisRow | null> {
  const { data, error } = await supabaseAdmin()
    .from("analisis_comprador")
    .select("*")
    .eq("muestra_id", muestraId)
    .maybeSingle();
  if (error) throw error;
  return data as AnalisisRow | null;
}

export async function buscarOrganizaciones(ids: (string | null)[]): Promise<Map<string, Organizacion>> {
  const unicos = [...new Set(ids.filter((x): x is string => !!x))];
  const mapa = new Map<string, Organizacion>();
  if (unicos.length === 0) return mapa;
  const { data, error } = await supabaseAdmin().from("organizaciones").select("id, nombre, tipo").in("id", unicos);
  if (error) throw error;
  for (const o of data as Organizacion[]) mapa.set(o.id, o);
  return mapa;
}

/** Signed URL de la foto (privada). Vence en 1 hora. */
export async function urlFoto(path: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin().storage.from(BUCKET_FOTOS).createSignedUrl(path, 60 * 60);
  if (error) {
    console.error("[supabase] no se pudo firmar la foto", path, error.message);
    return null;
  }
  return data.signedUrl;
}
