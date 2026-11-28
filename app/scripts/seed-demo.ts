/**
 * A16 — Deja la MUESTRA-0230 (respaldo de la demo) sellada Y analizada: fila en Supabase + 2 tx en la cadena.
 *
 *   cd app
 *   npx tsx --env-file=.env.local scripts/seed-demo.ts                 (MUESTRA-0230, foto de ejemplo)
 *   npx tsx --env-file=.env.local scripts/seed-demo.ts MUESTRA-0230 ruta/a/foto.jpg
 *
 * Usa la red y el contrato de .env.local (RPC_URL, CONTRACT_ADDRESS, ...). Para Amoy, apuntar .env.local a Amoy.
 * Es idempotente: si ya está sellada/analizada, no hace nada. Requiere supabase/schema.sql + seed.sql corridos.
 */
import { readFileSync } from "node:fs";
import * as chain from "../src/lib/chain";
import { comparar } from "../src/lib/descuentos";
import { hashAnalisisComprador, hashMuestra, sha256Hex, type FilaAnalisisComprador, type FilaMuestra } from "../src/lib/hash";
import { BUCKET_FOTOS, buscarAnalisis, buscarMuestra, supabaseAdmin } from "../src/lib/supabase";

const ACOPIO = "11111111-1111-4111-8111-111111111111";
const MOLINO = "22222222-2222-4222-8222-222222222222";

const id = (process.argv[2] ?? "MUESTRA-0230").toUpperCase();
const rutaFoto = process.argv[3];

function fotoDeEjemplo(): { bytes: Uint8Array; tipo: string; ext: string } {
  if (rutaFoto) {
    const ext = rutaFoto.split(".").pop()!.toLowerCase();
    return { bytes: readFileSync(rutaFoto), tipo: ext === "png" ? "image/png" : "image/jpeg", ext };
  }
  // SVG de ejemplo (un "puñado de trigo") para no depender de un archivo.
  let granos = "";
  for (let i = 0; i < 140; i++) {
    const x = 40 + ((i * 53) % 720);
    const y = 60 + ((i * 97) % 400);
    const r = (i * 37) % 180;
    granos += `<ellipse cx="${x}" cy="${y}" rx="14" ry="7" transform="rotate(${r} ${x} ${y})" fill="#${i % 3 ? "d9a441" : "c48a2c"}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520"><rect width="800" height="520" fill="#6b4f2a"/>${granos}<rect x="0" y="470" width="800" height="50" fill="#000" opacity=".55"/><text x="20" y="503" font-family="sans-serif" font-size="24" fill="#fff">${id} · foto de ejemplo (respaldo de la demo)</text></svg>`;
  return { bytes: new TextEncoder().encode(svg), tipo: "image/svg+xml", ext: "svg" };
}

async function main() {
  const sb = supabaseAdmin();
  console.log(`Red: ${JSON.stringify(chain.infoChain())}\nMuestra: ${id}`);

  // ---------------------------------------------------------------- 1. sellar
  let m = await buscarMuestra(id);
  const enCadena = await chain.getMuestra(id);

  if (!m) {
    if (enCadena.existe) {
      throw new Error(
        `${id} ya está en la cadena pero no en la base: no se puede reconstruir el mismo hash. Usá otro ID o redesplegá el contrato.`,
      );
    }
    const foto = fotoDeEjemplo();
    const fila: FilaMuestra = {
      id,
      producto: "TRIGO",
      vendedor_org_id: ACOPIO,
      comprador_org_id: MOLINO,
      foto_sha256: sha256Hex(foto.bytes),
      capturada_en: new Date().toISOString(),
      gps_lat: -33894512, // zona de Pergamino (ilustrativo)
      gps_lon: -60573021,
      gps_precision_m: 8,
      peso_carga_kg: 30000,
      humedad: 1350,
      granos_picados: 40,
      granos_danados: 50,
      materias_extranas: 30,
      peso_hectolitrico: 7900,
    };
    const fotoPath = `${id}/${fila.foto_sha256.slice(0, 16)}.${foto.ext}`;
    const subida = await sb.storage.from(BUCKET_FOTOS).upload(fotoPath, foto.bytes, { contentType: foto.tipo, upsert: true });
    if (subida.error) throw new Error(`Storage: ${subida.error.message} (¿existe el bucket "fotos"?)`);

    const hash = hashMuestra(fila);
    const ins = await sb.from("muestras").insert({ ...fila, foto_path: fotoPath, hash_registro: hash, estado: "SELLADA" });
    if (ins.error) throw new Error(`Insert muestras: ${ins.error.message}`);
    m = (await buscarMuestra(id))!;
    console.log("✔ fila insertada en Supabase");
  }

  if (!enCadena.existe) {
    const { txHash } = await chain.registrarMuestra(id, m.hash_registro as `0x${string}`, m.vendedor_org_id, m.comprador_org_id, m);
    await sb.from("muestras").update({ tx_registro: txHash }).eq("id", id);
    m.tx_registro = txHash;
    console.log(`✔ sellada en la cadena: ${chain.txUrl(txHash)}`);
  } else {
    console.log("• ya estaba sellada en la cadena");
  }

  const ok = await chain.verificarHash(id, hashMuestra(m));
  console.log(ok ? "✔ verificación: VERIFICADO" : "✘ verificación: ALTERADO (¿quedó alterada de una demo anterior? usá /api/demo/reset)");

  // ---------------------------------------------------------------- 2. análisis del molino
  const analisisCadena = await chain.getAnalisisComprador(id);
  let a = await buscarAnalisis(id);

  if (!analisisCadena.existe) {
    if (a) await sb.from("analisis_comprador").delete().eq("muestra_id", id);
    const fila: FilaAnalisisComprador = {
      muestra_id: id,
      origen: "PROPIO",
      cargado_por_org: MOLINO,
      cargado_en: new Date().toISOString(),
      humedad: 1360,
      granos_picados: 80,
      granos_danados: 50,
      materias_extranas: 30,
      peso_hectolitrico: 7900,
      descuento_aplicado: 400,
    };
    const hash = hashAnalisisComprador(fila);
    const ins = await sb.from("analisis_comprador").insert({ ...fila, hash });
    if (ins.error) throw new Error(`Insert analisis_comprador: ${ins.error.message}`);
    const { txHash } = await chain.registrarAnalisisComprador(id, hash, fila, 400, "PROPIO");
    const comparacion = await chain.getComparacion(id);
    await sb.from("analisis_comprador").update({ tx: txHash, comparacion }).eq("muestra_id", id);
    await sb.from("muestras").update({ estado: comparacion.conflicto ? "EN_CONFLICTO" : "SIN_CONFLICTO" }).eq("id", id);
    console.log(`✔ análisis del molino en la cadena: ${chain.txUrl(txHash)}`);
    a = await buscarAnalisis(id);
  } else {
    console.log("• ya tenía el análisis del molino en la cadena");
    if (a && !a.comparacion) {
      const comparacion = await chain.getComparacion(id);
      await sb.from("analisis_comprador").update({ comparacion }).eq("muestra_id", id);
    }
  }

  const c = await chain.getComparacion(id);
  console.log("Comparación:", c);
  const esperada = comparar(m, { ...m, humedad: 1360, granos_picados: 80 }, 400);
  if (c.descuentoSegunVendedor !== esperada.descuentoSegunVendedor || c.descuentoSegunComprador !== 150) {
    console.warn("⚠ la comparación no es la del guion (0 / 150 / 400)");
  }
  console.log(`\nListo. Verificación pública: ${(process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/+$/, "")}/verificar/${id}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
