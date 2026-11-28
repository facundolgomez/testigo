"use client";
/**
 * Cliente del navegador: sesión de Supabase Auth + fetch a /api con el Bearer.
 * El frontend NUNCA habla con la blockchain ni con la base directamente.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cliente: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!cliente) {
    cliente = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return cliente;
}

export class ErrorApi extends Error {
  constructor(
    public status: number,
    public codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

async function token(): Promise<string | null> {
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? null;
}

async function enviar(ruta: string, init: RequestInit, t: string | null): Promise<Response> {
  const headers = new Headers(init.headers);
  if (t) headers.set("Authorization", `Bearer ${t}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  try {
    return await fetch(ruta, { ...init, headers, cache: "no-store" });
  } catch {
    throw new ErrorApi(0, "SIN_CONEXION", "No hay conexión. Revisá internet y probá de nuevo.");
  }
}

/** fetch a /api con el token. Lanza ErrorApi con el mensaje del backend. */
export async function api<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  const t = await token();
  let r = await enviar(ruta, init, t);
  // Token vencido (p. ej. la pestaña estuvo dormida): se renueva una vez y se reintenta.
  if (r.status === 401 && t) {
    const { data } = await supabase().auth.refreshSession();
    const nuevo = data.session?.access_token ?? null;
    if (nuevo && nuevo !== t) r = await enviar(ruta, init, nuevo);
  }
  const texto = await r.text();
  let cuerpo: unknown = null;
  try {
    cuerpo = texto ? JSON.parse(texto) : null;
  } catch {
    /* respuesta no JSON */
  }
  if (!r.ok) {
    const e = (cuerpo as { error?: { codigo?: string; mensaje?: string } } | null)?.error;
    throw new ErrorApi(r.status, e?.codigo ?? "ERROR", e?.mensaje ?? `Error ${r.status}`);
  }
  return cuerpo as T;
}

/** Saca el ID de lo que lee el QR: la URL /verificar/MUESTRA-0231 o el ID pelado. */
export function idDesdeQr(texto: string): string | null {
  const t = texto.trim();
  const m = t.match(/verificar\/([A-Za-z0-9-]+)/);
  const id = (m ? m[1] : t).toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{2,39}$/.test(id) ? id : null;
}

/** Achica la foto del celular (pueden ser 5–10 MB) a JPEG de ~1600 px para no pasar el límite de 4 MB. */
export async function achicarFoto(archivo: File, maxLado = 1600): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(archivo);
    const escala = Math.min(1, maxLado / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.82));
    return blob ?? archivo;
  } catch {
    return archivo;
  }
}

export function formatearFecha(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
