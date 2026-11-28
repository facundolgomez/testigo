/**
 * Prueba de punta a punta de lib/chain.ts contra una red (local o Amoy). No usa Supabase.
 *
 *   cd contracts && npx hardhat node                                  (otra terminal)
 *   cd contracts && npx hardhat run scripts/deploy.ts --network localhost
 *   cd app && npx tsx --env-file=.env.local scripts/probar-chain.ts
 *
 * Necesita RPC_URL, CHAIN_ID, CONTRACT_ADDRESS, OPERADOR_PRIVATE_KEY (y EXPLORER_URL opcional).
 */
import { ApiError } from "../src/lib/errores";
import { hashAnalisisComprador, hashMuestra, type FilaMuestra } from "../src/lib/hash";
import * as chain from "../src/lib/chain";

const ACOPIO = "11111111-1111-4111-8111-111111111111";
const MOLINO = "22222222-2222-4222-8222-222222222222";

function ok(cond: boolean, msg: string) {
  if (!cond) throw new Error(`FALLÓ: ${msg}`);
  console.log(`  ✔ ${msg}`);
}

async function main() {
  console.log("Conexión:", chain.infoChain());
  const id = `PRUEBA-${Date.now()}`;

  const fila: FilaMuestra = {
    id,
    producto: "TRIGO",
    vendedor_org_id: ACOPIO,
    comprador_org_id: MOLINO,
    foto_sha256: "ab".repeat(32),
    capturada_en: new Date().toISOString(),
    gps_lat: -33123456,
    gps_lon: -60123456,
    gps_precision_m: 8,
    peso_carga_kg: 30000,
    humedad: 1350,
    granos_picados: 40,
    granos_danados: 50,
    materias_extranas: 30,
    peso_hectolitrico: 7900,
  };
  const hash = hashMuestra(fila);

  const t0 = Date.now();
  const { txHash } = await chain.registrarMuestra(id, hash, ACOPIO, MOLINO, fila);
  console.log(`registrarMuestra ${id} → ${chain.txUrl(txHash)} (${Date.now() - t0} ms)`);

  ok(await chain.verificarHash(id, hash), "verificarHash da true con el hash correcto");
  const alterada = hashMuestra({ ...fila, granos_picados: 20 });
  ok(!(await chain.verificarHash(id, alterada)), "verificarHash da false con granos_picados 40 → 20");
  ok(!(await chain.verificarHash(`${id}-X`, hash)), "verificarHash da false para un ID inexistente");

  const m = await chain.getMuestra(id);
  ok(m.existe && m.hashRegistro === hash && m.vendedor.granos_picados === 40, "getMuestra devuelve lo sellado");
  ok(m.vendedorOrg === chain.orgABytes32(ACOPIO), "vendedorOrg = keccak256(uuid)");

  try {
    await chain.registrarMuestra(id, hash, ACOPIO, MOLINO, fila);
    ok(false, "el duplicado tendría que fallar");
  } catch (e) {
    ok(e instanceof ApiError && e.codigo === "MUESTRA_DUPLICADA", "duplicado → ApiError MUESTRA_DUPLICADA");
  }

  const analisis = {
    muestra_id: id,
    origen: "PROPIO" as const,
    cargado_por_org: MOLINO,
    cargado_en: new Date().toISOString(),
    humedad: 1360,
    granos_picados: 80,
    granos_danados: 50,
    materias_extranas: 30,
    peso_hectolitrico: 7900,
    descuento_aplicado: 400,
  };
  const t1 = Date.now();
  const r = await chain.registrarAnalisisComprador(id, hashAnalisisComprador(analisis), analisis, 400, "PROPIO");
  console.log(`registrarAnalisisComprador → ${chain.txUrl(r.txHash)} (${Date.now() - t1} ms)`);

  const c = await chain.getComparacion(id);
  console.log("getComparacion:", c);
  ok(
    c.descuentoSegunVendedor === 0 && c.descuentoSegunComprador === 150 && c.descuentoAplicado === 400,
    "comparación 0 / 150 / 400",
  );
  ok(c.fueraTolerancia === 0b00010 && c.descuentoExcesivo && c.descuentoNoSustentado && c.conflicto, "conflicto");

  const a = await chain.getAnalisisComprador(id);
  ok(a.existe && a.origen === "PROPIO" && a.parametros.granos_picados === 80, "getAnalisisComprador");

  try {
    await chain.registrarAnalisisComprador(id, hashAnalisisComprador(analisis), analisis, 400, "PROPIO");
    ok(false, "el segundo análisis tendría que fallar");
  } catch (e) {
    ok(e instanceof ApiError && e.codigo === "ANALISIS_DUPLICADO", "segundo análisis → ANALISIS_DUPLICADO");
  }

  console.log("\nTodo OK ✅");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
