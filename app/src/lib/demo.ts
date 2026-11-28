/**
 * Rutas de demo (/api/demo/*): solo existen si DEMO_MODE=true. Solo servidor.
 */
import * as chain from "./chain";
import { ApiError } from "./errores";
import { normalizarId } from "./entrada";
import { buscarMuestra, supabaseAdmin } from "./supabase";
import type { DemoRespuesta } from "./tipos-api";
import { verificarFila } from "./vistas";

export function exigirDemo() {
  if (process.env.DEMO_MODE !== "true") throw new ApiError(404, "NO_DISPONIBLE", "Las rutas de demo están apagadas");
}

/** Cambia granos_picados en la BASE (no en la cadena) y devuelve cómo queda la verificación. */
export async function fijarPicados(idCrudo: string, valor: number | "ORIGINAL"): Promise<DemoRespuesta> {
  exigirDemo();
  const id = normalizarId(idCrudo);
  const m = await buscarMuestra(id);
  if (!m) throw new ApiError(404, "NO_ENCONTRADA", `No existe la muestra ${id}`);

  let nuevo: number;
  if (valor === "ORIGINAL") {
    // El valor sellado está en la cadena: se restaura desde ahí (para la demo es 40).
    const sellada = await chain.getMuestra(id);
    nuevo = sellada.existe ? sellada.vendedor.granos_picados : 40;
  } else {
    nuevo = valor;
  }

  const { error } = await supabaseAdmin().from("muestras").update({ granos_picados: nuevo }).eq("id", id);
  if (error) throw error;
  const verificacion = await verificarFila({ ...m, granos_picados: nuevo });
  return { id, granos_picados: nuevo, verificacion };
}
