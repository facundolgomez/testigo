/**
 * Lo ÚNICO de la app que toca blockchain (SPEC-TECNICO.md §7.1). Solo servidor.
 *
 * Variables de entorno: RPC_URL, CHAIN_ID, CONTRACT_ADDRESS, OPERADOR_PRIVATE_KEY, EXPLORER_URL.
 * Hay una sola wallet operador: las escrituras van en serie (ver `enSerie`).
 */
import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  keccak256,
  parseGwei,
  toHex,
  type Abi,
  type Address,
  type Hex,
  type PublicClient,
  type WalletClient,
} from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import abiJson from "@/abi/TestigoRegistry.json";
import { ApiError } from "./errores";
import type { Comparacion } from "./descuentos";

export const abi = abiJson as Abi;

export type Origen = "PROPIO" | "DECLARADO_POR_VENDEDOR";
const ORIGEN_A_ENUM: Record<Origen, number> = { PROPIO: 0, DECLARADO_POR_VENDEDOR: 1 };
const ENUM_A_ORIGEN: Origen[] = ["PROPIO", "DECLARADO_POR_VENDEDOR"];

/** Columnas de análisis, como están en la base (enteros ×100). */
export interface ParametrosFila {
  humedad: number;
  granos_picados: number;
  granos_danados: number;
  materias_extranas: number;
  peso_hectolitrico: number;
}

/** Struct `Parametros` del contrato. */
export interface ParametrosChain {
  humedad: number;
  granosPicados: number;
  granosDanados: number;
  materiasExtranas: number;
  pesoHectolitrico: number;
}

export interface MuestraChain {
  hashRegistro: Hex;
  vendedorOrg: Hex;
  compradorOrg: Hex;
  timestamp: number;
  vendedor: ParametrosFila;
  existe: boolean;
}

export interface AnalisisChain {
  hashAnalisis: Hex;
  parametros: ParametrosFila;
  descuentoAplicado: number;
  origen: Origen;
  timestamp: number;
  existe: boolean;
}

const BYTES32_CERO = `0x${"0".repeat(64)}` as Hex;

// ---------------------------------------------------------------- configuración

function env(nombre: string): string {
  const v = process.env[nombre];
  if (!v) throw new ApiError(500, "CONFIG_CHAIN", `Falta la variable de entorno ${nombre}`);
  return v;
}

interface Conexion {
  publico: PublicClient;
  wallet: WalletClient;
  cuenta: PrivateKeyAccount;
  direccion: Address;
  chainId: number;
}

let conexion: Conexion | null = null;

function conectar(): Conexion {
  if (conexion) return conexion;
  const rpc = env("RPC_URL");
  const chainId = Number(env("CHAIN_ID"));
  const direccion = env("CONTRACT_ADDRESS") as Address;
  let clave = env("OPERADOR_PRIVATE_KEY").trim();
  if (!clave.startsWith("0x")) clave = `0x${clave}`;

  const chain = defineChain({
    id: chainId,
    name: `chain-${chainId}`,
    nativeCurrency: { name: "Nativo", symbol: chainId === 80002 ? "POL" : "ETH", decimals: 18 },
    rpcUrls: { default: { http: [rpc] } },
  });
  const transport = http(rpc, { timeout: 30_000, retryCount: 2 });
  const cuenta = privateKeyToAccount(clave as Hex);
  conexion = {
    publico: createPublicClient({ chain, transport }) as PublicClient,
    wallet: createWalletClient({ chain, transport, account: cuenta }),
    cuenta,
    direccion,
    chainId,
  };
  return conexion;
}

/** Para mostrar en logs/diagnóstico. Nunca devuelve la clave. */
export function infoChain() {
  const c = conectar();
  return { chainId: c.chainId, contrato: c.direccion, operador: c.cuenta.address };
}

// ---------------------------------------------------------------- helpers

/** keccak256(uuid de la organización). Así on-chain no aparece el nombre ni el CUIT. */
export function orgABytes32(uuid: string | null): Hex {
  return uuid ? keccak256(toHex(uuid)) : BYTES32_CERO;
}

export function aParametrosChain(p: ParametrosFila): ParametrosChain {
  const v = (n: string, x: number) => {
    if (!Number.isInteger(x) || x < 0 || x > 65535) {
      throw new ApiError(400, "VALOR_INVALIDO", `"${n}" tiene que ser un entero entre 0 y 65535 (escalado ×100)`);
    }
    return x;
  };
  return {
    humedad: v("humedad", p.humedad),
    granosPicados: v("granos_picados", p.granos_picados),
    granosDanados: v("granos_danados", p.granos_danados),
    materiasExtranas: v("materias_extranas", p.materias_extranas),
    pesoHectolitrico: v("peso_hectolitrico", p.peso_hectolitrico),
  };
}

function deParametrosChain(p: ParametrosChain): ParametrosFila {
  return {
    humedad: Number(p.humedad),
    granos_picados: Number(p.granosPicados),
    granos_danados: Number(p.granosDanados),
    materias_extranas: Number(p.materiasExtranas),
    peso_hectolitrico: Number(p.pesoHectolitrico),
  };
}

export function txUrl(txHash: string): string {
  const base = (process.env.EXPLORER_URL ?? "").replace(/\/+$/, "");
  return base ? `${base}/tx/${txHash}` : txHash;
}

export function contratoUrl(): string | null {
  const base = (process.env.EXPLORER_URL ?? "").replace(/\/+$/, "");
  const dir = process.env.CONTRACT_ADDRESS;
  return base && dir ? `${base}/address/${dir}` : null;
}

/** Códigos de revert del contrato que se pasan tal cual a la API. */
const REVERTS: Record<string, { status: number; mensaje: string }> = {
  MUESTRA_DUPLICADA: { status: 409, mensaje: "Esa muestra ya está sellada en la blockchain" },
  MUESTRA_INEXISTENTE: { status: 404, mensaje: "La muestra no está registrada en la blockchain" },
  ANALISIS_DUPLICADO: { status: 409, mensaje: "La muestra ya tiene un análisis del comprador" },
  DESCUENTO_FUERA_DE_RANGO: { status: 400, mensaje: "El descuento calculado se fue de rango" },
  AccessControlUnauthorizedAccount: {
    status: 500,
    mensaje: "La wallet operador no tiene OPERADOR_ROLE en el contrato",
  },
};

function traducirError(e: unknown, txHash?: Hex): never {
  if (e instanceof ApiError) throw e;
  if (e instanceof BaseError) {
    const revert = e.walk((x) => x instanceof ContractFunctionRevertedError);
    let codigo: string | undefined;
    if (revert instanceof ContractFunctionRevertedError) {
      codigo = revert.reason ?? revert.data?.errorName;
    }
    codigo ??= Object.keys(REVERTS).find((k) => e.message.includes(k));
    if (codigo && REVERTS[codigo]) {
      throw new ApiError(REVERTS[codigo].status, codigo, REVERTS[codigo].mensaje);
    }
    if (/insufficient funds/i.test(e.message)) {
      throw new ApiError(503, "SIN_FONDOS", "La wallet operador se quedó sin saldo para pagar el gas (cargar el faucet)");
    }
    throw new ApiError(502, "ERROR_BLOCKCHAIN", e.shortMessage || e.message, txHash ? { tx_hash: txHash } : undefined);
  }
  throw e;
}

// Una sola wallet → un solo envío a la vez (evita choques de nonce dentro de la misma instancia).
let cola: Promise<unknown> = Promise.resolve();
function enSerie<T>(fn: () => Promise<T>): Promise<T> {
  const siguiente = cola.then(fn, fn);
  cola = siguiente.catch(() => undefined);
  return siguiente;
}

/** En Amoy el RPC suele estimar una propina por debajo del mínimo (25 gwei) y la tx queda colgada. */
async function comisiones(c: Conexion) {
  if (c.chainId !== 80002) return {};
  // Y algunos RPC públicos (publicnode) sugieren propinas absurdas (200+ gwei con base de 30).
  // Usamos propina fija de 30 gwei y tope = 2 × base + propina: entra rápido y cuesta ~10× menos.
  const bloque = await c.publico.getBlock();
  const base = bloque.baseFeePerGas ?? parseGwei("30");
  const propina = parseGwei("30");
  return { maxPriorityFeePerGas: propina, maxFeePerGas: base * BigInt(2) + propina };
}

async function escribir(functionName: string, args: unknown[]): Promise<{ txHash: Hex; bloque: number }> {
  return enSerie(async () => {
    const c = conectar();
    let txHash: Hex | undefined;
    try {
      // simulate primero: si va a revertir, se sabe el motivo sin gastar gas.
      const { request } = await c.publico.simulateContract({
        address: c.direccion,
        abi,
        functionName,
        args,
        account: c.cuenta,
      });
      // Las comisiones van SOLO en el envío: en la simulación (eth_call sin límite de gas)
      // el nodo asume el gas de un bloque entero × maxFee y responde "insufficient funds".
      txHash = await c.wallet.writeContract({ ...request, ...(await comisiones(c)) } as typeof request);
      const recibo = await c.publico.waitForTransactionReceipt({ hash: txHash, timeout: 50_000 });
      if (recibo.status !== "success") {
        throw new ApiError(502, "TX_REVERTIDA", "La transacción se minó pero revirtió", { tx_hash: txHash });
      }
      return { txHash, bloque: Number(recibo.blockNumber) };
    } catch (e) {
      traducirError(e, txHash);
    }
  });
}

async function leer<T>(functionName: string, args: unknown[]): Promise<T> {
  const c = conectar();
  try {
    return (await c.publico.readContract({ address: c.direccion, abi, functionName, args })) as T;
  } catch (e) {
    traducirError(e);
  }
}

// ---------------------------------------------------------------- API de §7.1

export async function registrarMuestra(
  id: string,
  hashRegistro: Hex,
  vendedorOrgUuid: string,
  compradorOrgUuid: string | null,
  params: ParametrosFila,
): Promise<{ txHash: Hex; bloque: number }> {
  return escribir("registrarMuestra", [
    id,
    hashRegistro,
    orgABytes32(vendedorOrgUuid),
    orgABytes32(compradorOrgUuid),
    aParametrosChain(params),
  ]);
}

export async function registrarAnalisisComprador(
  id: string,
  hash: Hex,
  params: ParametrosFila,
  descuentoAplicado: number,
  origen: Origen,
): Promise<{ txHash: Hex; bloque: number }> {
  if (!Number.isInteger(descuentoAplicado) || descuentoAplicado < 0 || descuentoAplicado > 10000) {
    throw new ApiError(400, "VALOR_INVALIDO", "descuento_aplicado tiene que ser un entero entre 0 y 10000 (bps)");
  }
  return escribir("registrarAnalisisComprador", [
    id,
    hash,
    aParametrosChain(params),
    descuentoAplicado,
    ORIGEN_A_ENUM[origen],
  ]);
}

export async function verificarHash(id: string, hash: Hex): Promise<boolean> {
  return leer<boolean>("verificarHash", [id, hash]);
}

export async function getComparacion(id: string): Promise<Comparacion> {
  const c = await leer<Comparacion>("getComparacion", [id]);
  return {
    descuentoSegunVendedor: Number(c.descuentoSegunVendedor),
    descuentoSegunComprador: Number(c.descuentoSegunComprador),
    descuentoAplicado: Number(c.descuentoAplicado),
    fueraTolerancia: Number(c.fueraTolerancia),
    descuentoExcesivo: c.descuentoExcesivo,
    descuentoNoSustentado: c.descuentoNoSustentado,
    conflicto: c.conflicto,
  };
}

export async function getMuestra(id: string): Promise<MuestraChain> {
  const m = await leer<{
    hashRegistro: Hex;
    vendedorOrg: Hex;
    compradorOrg: Hex;
    timestamp: bigint;
    vendedor: ParametrosChain;
    existe: boolean;
  }>("getMuestra", [id]);
  return { ...m, timestamp: Number(m.timestamp), vendedor: deParametrosChain(m.vendedor) };
}

export async function getAnalisisComprador(id: string): Promise<AnalisisChain> {
  const a = await leer<{
    hashAnalisis: Hex;
    parametros: ParametrosChain;
    descuentoAplicado: number;
    origen: number;
    timestamp: bigint;
    existe: boolean;
  }>("getAnalisisComprador", [id]);
  return {
    hashAnalisis: a.hashAnalisis,
    parametros: deParametrosChain(a.parametros),
    descuentoAplicado: Number(a.descuentoAplicado),
    origen: ENUM_A_ORIGEN[Number(a.origen)] ?? "PROPIO",
    timestamp: Number(a.timestamp),
    existe: a.existe,
  };
}
