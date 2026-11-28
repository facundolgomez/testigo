import { describe, expect, it } from "vitest";
import { normalizarId, parsearAnalisis, parsearDescuento, parsearFecha, parsearGps, parsearPeso } from "./entrada";
import { origenPara, esParte } from "./permisos";
import { hashMuestra, type FilaMuestra } from "./hash";
import type { MuestraRow, Usuario } from "./supabase";

const ACOPIO = "11111111-1111-4111-8111-111111111111";
const MOLINO = "22222222-2222-4222-8222-222222222222";

describe("entrada", () => {
  it("normaliza el ID", () => {
    expect(normalizarId(" muestra-0231 ")).toBe("MUESTRA-0231");
    expect(() => normalizarId("../x")).toThrow();
  });

  it("acepta texto con coma o enteros ×100, y rechaza decimales sueltos", () => {
    const a = parsearAnalisis({
      humedad: "13,50",
      granos_picados: "0,40",
      granos_danados: 50,
      materias_extranas: "0.3",
      peso_hectolitrico: "79",
    });
    expect(a).toEqual({ humedad: 1350, granos_picados: 40, granos_danados: 50, materias_extranas: 30, peso_hectolitrico: 7900 });
    expect(() => parsearAnalisis({ ...a, granos_picados: 0.4 })).toThrow(/entero ×100/);
    expect(() => parsearAnalisis({ ...a, humedad: undefined })).toThrow(/Falta/);
  });

  it("descuento: '4' → 400 bps", () => {
    expect(parsearDescuento("4")).toBe(400);
    expect(parsearDescuento("4,00")).toBe(400);
    expect(parsearDescuento(400)).toBe(400);
    expect(() => parsearDescuento("150")).toThrow();
  });

  it("peso, GPS y fecha", () => {
    expect(parsearPeso("30.000")).toBe(30000);
    expect(parsearGps({ lat: -33.123456, lon: -60.123456, precision_m: 8.4 })).toEqual({
      gps_lat: -33123456,
      gps_lon: -60123456,
      gps_precision_m: 8,
    });
    expect(parsearGps(null).gps_lat).toBeNull();
    expect(parsearFecha("2026-11-28T13:05:22Z")).toBe("2026-11-28T13:05:22.000Z");
  });
});

describe("permisos", () => {
  const usuario = (org: string, tipo: "ACOPIO" | "MOLINO"): Usuario => ({
    userId: "u",
    email: null,
    perfil: { user_id: "u", organizacion_id: org, nombre: "x" },
    organizacion: { id: org, nombre: "x", tipo },
  });
  const m = { vendedor_org_id: ACOPIO, comprador_org_id: MOLINO } as MuestraRow;

  it("molino comprador → PROPIO; vendedor → DECLARADO_POR_VENDEDOR; terceros → nada", () => {
    expect(origenPara(usuario(MOLINO, "MOLINO"), m)).toBe("PROPIO");
    expect(origenPara(usuario(ACOPIO, "ACOPIO"), m)).toBe("DECLARADO_POR_VENDEDOR");
    expect(origenPara(usuario("33333333-3333-4333-8333-333333333333", "MOLINO"), m)).toBeNull();
    expect(esParte(usuario("33333333-3333-4333-8333-333333333333", "ACOPIO"), m)).toBe(false);
  });
});

describe("sellar → leer de la base → recalcular (§5.2)", () => {
  it("el hash no cambia si la fila vuelve de la base con columnas extra", () => {
    const fila: FilaMuestra = {
      id: "MUESTRA-0231",
      producto: "TRIGO",
      vendedor_org_id: ACOPIO,
      comprador_org_id: MOLINO,
      foto_sha256: "ab".repeat(32),
      capturada_en: parsearFecha("2026-11-28T13:05:22Z"),
      ...parsearGps({ lat: -33.123456, lon: -60.123456, precision_m: 8 }),
      peso_carga_kg: 30000,
      ...parsearAnalisis({ humedad: "13,5", granos_picados: "0,40", granos_danados: "0,5", materias_extranas: "0,3", peso_hectolitrico: "79" }),
    };
    const alSellar = hashMuestra(fila);
    // Lo que devuelve Supabase: misma fila + columnas que no entran al hash.
    const deLaBase = JSON.parse(JSON.stringify({ ...fila, foto_path: "x", hash_registro: alSellar, estado: "SELLADA", tx_registro: "0x1" }));
    expect(hashMuestra(deLaBase)).toBe(alSellar);
    expect(hashMuestra({ ...deLaBase, granos_picados: 20 })).not.toBe(alSellar);
  });
});
