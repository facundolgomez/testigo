<p align="center">
  <img src="app/public/logo.png" alt="Testigo" width="120" />
</p>

<h1 align="center">Testigo</h1>

<p align="center">
  <b>Hoy, el que compra decide cuánto vale tu grano.<br/>Con Testigo, lo decide una prueba que nadie puede cambiar.</b>
</p>

<p align="center">
  Hackatón del agro · Track Finanzas · MVP: trigo, tramo acopio → molino
</p>

---

## 🔗 Links para el jurado

| | |
|---|---|
| **App en vivo** | [testigo-app.vercel.app](https://testigo-app.vercel.app) |
| **Smart contract (Polygon Amoy)** | [`0x481c5f64685ae8ce2987f1e9e076a2e50ec22094`](https://amoy.polygonscan.com/address/0x481c5f64685ae8ce2987f1e9e076a2e50ec22094) |
| **Verificación pública de una muestra** | [testigo-app.vercel.app/verificar/MUESTRA-0230](https://testigo-app.vercel.app/verificar/MUESTRA-0230) (sin login) |

### Probarlo en 1 minuto

1. Entrá a la app → **Probar la demo** → tocá **🌾 Soy el acopio** (no hace falta contraseña).
2. **🖨️ Imprimir precintos QR** → generá 1 precinto → **＋ Registrar muestra** → tipeá el ID del precinto, subí una foto, cargá el análisis (ej. granos picados `0,40`) → **🔒 Sellar**.
3. En otra pestaña o celular: **🏭 Soy el molino** → **📷 Escanear QR** (o tipeá el ID) → vas a ver **✅ Verificado**.
4. **Cargar mi análisis** (ej. picados `0,80`) y descuento aplicado `4` → la comparación muestra **0 % / 1,5 % / 4 %** y **⚠️ conflicto**.
5. Volvé a la ficha de la muestra → **Modo demo → Alterar dato** → aparece **❌ Alterado**. **Restaurar** → ✅ de nuevo.

---

## El problema

En la comercialización de granos, cuando la mercadería llega a destino, **el comprador toma la muestra, hace el análisis y aplica el descuento**. El vendedor recibe la liquidación con el descuento ya aplicado y **no tiene una prueba propia confiable** de cómo salió el grano: una planilla o una foto de WhatsApp se pueden discutir. Con la cláusula *“análisis molino”*, ni siquiera puede pedir un análisis independiente.

> Un acopio despacha trigo con **0,40 %** de granos picados. El molino dice **0,80 %** y le descuenta un **4 %**. ¿Quién tiene razón? Hoy, el que compra: mide él, calcula él y decide él.

## La solución, en 3 pasos

| | | |
|---|---|---|
| 🔒 **Sella** | **Acopio**, en la carga | Cierra la muestra con un precinto con QR, le saca una foto (con fecha, hora y GPS) y carga su análisis. La **huella digital** de todo queda en blockchain. |
| ✅ **Verifica** | **Molino**, al recibir | Escanea el QR y ve *Verificado*: nadie tocó el registro. Carga su análisis y el descuento que aplica. |
| ⚖️ **Compara** | **Smart contract** | Compara parámetro por parámetro con la **tabla de descuentos pública**, calcula el descuento según cada análisis y marca si el aplicado es mayor al que corresponde. Si hay conflicto, el acopio genera un **expediente** para la Cámara Arbitral. |

### Qué detecta el contrato

| Chequeo | Ejemplo de la demo |
|---|---|
| **Descuento excesivo**: el aplicado supera lo que justifica el *propio* análisis del comprador | 4 % > 1,5 % |
| **Descuento no sustentado**: el aplicado supera lo que surge de la muestra sellada en origen | 4 % > 0 % |
| **Diferencia fuera de tolerancia** entre los dos análisis, por parámetro | picados: 0,40 vs 0,80 (tolerancia 0,10) |

> El contrato **no decide quién tiene razón** sobre el grano: deja asentados los dos análisis y la cuenta con reglas que nadie puede cambiar. La verdad física la da el **re-análisis de la muestra lacrada** en la Cámara Arbitral.

### Principios de diseño

- **Cero cripto para el usuario**: mail y contraseña. Nadie ve wallets, hashes ni gas (los paga Testigo).
- **Sirve con un solo lado**: si el comprador no usa Testigo, el vendedor carga el análisis de la liquidación (queda marcado como *declarado*).
- **Solo calidad, no precio**: el precio se pacta en el contrato de compraventa.
- **Reglas transparentes**: la tabla de descuentos vive en el contrato, igual para ambas partes.
- **Lo físico manda**: la blockchain prueba que el registro no cambió; el precinto y el re-análisis prueban que el grano es el que es.

---

## Arquitectura

```mermaid
flowchart LR
    U[Celular / PC<br/>Next.js PWA] -->|/api| API[API Routes<br/>Next.js en Vercel]
    API -->|fotos, datos, usuarios| SB[(Supabase<br/>Postgres + Auth + Storage)]
    API -->|viem · firma la wallet operador| RPC[RPC]
    RPC --> SC[(TestigoRegistry<br/>Polygon Amoy)]
    J[Jurado / árbitro] -->|explorador público| SC
```

| Capa | Tecnología |
|---|---|
| Smart contract | Solidity 0.8.24 · OpenZeppelin `AccessControl` · Hardhat (tests + deploy) |
| Red | Polygon **Amoy** (testnet, chainId 80002) |
| Frontend + backend | Next.js 15 (App Router, API Routes) · TypeScript · Tailwind |
| Conexión a la cadena | viem |
| Base de datos, auth y fotos | Supabase |
| Hash canónico | JSON canónico RFC 8785 (`canonicalize`) + SHA-256 |
| QR | `qrcode` (generar precintos) · `html5-qrcode` (escanear) |
| Deploy | Vercel |

### Qué va on-chain y qué no

| On-chain (público, inmutable) | Off-chain (Supabase) |
|---|---|
| ID de la muestra, **hash** del registro completo, timestamp del bloque | Foto, GPS, fecha del dispositivo, peso de la carga |
| Los 5 parámetros de cada análisis y el descuento aplicado | Usuarios, mails, nombres de las empresas |
| Comparación y flags de conflicto | — |
| Tabla de descuentos (`TRIGO-SIMPL-v1`) | — |

La foto y los datos off-chain **entran en el hash**: si alguien cambia un solo dato en la base, la verificación da **❌ Alterado**. En la cadena no hay nombres, CUIT ni precios.

### Cómo se verifica una muestra

```
hash = SHA-256( JSON canónico de: ID, foto (su SHA-256), fecha, GPS, peso, análisis, vendedor )
```

Al sellar, ese hash queda en el contrato. Al verificar, la app lo **recalcula** con los datos guardados y lo compara con `verificarHash(id, hash)` del contrato: coincide → ✅, no coincide → ❌.

---

## Smart contract: `TestigoRegistry`

Código: [`contracts/contracts/TestigoRegistry.sol`](contracts/contracts/TestigoRegistry.sol)

| Función | Qué hace |
|---|---|
| `registrarMuestra(id, hash, vendedor, comprador, parámetros)` | Sella la muestra. Rechaza IDs repetidos (un precinto = un registro). |
| `registrarAnalisisComprador(id, hash, parámetros, descuentoAplicado, origen)` | Registra el análisis del comprador y **compara en la misma transacción**. Una sola vez por muestra. |
| `calcularDescuento(parámetros)` | `view` — cualquiera puede reproducir el cálculo. |
| `getMuestra` · `getAnalisisComprador` · `getComparacion` · `verificarHash` | Lectura pública. |
| Eventos | `MuestraRegistrada`, `AnalisisCompradorRegistrado`, `ComparacionRealizada`, `ConflictoDetectado` |

- **Sin funciones de edición ni borrado**: nadie —ni Testigo— puede modificar un registro.
- Números en enteros ×100 (0,40 % → `40`; 4 % → `400` basis points).
- En el MVP una wallet *operador* firma y paga el gas por todos (custodial); en el roadmap, una wallet por organización o *paymaster*.

### Tabla de descuentos `TRIGO-SIMPL-v1`

> ⚠️ **Tabla ilustrativa — a validar con la norma oficial.** Valores elegidos para la demo. La tabla es configurable: la norma oficial se carga como una nueva versión.

| Parámetro | Sin descuento hasta | Escalón | Descuento por escalón | Tolerancia |
|---|---|---|---|---|
| Humedad | 14,00 % | 0,10 | 0,15 % | 0,20 |
| Granos picados | 0,50 % | 0,10 | 0,50 % | 0,10 |
| Granos dañados | 1,00 % | 0,10 | 0,10 % | 0,20 |
| Materias extrañas | 0,75 % | 0,10 | 0,10 % | 0,10 |
| Peso hectolítrico | ≥ 78,00 kg/hl | 0,50 | 0,25 % | 0,50 |

---

## Qué garantiza y qué no

| ✅ Garantiza | ❌ No garantiza (y cómo se cubre) |
|---|---|
| Que el registro **no cambió** desde que se selló | Que el dato cargado sea verdadero → **muestra lacrada + re-análisis** en la Cámara Arbitral: quien mintió queda expuesto con su firma |
| **Cuándo** se registró (timestamp del bloque) | Que la muestra represente la carga → procedimiento de muestreo + foto con QR, hora y GPS |
| **Quién** lo registró | Que la tabla sea la oficial → la del MVP **no lo es**, es configurable |
| Que el descuento sigue **reglas públicas** e iguales para ambos | Que el árbitro acepte la prueba → se pacta en el contrato de compraventa |

---

## Estructura del repo

```
testigo/
├── SPEC.md            # especificación de producto (problema, flujo, preguntas del jurado)
├── SPEC-TECNICO.md    # spec técnico del MVP
├── BACKLOG.md         # tareas de la hackatón
├── contracts/         # Hardhat: TestigoRegistry.sol, tests y deploy
├── app/               # Next.js: pantallas + API + integración con la cadena
│   ├── src/app/       # páginas y /api
│   ├── src/lib/       # hash canónico, chain.ts (viem), descuentos, supabase
│   └── scripts/       # probar-api, seed-demo, crear-usuarios-demo
└── supabase/          # schema.sql y seed.sql
```

## Correrlo localmente

Requisitos: Node 22+, un proyecto de Supabase y (para la red pública) una wallet de testnet con POL de un faucet.

```bash
# 1. Contrato
cd contracts
npm install
npx hardhat test                                   # 6 tests del contrato
npx hardhat node                                   # red local (en otra terminal)
npx hardhat run scripts/deploy.ts --network localhost

# 2. Base de datos: correr supabase/schema.sql y supabase/seed.sql en el SQL Editor de Supabase

# 3. App
cd ../app
cp .env.example .env.local                         # completar Supabase, RPC_URL, CONTRACT_ADDRESS, OPERADOR_PRIVATE_KEY
npm install
node --env-file=.env.local scripts/crear-usuarios-demo.mjs
npm run dev                                        # http://localhost:3000
```

### Tests

| Comando | Qué prueba |
|---|---|
| `cd contracts && npx hardhat test` | Contrato: caso de la demo (0 / 150 / 400 bps + conflicto), ID duplicado, permisos, peso hectolítrico “menor es peor”, análisis duplicado, `verificarHash` |
| `cd app && npm test` | 50 tests: hash canónico (formato congelado), conversión de números, cálculo de descuentos |
| `cd app && npm run probar-api` | 29 chequeos end-to-end contra la red real: sellar, verificar, alterar/restaurar, análisis del molino, comparación, permisos |

---

## Roadmap

- **Tablas oficiales** validadas por grano (trigo, maíz, soja, girasol…) y tramos productor → acopio → puerto.
- **Integración con laboratorios y equipos de medición** para que el análisis llegue firmado, sin carga manual.
- **Wallets por organización / paymaster** para eliminar la custodia de claves.
- **Arbitraje integrado**: la Cámara recibe el expediente en la app y registra el re-análisis on-chain.
- **Ranking de compradores y vendedores** según el historial de diferencias.
- **Otros productos** con el mismo patrón: leche, hacienda, miel, frutas.
- **Mainnet L2**, modo offline y firma del transportista.

Más detalle en [SPEC.md](SPEC.md) (incluye las [preguntas probables del jurado](SPEC.md#16-preguntas-probables-del-jurado) con sus respuestas).
