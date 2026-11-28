import { describe, expect, it } from "vitest";
import { aEntero, aTexto, gpsAEntero, gpsAGrados } from "./numeros";

describe("aEntero", () => {
  it.each([
    ["0,40", 40],
    ["0.40", 40],
    ["0,4", 40],
    ["13,5", 1350],
    ["13,50", 1350],
    ["79", 7900],
    ["0", 0],
    [" 1,00 ", 100],
    ["0,405", 41], // redondeo mitad hacia arriba
    ["0,404", 40],
    ["4", 400], // 4 % de descuento = 400 bps
  ])("%s → %i", (entrada, esperado) => {
    expect(aEntero(entrada)).toBe(esperado);
  });

  it("acepta números de JS sin error de punto flotante", () => {
    expect(aEntero(0.4)).toBe(40);
    expect(aEntero(13.6)).toBe(1360);
    expect(aEntero(0.29)).toBe(29); // 0.29 * 100 = 28.999999999999996 en float
  });

  it.each(["", "abc", "-1", "1,2,3", "1.000,50", "1e3", ",5"])("rechaza %j", (entrada) => {
    expect(() => aEntero(entrada)).toThrow();
  });
});

describe("aTexto", () => {
  it.each([
    [40, "0,40"],
    [1350, "13,50"],
    [7900, "79,00"],
    [5, "0,05"],
    [0, "0,00"],
  ])("%i → %s", (entrada, esperado) => {
    expect(aTexto(entrada)).toBe(esperado);
  });

  it("ida y vuelta", () => {
    for (const s of ["0,40", "13,50", "79,00", "0,05"]) expect(aTexto(aEntero(s))).toBe(s);
  });

  it("rechaza no enteros", () => {
    expect(() => aTexto(0.4)).toThrow();
  });
});

describe("gps", () => {
  it("convierte a millonésimas y vuelve", () => {
    expect(gpsAEntero(-33.1234567)).toBe(-33123457);
    expect(gpsAGrados(-33123456)).toBeCloseTo(-33.123456, 6);
  });
});
