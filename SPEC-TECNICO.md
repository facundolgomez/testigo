# Testigo — Spec técnico del MVP (hackatón)

| Campo | Valor |
|---|---|
| Versión | 0.2 — MVP recortado para entregar hoy |
| Fecha | 28/11/2026 |
| Entrega | 18:00 |
| Equipo | 3 personas: **A** (blockchain + backend, con Claude), **B** (frontend), **C** (pitch, demo y QA) |
| Documento de producto | [SPEC.md](SPEC.md). Este documento **lo reemplaza en lo técnico** donde haya diferencias. |
| Ruta de trabajo | [BACKLOG.md](BACKLOG.md) |

---

## 1. Qué cambia respecto de SPEC.md

| SPEC.md | MVP de hoy | Por qué |
|---|---|---|
| Una wallet custodial por organización | **Una sola wallet "operador"** firma todas las transacciones. La organización se registra on-chain como un identificador (`bytes32`). | Hay que fondear una sola wallet, y no hace falta KMS ni manejar claves por organización. |
| `publicarTabla` con versiones | La tabla `TRIGO-SIMPL-v1` queda **fija en el contrato**, cargada en el constructor. | Menos código y menos tests. El versionado pasa al roadmap. |
| `compararAnalisis` en una transacción aparte | Se ejecuta **dentro de** `registrarAnalisisComprador`. | Una transacción en lugar de dos: la mitad de espera en la demo. |
| `getMuestra` devuelve todo | Se parte en `getMuestra`, `getAnalisisComprador` y `getComparacion`. | Evita el error "stack too deep" de Solidity. |
| Registro con invitaciones | **Supabase Auth** con mail y contraseña y **dos usuarios de demo** precargados. | Login resuelto sin código propio. |
| Lotes de QR en PDF | Dos QR impresos: `MUESTRA-0231` (en vivo) y `MUESTRA-0230` (respaldo). | El QR de la demo es lo único que hace falta. |
| Indexador de eventos, KMS, IPFS | **Fuera.** | Tiempo. |
| Expediente PDF anclado on-chain | **Stretch.** Si no llega, es una página imprimible (`window.print()`). | Tiempo. |
| Ejemplo de alteración: 0,40 → 0,90 o 0,20 (inconsistente) | **0,40 → 0,20.** | Queda unificado con el guion de la demo. |

Lo que **no se toca**: sellar, verificar ✅, alterar ❌, comparar 0 % / 1,5 % / 4 % y la página pública de verificación.

---

## 2. Stack (todo gratis)

| Capa | Tecnología | Plan gratis |
|---|---|---|
| Contrato | Solidity 0.8.24 + **Hardhat** (toolbox con viem) + OpenZeppelin `AccessControl` | Open source |
| Red de desarrollo | Red local de Hardhat (`npx hardhat node`) | Gratis, con fondos falsos ilimitados |
| Red de la demo | **Polygon Amoy** (chainId `80002`). Respaldo: Base Sepolia (`84532`). | Testnet, POL de prueba sacado de un faucet |
| RPC | `https://rpc-amoy.polygon.technology`, o Alchemy (plan gratis) si el público anda lento | Gratis |
| Explorador | amoy.polygonscan.com, con verificación del contrato mediante una API key de Etherscan | Gratis |
| App | **Next.js** (App Router) + TypeScript + Tailwind (+ shadcn/ui opcional) | — |
| Backend | **API Routes de Next.js**, en el mismo proyecto | — |
| Conexión con la cadena | **viem** | Open source |
| Base de datos, auth y archivos | **Supabase**: Postgres, Auth y Storage | Free tier |
| Deploy | **Vercel** (Hobby) | Gratis |
| Hash canónico | `canonicalize` (RFC 8785) + `crypto` de Node (SHA-256) | npm |
| QR | `qrcode` (para generar) + `html5-qrcode` (para escanear) | npm |

---

## 3. Arquitectura

```
Celular / PC  (Next.js PWA en Vercel)
   │  fetch /api/...
   ▼
API Routes (Vercel, runtime Node)
   ├── lib/hash.ts      → arma el payload canónico y calcula el SHA-256
   ├── lib/chain.ts     → viem: firma con OPERADOR_PRIVATE_KEY y lee el contrato
   ├── lib/supabase.ts  → cliente con service role (solo en el servidor)
   │
   ├──► Supabase (Postgres + Storage de fotos)
   └──► RPC ──► Polygon Amoy ──► TestigoRegistry
```

Reglas:

- **El frontend nunca habla con la blockchain ni usa la service role.** Solo llama a `/api/*`, y usa el cliente de Supabase únicamente para el login.
- **La clave privada vive solo en las variables de entorno de Vercel**, nunca en el repo.
- El contrato se despliega **una vez, desde la PC**, con un script de Hardhat. Vercel solo conoce su dirección.

### 3.1 Estructura del repo

```
testigo/
├── SPEC.md · SPEC-TECNICO.md · BACKLOG.md
├── contracts/                    # proyecto Hardhat (A)
│   ├── contracts/TestigoRegistry.sol
│   ├── test/TestigoRegistry.ts
│   ├── scripts/deploy.ts
│   ├── hardhat.config.ts
│   └── .env                      # DEPLOYER_PRIVATE_KEY, AMOY_RPC_URL, ETHERSCAN_API_KEY (NO se commitea)
├── app/                          # Next.js (B + A). En Vercel: Root Directory = app
│   ├── src/app/                  # páginas y /api
│   ├── src/lib/                  # chain.ts, hash.ts, numeros.ts, descuentos.ts, supabase.ts
│   ├── src/abi/TestigoRegistry.json
│   └── .env.local                # NO se commitea
└── supabase/
    ├── schema.sql
    └── seed.sql
```

### 3.2 Variables de entorno

`app/.env.local` (y en Vercel):

| Variable | Ejemplo | Notas |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxx.supabase.co` | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJ...` | |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJ...` | **Solo servidor.** |
| `RPC_URL` | `http://127.0.0.1:8545` en local, o el RPC de Amoy | |
| `CHAIN_ID` | `31337` en local, `80002` en Amoy | |
| `CONTRACT_ADDRESS` | `0x...` | Sale del script de deploy. |
| `OPERADOR_PRIVATE_KEY` | `0x...` | **Solo servidor.** En local, la cuenta #0 de Hardhat. |
| `EXPLORER_URL` | `https://amoy.polygonscan.com` | Para armar los links "Ver comprobante". |
| `DEMO_MODE` | `true` | Habilita `/api/demo/*`. |
| `NEXT_PUBLIC_APP_URL` | `https://testigo.vercel.app` | Lo que codifica el QR. |

`contracts/.env`: `DEPLOYER_PRIVATE_KEY`, `AMOY_RPC_URL`, `ETHERSCAN_API_KEY`. En el MVP, el deployer y el operador son **la misma wallet**.

> Agregar `.env`, `.env.local` y `node_modules` al `.gitignore` **antes** del primer commit.

---

## 4. Smart contract `TestigoRegistry`

### 4.1 Unidades

Todo se maneja en **enteros escalados ×100**:

| Valor real | On-chain |
|---|---|
| 0,40 % de picados | `40` |
| 13,50 % de humedad | `1350` |
| 79,00 kg/hl | `7900` |
| 4 % de descuento | `400` (basis points) |

La conversión se hace **en un solo lugar**: `app/src/lib/numeros.ts` (`aEntero("0,40") → 40`, `aTexto(40) → "0,40"`). Acepta coma o punto y redondea a 2 decimales.

### 4.2 Interfaz

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract TestigoRegistry is AccessControl {
    bytes32 public constant OPERADOR_ROLE = keccak256("OPERADOR_ROLE");
    string  public constant TABLA_VERSION = "TRIGO-SIMPL-v1";
    bool    public constant TABLA_OFICIAL = false; // "a validar con la norma oficial"

    enum Origen { PROPIO, DECLARADO_POR_VENDEDOR }

    // Orden fijo de parámetros (también es el orden de bits del bitmask):
    // 0 humedad · 1 granosPicados · 2 granosDanados · 3 materiasExtranas · 4 pesoHectolitrico
    struct Parametros {
        uint16 humedad;
        uint16 granosPicados;
        uint16 granosDanados;
        uint16 materiasExtranas;
        uint16 pesoHectolitrico;
    }

    struct Regla {
        uint16 base;
        uint16 paso;
        uint16 descuentoPorPaso; // bps
        uint16 tolerancia;
        bool   menorEsPeor;
    }

    struct Muestra {
        bytes32    hashRegistro;
        bytes32    vendedorOrg;
        bytes32    compradorOrg;   // 0x0 si el comprador no usa Testigo
        uint64     timestamp;
        Parametros vendedor;
        bool       existe;
    }

    struct AnalisisComprador {
        bytes32    hashAnalisis;
        Parametros parametros;
        uint16     descuentoAplicado; // bps
        Origen     origen;
        uint64     timestamp;
        bool       existe;
    }

    struct Comparacion {
        uint16 descuentoSegunVendedor;
        uint16 descuentoSegunComprador;
        uint16 descuentoAplicado;
        uint8  fueraTolerancia;       // bitmask
        bool   descuentoExcesivo;     // aplicado > según comprador
        bool   descuentoNoSustentado; // aplicado > según vendedor
        bool   conflicto;
    }

    // keccak256(bytes(id)) => ...
    mapping(bytes32 => Muestra) private muestras;
    mapping(bytes32 => AnalisisComprador) private analisisComprador;
    mapping(bytes32 => Comparacion) private comparaciones;
    mapping(bytes32 => bytes32[]) private expedientes;
    Regla[5] public reglas;

    constructor(address operador);            // da DEFAULT_ADMIN_ROLE y OPERADOR_ROLE, y carga la tabla (4.3)

    // ---- escritura (solo OPERADOR_ROLE) ----
    function registrarMuestra(string calldata id, bytes32 hashRegistro,
        bytes32 vendedorOrg, bytes32 compradorOrg, Parametros calldata p) external;
        // revert si el id ya existe → "MUESTRA_DUPLICADA"

    function registrarAnalisisComprador(string calldata id, bytes32 hashAnalisis,
        Parametros calldata p, uint16 descuentoAplicado, Origen origen) external;
        // revert si no existe la muestra ("MUESTRA_INEXISTENTE") o ya tiene análisis ("ANALISIS_DUPLICADO")
        // calcula y guarda la Comparacion en la misma tx

    function registrarExpediente(string calldata id, bytes32 hashPdf) external; // stretch

    // ---- lectura (cualquiera) ----
    function calcularDescuento(Parametros calldata p) public view
        returns (uint16 total, uint16[5] memory porParametro);
    function getMuestra(string calldata id) external view returns (Muestra memory);
    function getAnalisisComprador(string calldata id) external view returns (AnalisisComprador memory);
    function getComparacion(string calldata id) external view returns (Comparacion memory);
    function verificarHash(string calldata id, bytes32 hashCalculado) external view returns (bool);

    // ---- eventos ----
    event MuestraRegistrada(bytes32 indexed idHash, string id, bytes32 hashRegistro, bytes32 vendedorOrg, bytes32 compradorOrg, uint64 timestamp);
    event AnalisisCompradorRegistrado(bytes32 indexed idHash, bytes32 hashAnalisis, uint16 descuentoAplicado, Origen origen);
    event ComparacionRealizada(bytes32 indexed idHash, uint16 segunVendedor, uint16 segunComprador, uint16 aplicado, uint8 fueraTolerancia);
    event ConflictoDetectado(bytes32 indexed idHash, bool descuentoExcesivo, bool descuentoNoSustentado);
    event ExpedienteGenerado(bytes32 indexed idHash, bytes32 hashPdf);
}
```

`vendedorOrg` y `compradorOrg` = `keccak256(uuid de la organización en Supabase)`. Así on-chain no aparece el nombre ni el CUIT.

### 4.3 Tabla `TRIGO-SIMPL-v1` (ilustrativa, a validar con la norma oficial)

| # | Parámetro | base | paso | bps/paso | tolerancia | menorEsPeor |
|---|---|---|---|---|---|---|
| 0 | Humedad | 1400 | 10 | 15 | 20 | false |
| 1 | Granos picados | 50 | 10 | 50 | 10 | false |
| 2 | Granos dañados | 100 | 10 | 10 | 20 | false |
| 3 | Materias extrañas | 75 | 10 | 10 | 10 | false |
| 4 | Peso hectolítrico | 7800 | 50 | 25 | 50 | **true** |

### 4.4 Cálculo

```
exceso = menorEsPeor ? max(0, base - valor) : max(0, valor - base)
pasos  = (exceso + paso - 1) / paso        // división entera con techo
desc   = pasos * descuentoPorPaso
total  = suma de los 5
```

Comparación: el bit `i` de `fueraTolerancia` se prende si `|vendedor_i − comprador_i| > tolerancia_i`. Hay conflicto si `descuentoExcesivo || descuentoNoSustentado || fueraTolerancia != 0`.

### 4.5 Datos de la demo (tienen que dar exactamente esto)

| | Humedad | Picados | Dañados | Materias | PH | Descuento |
|---|---|---|---|---|---|---|
| Acopio | 1350 | **40** | 50 | 30 | 7900 | **0** |
| Molino | 1360 | **80** | 50 | 30 | 7900 | **150** |
| Aplicado | | | | | | **400** |

Resultado: `fueraTolerancia = 0b00010` (picados), `descuentoExcesivo = true`, `descuentoNoSustentado = true`, `conflicto = true`.

### 4.6 Tests obligatorios

1. Caso de la demo (4.5), con todos los valores exactos.
2. Registrar dos veces el mismo ID → `MUESTRA_DUPLICADA`.
3. Una wallet sin `OPERADOR_ROLE` no puede escribir.
4. Peso hectolítrico 7700 → 2 pasos → 50 bps (prueba "menor es peor").
5. Segundo análisis del comprador → `ANALISIS_DUPLICADO`.
6. `verificarHash` devuelve true con el hash correcto y false con otro.

### 4.7 Deploy

```bash
cd contracts
npx hardhat test
npx hardhat node                                       # en otra terminal: red local
npx hardhat run scripts/deploy.ts --network localhost
npx hardhat run scripts/deploy.ts --network amoy       # cuando la wallet tenga POL
npx hardhat verify --network amoy <ADDRESS> <OPERADOR_ADDRESS>
```

`deploy.ts` imprime la dirección del contrato y copia el ABI a `app/src/abi/TestigoRegistry.json`.

---

## 5. Hash canónico (se congela en la primera hora)

`hashRegistro = "0x" + sha256(canonicalize(payload))`, con la salida en hex.

### 5.1 Payload de la muestra

```json
{
  "v": 1,
  "tipo": "MUESTRA",
  "id": "MUESTRA-0231",
  "producto": "TRIGO",
  "vendedor_org": "<uuid>",
  "comprador_org": "<uuid o null>",
  "foto_sha256": "<hex>",
  "capturada_en": "2026-11-28T13:05:22.000Z",
  "gps": { "lat": -33123456, "lon": -60123456, "precision_m": 8 },
  "peso_carga_kg": 30000,
  "analisis": { "humedad": 1350, "granos_picados": 40, "granos_danados": 50, "materias_extranas": 30, "peso_hectolitrico": 7900 }
}
```

### 5.2 Payload del análisis del comprador

```json
{
  "v": 1,
  "tipo": "ANALISIS_COMPRADOR",
  "muestra_id": "MUESTRA-0231",
  "origen": "PROPIO",
  "cargado_por_org": "<uuid>",
  "cargado_en": "2026-11-28T15:40:00.000Z",
  "analisis": { "humedad": 1360, "granos_picados": 80, "granos_danados": 50, "materias_extranas": 30, "peso_hectolitrico": 7900 },
  "descuento_aplicado": 400
}
```

Reglas para que el hash **siempre** dé igual:

- Todos los números son **enteros**. El GPS se guarda en grados × 10⁶, redondeado.
- Las fechas se guardan como string ISO en la base y **se usa ese mismo string** al recalcular; no se vuelve a formatear.
- **Una sola función** `armarPayloadMuestra(filaDeLaBase)` se usa tanto al sellar como al verificar.
- Hay un test que sella, lee de la base, recalcula y compara.

### 5.3 Verificación

1. Leer la muestra de Supabase.
2. `armarPayloadMuestra` → sha256.
3. `verificarHash(id, hash)` en el contrato.
4. Respuesta: `VERIFICADO`, `ALTERADO` o `NO_ENCONTRADO`.

La demo de alteración cambia `granos_picados` en la base de 40 a 20: el hash recalculado deja de coincidir y aparece ❌.

---

## 6. Base de datos (Supabase)

```sql
create table organizaciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  tipo text not null check (tipo in ('ACOPIO','MOLINO')),
  creado_en timestamptz default now()
);

create table perfiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  organizacion_id uuid not null references organizaciones(id),
  nombre text not null
);

create table muestras (
  id text primary key,                         -- 'MUESTRA-0231'
  vendedor_org_id uuid not null references organizaciones(id),
  comprador_org_id uuid references organizaciones(id),
  producto text not null default 'TRIGO',
  peso_carga_kg integer not null,
  foto_path text not null,                     -- path en el bucket 'fotos'
  foto_sha256 text not null,
  capturada_en text not null,                  -- ISO string, tal cual entra al hash
  gps_lat integer, gps_lon integer, gps_precision_m integer,
  humedad integer not null, granos_picados integer not null, granos_danados integer not null,
  materias_extranas integer not null, peso_hectolitrico integer not null,
  hash_registro text not null,
  tx_registro text,
  estado text not null default 'SELLADA',      -- SELLADA | ANALIZADA | SIN_CONFLICTO | EN_CONFLICTO
  registrada_por uuid references auth.users(id),
  creado_en timestamptz default now()
);

create table analisis_comprador (
  muestra_id text primary key references muestras(id),
  origen text not null check (origen in ('PROPIO','DECLARADO_POR_VENDEDOR')),
  cargado_por_org uuid not null references organizaciones(id),
  cargado_en text not null,
  humedad integer not null, granos_picados integer not null, granos_danados integer not null,
  materias_extranas integer not null, peso_hectolitrico integer not null,
  descuento_aplicado integer not null,
  hash text not null,
  tx text,
  comparacion jsonb                            -- espejo de getComparacion para mostrar rápido
);
```

- Storage: un bucket privado `fotos`. Las fotos se muestran con signed URLs generadas en el servidor.
- RLS: activado sin políticas (nadie accede con la anon key). **Toda lectura y escritura pasa por `/api` con la service role.**
- Seed (`seed.sql` + creación manual de los usuarios en el panel de Auth):
  - Organizaciones: "Acopio La Esperanza" (ACOPIO) y "Molino del Sur" (MOLINO).
  - Usuarios: `acopio@demo.test` y `molino@demo.test`, con sus perfiles.
  - `MUESTRA-0230` ya sellada, como respaldo.

---

## 7. API (`app/src/app/api`)

Auth: el frontend manda el access token de Supabase en `Authorization: Bearer`. El servidor lo valida con `supabase.auth.getUser(token)` y busca el perfil para saber la organización y su tipo.

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| `GET` | `/api/me` | Logueado | Perfil + organización. |
| `GET` | `/api/organizaciones?tipo=MOLINO` | Logueado | Para elegir el comprador. |
| `POST` | `/api/muestras` | ACOPIO | `multipart`: `foto` + `datos` (JSON). Sube la foto, calcula `foto_sha256`, inserta, arma el hash, llama a `registrarMuestra` y guarda `tx_registro`. |
| `GET` | `/api/muestras` | Logueado | Muestras donde mi organización es vendedora o compradora. |
| `GET` | `/api/muestras/:id` | Partes | Detalle + signed URL de la foto + análisis del comprador + comparación. |
| `GET` | `/api/verificar/:id` | **Público** | `{ estado, id, organizacion, capturada_en, gps, foto_url, tx_url, analisis_vendedor }`. |
| `POST` | `/api/muestras/:id/analisis` | MOLINO (origen `PROPIO`) o vendedor (`DECLARADO_POR_VENDEDOR`) | Inserta, hashea, llama a `registrarAnalisisComprador`, lee `getComparacion`, la guarda en `comparacion` y actualiza el estado. |
| `POST` | `/api/demo/alterar/:id` | `DEMO_MODE=true` | `granos_picados = 20`. |
| `POST` | `/api/demo/reset/:id` | `DEMO_MODE=true` | Restaura `granos_picados = 40`. |

Errores: `{ "error": { "codigo": "MUESTRA_DUPLICADA", "mensaje": "..." } }`.

En las rutas que escriben en la cadena: `export const runtime = "nodejs"` y `export const maxDuration = 60`, y se espera la confirmación con `waitForTransactionReceipt`.

> **Nonce**: hay una sola wallet y las transacciones van en serie. En la demo no hay concurrencia, así que alcanza. No disparen dos sellados al mismo tiempo.

### 7.1 `lib/chain.ts` (lo único que toca blockchain)

```ts
registrarMuestra(id, hashRegistro, vendedorOrgUuid, compradorOrgUuid | null, params) => Promise<{ txHash }>
registrarAnalisisComprador(id, hash, params, descuentoAplicado, origen) => Promise<{ txHash }>
verificarHash(id, hash) => Promise<boolean>
getComparacion(id) => Promise<Comparacion>
txUrl(txHash) => string   // `${EXPLORER_URL}/tx/${txHash}`
```

### 7.2 `lib/descuentos.ts`

Es una copia en TypeScript del cálculo del contrato y sirve **solo para la vista previa en vivo** mientras el operario tipea. El número oficial es siempre el del contrato. Lleva un test con el caso 4.5.

---

## 8. Pantallas (App Router)

| Ruta | Quién | Contenido |
|---|---|---|
| `/login` | — | Mail + contraseña (Supabase Auth). |
| `/` | Logueado | "Mis muestras" con chips de estado. Botones grandes: **Registrar muestra** (acopio) / **Escanear QR** (molino). |
| `/muestras/nueva` | Acopio | Wizard de 4 pasos: ID (escaneo o tipeo) → foto + GPS → análisis + peso + comprador → confirmar → "✅ Muestra sellada" + "Ver comprobante". |
| `/escanear` | Molino | Cámara con `html5-qrcode`. Al leer, va a `/muestras/:id`. Tiene input manual como plan B. |
| `/muestras/:id` | Partes | Estado ✅/❌, foto, fecha, GPS, organización, análisis del vendedor. Botón "Cargar análisis". |
| `/muestras/:id/analisis` | Molino o vendedor (declarado) | 5 parámetros + descuento aplicado + vista previa en vivo. |
| `/muestras/:id/comparacion` | Partes | Tabla por parámetro + los 3 números grandes + aviso "Tabla ilustrativa — a validar con la norma oficial" + botón "Imprimir expediente". |
| `/verificar/:id` | **Público** | Lo que codifica el QR: `NEXT_PUBLIC_APP_URL/verificar/MUESTRA-0231`. |

Cámara y GPS solo funcionan con **HTTPS** (o en localhost). Para probar en el celular, usen el deploy de Vercel.

---

## 9. Entornos y flujo de trabajo

| Etapa | Cadena | Dónde corre la app |
|---|---|---|
| Hasta que el contrato pase los tests | Red local de Hardhat | `localhost:3000` |
| Contrato listo y wallet con POL | **Amoy** | localhost + Vercel |
| Demo | Amoy | Vercel |

Mientras A arma el backend, B trabaja con **datos mock** (`app/src/mocks/`) que respetan las mismas formas de respuesta de la sección 7. Cuando `/api` está lista, se cambia el mock por `fetch`.

Si el faucet de Amoy no da fondos: se pasa a Base Sepolia (cambian `RPC_URL`, `CHAIN_ID` y `EXPLORER_URL`, y se vuelve a desplegar). El código es el mismo.

---

## 10. Plan B de la demo

| Falla | Respuesta |
|---|---|
| La testnet está lenta | La UI muestra "Sellando…". Se pasa a la `MUESTRA-0230` precargada. |
| No hay internet | Video grabado. |
| No lee el QR | Se tipea el ID. |
| Vercel caído | `npm run dev` en la notebook apuntando a Amoy. |
