import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  armarPayloadMuestra,
  canonico,
  hashAnalisisComprador,
  hashMuestra,
  sha256Hex,
  type FilaAnalisisComprador,
  type FilaMuestra,
} from "./hash";

const ACOPIO = "11111111-1111-1111-1111-111111111111";
const MOLINO = "22222222-2222-2222-2222-222222222222";

// Datos de la demo (SPEC-TECNICO.md §4.5)
const muestra: FilaMuestra = {
  id: "MUESTRA-0231",
  producto: "TRIGO",
  vendedor_org_id: ACOPIO,
  comprador_org_id: MOLINO,
  foto_sha256: "a".repeat(64),
  capturada_en: "2026-11-28T13:05:22.000Z",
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

const analisis: FilaAnalisisComprador = {
  muestra_id: "MUESTRA-0231",
  origen: "PROPIO",
  cargado_por_org: MOLINO,
  cargado_en: "2026-11-28T15:40:00.000Z",
  humedad: 1360,
  granos_picados: 80,
  granos_danados: 50,
  materias_extranas: 30,
  peso_hectolitrico: 7900,
  descuento_aplicado: 400,
};

describe("payload canónico de la muestra", () => {
  it("tiene exactamente este formato (CONGELADO)", () => {
    expect(canonico(armarPayloadMuestra(muestra))).toBe(
      '{"analisis":{"granos_danados":50,"granos_picados":40,"humedad":1350,"materias_extranas":30,"peso_hectolitrico":7900},' +
        '"capturada_en":"2026-11-28T13:05:22.000Z","comprador_org":"22222222-2222-2222-2222-222222222222",' +
        '"foto_sha256":"' + "a".repeat(64) + '","gps":{"lat":-33123456,"lon":-60123456,"precision_m":8},' +
        '"id":"MUESTRA-0231","peso_carga_kg":30000,"producto":"TRIGO","tipo":"MUESTRA","v":1,' +
        '"vendedor_org":"11111111-1111-1111-1111-111111111111"}',
    );
  });

  it("el hash es 0x + sha256 del JSON canónico", () => {
    const esperado = "0x" + createHash("sha256").update(canonico(armarPayloadMuestra(muestra))).digest("hex");
    expect(hashMuestra(muestra)).toBe(esperado);
    expect(hashMuestra(muestra)).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it("es determinístico", () => {
    expect(hashMuestra(muestra)).toBe(hashMuestra({ ...muestra }));
  });

  it("ignora columnas que no entran al hash (estado, tx, timestamps de la base)", () => {
    const filaDeLaBase = {
      ...muestra,
      estado: "EN_CONFLICTO",
      tx_registro: "0xabc",
      hash_registro: "0xdef",
      foto_path: "fotos/x.jpg",
      creado_en: "2026-11-28T13:06:00Z",
    };
    expect(hashMuestra(filaDeLaBase)).toBe(hashMuestra(muestra));
  });

  it("cambia si alguien altera un dato (demo: picados 0,40 → 0,20)", () => {
    expect(hashMuestra({ ...muestra, granos_picados: 20 })).not.toBe(hashMuestra(muestra));
  });

  it("cambia si se reemplaza la foto", () => {
    expect(hashMuestra({ ...muestra, foto_sha256: "b".repeat(64) })).not.toBe(hashMuestra(muestra));
  });

  it("sin comprador ni GPS usa null", () => {
    const p = armarPayloadMuestra({ ...muestra, comprador_org_id: null, gps_lat: null, gps_lon: null, gps_precision_m: null });
    expect(p.comprador_org).toBeNull();
    expect(p.gps).toBeNull();
  });

  it("rechaza decimales sin escalar (0.4 en lugar de 40)", () => {
    expect(() => hashMuestra({ ...muestra, granos_picados: 0.4 })).toThrow(/entero/);
  });
});

describe("payload del análisis del comprador", () => {
  it("es determinístico y distinto al de la muestra", () => {
    expect(hashAnalisisComprador(analisis)).toBe(hashAnalisisComprador({ ...analisis }));
    expect(hashAnalisisComprador(analisis)).not.toBe(hashMuestra(muestra));
  });

  it("cambia con el origen y con el descuento aplicado", () => {
    const base = hashAnalisisComprador(analisis);
    expect(hashAnalisisComprador({ ...analisis, origen: "DECLARADO_POR_VENDEDOR" })).not.toBe(base);
    expect(hashAnalisisComprador({ ...analisis, descuento_aplicado: 150 })).not.toBe(base);
  });

  it("rechaza un origen inválido", () => {
    expect(() => hashAnalisisComprador({ ...analisis, origen: "OTRO" as never })).toThrow();
  });
});

describe("sha256Hex", () => {
  it("vector conocido", () => {
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("acepta bytes (para la foto)", () => {
    expect(sha256Hex(new TextEncoder().encode("abc"))).toBe(sha256Hex("abc"));
  });
});
