import { loadFixture } from "@nomicfoundation/hardhat-toolbox-viem/network-helpers";
import { expect } from "chai";
import hre from "hardhat";
import { keccak256, toHex, getAddress } from "viem";

// Casos obligatorios: SPEC-TECNICO.md §4.6
const ACOPIO = keccak256(toHex("11111111-1111-4111-8111-111111111111"));
const MOLINO = keccak256(toHex("22222222-2222-4222-8222-222222222222"));
const HASH_A = `0x${"aa".repeat(32)}` as const;
const HASH_B = `0x${"bb".repeat(32)}` as const;
const PROPIO = 0;

// §4.5
const ACOPIO_PARAMS = { humedad: 1350, granosPicados: 40, granosDanados: 50, materiasExtranas: 30, pesoHectolitrico: 7900 };
const MOLINO_PARAMS = { humedad: 1360, granosPicados: 80, granosDanados: 50, materiasExtranas: 30, pesoHectolitrico: 7900 };

async function desplegar() {
  const [operador, intruso] = await hre.viem.getWalletClients();
  const registry = await hre.viem.deployContract("TestigoRegistry", [operador.account.address]);
  const comoIntruso = await hre.viem.getContractAt("TestigoRegistry", registry.address, {
    client: { wallet: intruso },
  });
  return { registry, comoIntruso, operador, intruso };
}

describe("TestigoRegistry", () => {
  it("1. caso de la demo: 0 / 150 / 400, picados fuera de tolerancia y conflicto", async () => {
    const { registry } = await loadFixture(desplegar);

    await registry.write.registrarMuestra(["MUESTRA-0231", HASH_A, ACOPIO, MOLINO, ACOPIO_PARAMS]);

    const [segunVendedor] = await registry.read.calcularDescuento([ACOPIO_PARAMS]);
    const [segunComprador, porParametro] = await registry.read.calcularDescuento([MOLINO_PARAMS]);
    expect(segunVendedor).to.equal(0);
    expect(segunComprador).to.equal(150);
    expect(porParametro).to.deep.equal([0, 150, 0, 0, 0]);

    await registry.write.registrarAnalisisComprador(["MUESTRA-0231", HASH_B, MOLINO_PARAMS, 400, PROPIO]);

    const c = await registry.read.getComparacion(["MUESTRA-0231"]);
    expect(c.descuentoSegunVendedor).to.equal(0);
    expect(c.descuentoSegunComprador).to.equal(150);
    expect(c.descuentoAplicado).to.equal(400);
    expect(c.fueraTolerancia).to.equal(0b00010);
    expect(c.descuentoExcesivo).to.equal(true);
    expect(c.descuentoNoSustentado).to.equal(true);
    expect(c.conflicto).to.equal(true);

    const m = await registry.read.getMuestra(["MUESTRA-0231"]);
    expect(m.existe).to.equal(true);
    expect(m.hashRegistro).to.equal(HASH_A);
    expect(m.vendedorOrg).to.equal(ACOPIO);
    expect(m.compradorOrg).to.equal(MOLINO);
    expect(m.vendedor).to.deep.equal(ACOPIO_PARAMS);

    const a = await registry.read.getAnalisisComprador(["MUESTRA-0231"]);
    expect(a.existe).to.equal(true);
    expect(a.hashAnalisis).to.equal(HASH_B);
    expect(a.parametros).to.deep.equal(MOLINO_PARAMS);
    expect(a.descuentoAplicado).to.equal(400);
    expect(a.origen).to.equal(PROPIO);

    const conflictos = await registry.getEvents.ConflictoDetectado();
    expect(conflictos).to.have.lengthOf(1);
    expect(conflictos[0].args.descuentoExcesivo).to.equal(true);
    expect(conflictos[0].args.descuentoNoSustentado).to.equal(true);
  });

  it("2. registrar dos veces el mismo ID revierte con MUESTRA_DUPLICADA", async () => {
    const { registry } = await loadFixture(desplegar);
    await registry.write.registrarMuestra(["MUESTRA-0231", HASH_A, ACOPIO, MOLINO, ACOPIO_PARAMS]);
    await expect(
      registry.write.registrarMuestra(["MUESTRA-0231", HASH_B, ACOPIO, MOLINO, ACOPIO_PARAMS]),
    ).to.be.rejectedWith("MUESTRA_DUPLICADA");
  });

  it("3. una wallet sin OPERADOR_ROLE no puede escribir", async () => {
    const { registry, comoIntruso, intruso } = await loadFixture(desplegar);
    await expect(
      comoIntruso.write.registrarMuestra(["MUESTRA-0231", HASH_A, ACOPIO, MOLINO, ACOPIO_PARAMS]),
    ).to.be.rejectedWith("AccessControlUnauthorizedAccount");

    await registry.write.registrarMuestra(["MUESTRA-0231", HASH_A, ACOPIO, MOLINO, ACOPIO_PARAMS]);
    await expect(
      comoIntruso.write.registrarAnalisisComprador(["MUESTRA-0231", HASH_B, MOLINO_PARAMS, 400, PROPIO]),
    ).to.be.rejectedWith("AccessControlUnauthorizedAccount");
    await expect(comoIntruso.write.registrarExpediente(["MUESTRA-0231", HASH_B])).to.be.rejectedWith(
      "AccessControlUnauthorizedAccount",
    );

    const rol = await registry.read.OPERADOR_ROLE();
    expect(await registry.read.hasRole([rol, getAddress(intruso.account.address)])).to.equal(false);
  });

  it("4. peso hectolítrico 7700 → 2 pasos → 50 bps (menor es peor)", async () => {
    const { registry } = await loadFixture(desplegar);
    const [total, porParametro] = await registry.read.calcularDescuento([
      { ...ACOPIO_PARAMS, pesoHectolitrico: 7700 },
    ]);
    expect(porParametro[4]).to.equal(50);
    expect(total).to.equal(50);

    // Por encima de la base no descuenta.
    const [total2] = await registry.read.calcularDescuento([{ ...ACOPIO_PARAMS, pesoHectolitrico: 8100 }]);
    expect(total2).to.equal(0);
  });

  it("5. un segundo análisis del comprador revierte con ANALISIS_DUPLICADO", async () => {
    const { registry } = await loadFixture(desplegar);
    await expect(
      registry.write.registrarAnalisisComprador(["MUESTRA-9999", HASH_B, MOLINO_PARAMS, 400, PROPIO]),
    ).to.be.rejectedWith("MUESTRA_INEXISTENTE");

    await registry.write.registrarMuestra(["MUESTRA-0231", HASH_A, ACOPIO, MOLINO, ACOPIO_PARAMS]);
    await registry.write.registrarAnalisisComprador(["MUESTRA-0231", HASH_B, MOLINO_PARAMS, 400, PROPIO]);
    await expect(
      registry.write.registrarAnalisisComprador(["MUESTRA-0231", HASH_B, MOLINO_PARAMS, 400, PROPIO]),
    ).to.be.rejectedWith("ANALISIS_DUPLICADO");
  });

  it("6. verificarHash: true con el hash correcto, false con otro o con un ID inexistente", async () => {
    const { registry } = await loadFixture(desplegar);
    await registry.write.registrarMuestra(["MUESTRA-0231", HASH_A, ACOPIO, MOLINO, ACOPIO_PARAMS]);
    expect(await registry.read.verificarHash(["MUESTRA-0231", HASH_A])).to.equal(true);
    expect(await registry.read.verificarHash(["MUESTRA-0231", HASH_B])).to.equal(false);
    expect(await registry.read.verificarHash(["MUESTRA-0000", HASH_A])).to.equal(false);
  });
});
