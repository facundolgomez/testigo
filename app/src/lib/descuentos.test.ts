import { describe, expect, it } from "vitest";
import { calcularDescuento, comparar, parametrosFueraTolerancia, descuentoParametro, bpsATexto } from "./descuentos";

// SPEC-TECNICO.md §4.5 — tiene que dar exactamente lo mismo que el contrato.
const acopio = { humedad: 1350, granos_picados: 40, granos_danados: 50, materias_extranas: 30, peso_hectolitrico: 7900 };
const molino = { humedad: 1360, granos_picados: 80, granos_danados: 50, materias_extranas: 30, peso_hectolitrico: 7900 };

describe("descuentos (copia del contrato)", () => {
  it("caso de la demo: 0 / 150 / 400, picados fuera de tolerancia y conflicto", () => {
    expect(calcularDescuento(acopio).total).toBe(0);
    expect(calcularDescuento(molino).total).toBe(150);
    expect(calcularDescuento(molino).porParametro.granos_picados).toBe(150);

    const c = comparar(acopio, molino, 400);
    expect(c).toEqual({
      descuentoSegunVendedor: 0,
      descuentoSegunComprador: 150,
      descuentoAplicado: 400,
      fueraTolerancia: 0b00010,
      descuentoExcesivo: true,
      descuentoNoSustentado: true,
      conflicto: true,
    });
    expect(parametrosFueraTolerancia(c.fueraTolerancia)).toEqual(["granos_picados"]);
  });

  it("peso hectolítrico 7700 → 2 pasos → 50 bps (menor es peor)", () => {
    expect(descuentoParametro("peso_hectolitrico", 7700)).toBe(50);
    expect(descuentoParametro("peso_hectolitrico", 8100)).toBe(0);
  });

  it("sin diferencias y descuento sustentado → sin conflicto", () => {
    const c = comparar(molino, molino, 150);
    expect(c.conflicto).toBe(false);
  });

  it("formatea bps", () => {
    expect(bpsATexto(400)).toBe("4,00 %");
    expect(bpsATexto(150)).toBe("1,50 %");
  });
});
