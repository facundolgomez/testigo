import { NextResponse } from "next/server";
import { ApiError, manejar } from "@/lib/errores";
import { normalizarId } from "@/lib/entrada";
import { origenPara, esParte } from "@/lib/permisos";
import {
  buscarAnalisis,
  buscarMuestra,
  buscarOrganizaciones,
  urlFoto,
  usuarioDesdeRequest,
} from "@/lib/supabase";
import type { ComparacionApi, MuestraDetalleRespuesta } from "@/lib/tipos-api";
import { analisisApi, comparacionApi, muestraApi, valores, verificarFila } from "@/lib/vistas";
import type { Comparacion } from "@/lib/descuentos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/muestras/:id — detalle + signed URL de la foto + análisis del comprador + comparación. Solo las partes. */
export const GET = manejar(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await usuarioDesdeRequest(req);
  const id = normalizarId((await ctx.params).id);
  const m = await buscarMuestra(id);
  if (!m) throw new ApiError(404, "NO_ENCONTRADA", `No existe la muestra ${id}`);
  if (!esParte(u, m)) throw new ApiError(403, "SIN_PERMISO", "Tu organización no es parte de esta muestra");

  const a = await buscarAnalisis(id);
  // Sellada sin comprador: una vez que un molino la reclamó (cargó su análisis), los otros molinos ya no la ven.
  const reclamadaPor = !m.comprador_org_id && a?.origen === "PROPIO" ? a.cargado_por_org : null;
  if (reclamadaPor && u.organizacion.id !== reclamadaPor && u.organizacion.id !== m.vendedor_org_id) {
    throw new ApiError(403, "SIN_PERMISO", "Esta muestra ya la recibió otro comprador");
  }
  const orgs = await buscarOrganizaciones([m.vendedor_org_id, m.comprador_org_id, a?.cargado_por_org ?? null]);

  const [fotoUrl, verificacion] = await Promise.all([
    urlFoto(m.foto_path),
    verificarFila(m).catch((e) => {
      console.error("[verificar] sin conexión con la cadena", e);
      return "SIN_CONEXION" as const;
    }),
  ]);

  let comparacion: ComparacionApi | null = null;
  if (a?.comparacion) {
    comparacion = comparacionApi(a.comparacion as unknown as Comparacion, valores(m), valores(a));
  }

  const origen = a ? null : origenPara(u, m);
  const body: MuestraDetalleRespuesta = {
    muestra: muestraApi(m, orgs, reclamadaPor),
    foto_url: fotoUrl,
    verificacion,
    analisis_comprador: a ? analisisApi(a, orgs) : null,
    comparacion,
    puede_cargar_analisis: origen !== null && !!m.tx_registro,
    origen_si_carga: origen,
  };
  return NextResponse.json(body);
});
