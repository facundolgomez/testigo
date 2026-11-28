# Testigo — Especificación de producto (SPEC)

> **Hoy, el que compra decide cuánto vale tu grano. Con Testigo, lo decide una prueba que nadie puede cambiar.**

| Campo | Valor |
|---|---|
| Producto | Testigo |
| Contexto | Hackatón del agro — Track Finanzas |
| Versión del documento | 0.1 (borrador para el equipo) |
| Fecha | 28/11/2026 |
| Alcance del MVP | Tramo acopio → molino, producto trigo |
| Estado | Especificación. **Todavía no hay código de implementación.** |

---

## Índice

1. [Resumen y pitch](#1-resumen-y-pitch)
2. [Problema y contexto](#2-problema-y-contexto)
3. [Actores y roles](#3-actores-y-roles)
4. [Flujo completo](#4-flujo-completo)
5. [Funcionalidades del MVP y fuera de alcance](#5-funcionalidades-del-mvp-y-fuera-de-alcance)
6. [Modelo de datos](#6-modelo-de-datos)
7. [Diseño del smart contract](#7-diseño-del-smart-contract)
8. [On-chain vs. off-chain](#8-on-chain-vs-off-chain)
9. [API del backend](#9-api-del-backend)
10. [Pantallas de la app](#10-pantallas-de-la-app)
11. [Seguridad y supuestos](#11-seguridad-y-supuestos)
12. [Plan de la demo](#12-plan-de-la-demo)
13. [Reparto de tareas](#13-reparto-de-tareas)
14. [Roadmap](#14-roadmap)
15. [Diferencial](#15-diferencial)
16. [Preguntas probables del jurado](#16-preguntas-probables-del-jurado)
17. [Glosario](#17-glosario)

---

## 1. Resumen y pitch

**Testigo** es una app que deja una **prueba inmutable de la calidad del grano en el momento de la carga**, la compara con el análisis que hace el comprador y calcula, con reglas públicas y automáticas (un smart contract), **cuál es el descuento justo**.

En una frase: *Testigo es el testigo neutral que hoy falta entre el que vende y el que compra.*

### Qué hace, en tres pasos

1. **Sella** — El acopio toma una muestra, la cierra con un precinto con QR, le saca una foto con fecha/hora/GPS y carga su análisis. Testigo registra una huella digital (hash) de todo eso en blockchain.
2. **Verifica** — El molino escanea el QR, ve "✅ Verificado" (nadie tocó el registro) y carga su propio análisis.
3. **Compara** — El smart contract compara parámetro por parámetro, aplica la tabla de descuentos acordada y marca si el descuento aplicado es mayor al que corresponde. Si hay conflicto, genera un **expediente PDF** listo para la Cámara Arbitral.

### Pitch (30 segundos)

> Un acopio despacha trigo con 0,40 % de granos picados. El molino dice 0,80 % y le descuenta un 4 %. ¿Quién tiene razón? Hoy, el que compra: mide él, calcula él y decide él. Con la cláusula "análisis molino", el vendedor ni siquiera puede pedir un análisis independiente.
> Testigo cambia eso. En la carga, la muestra queda lacrada y su análisis queda registrado en blockchain, donde nadie lo puede cambiar. Cuando llega el camión, el molino ve el registro verificado, carga su análisis y un contrato inteligente calcula el descuento correcto. Si no coinciden, el vendedor tiene un expediente con todas las pruebas, y la muestra lacrada para volver a analizar.
> **Hoy, el que compra decide cuánto vale tu grano. Con Testigo, lo decide una prueba que nadie puede cambiar.**

### Principios de diseño

| Principio | Qué significa en la práctica |
|---|---|
| **Cero cripto para el usuario** | Mail y contraseña. El usuario ve "Verificado", nunca hashes, wallets ni gas. |
| **Funciona aunque el otro no lo use** | El vendedor puede registrar su prueba aunque el comprador no adopte Testigo. |
| **Solo calidad, no precio** | El precio se pacta antes en el contrato de compraventa. Testigo trata calidad y descuentos (en %). |
| **Reglas transparentes y configurables** | Las tablas de descuento son explícitas, versionadas y visibles para ambas partes. |
| **Lo físico manda** | La blockchain prueba que el registro no cambió; el precinto y el re-análisis prueban que el grano es el que es. |

---

## 2. Problema y contexto

### 2.1 Cómo funciona hoy

En la comercialización de granos, cuando la mercadería llega a destino (molino, exportador, puerto), **el comprador toma la muestra, hace el análisis de calidad y aplica las bonificaciones/rebajas** según las normas de comercialización y lo pactado. El vendedor recibe la liquidación con el descuento ya aplicado.

```mermaid
flowchart LR
    A[Acopio carga camión] --> B[Camión viaja]
    B --> C[Molino descarga y toma muestra]
    C --> D[Molino analiza]
    D --> E[Molino calcula descuento]
    E --> F[Vendedor recibe liquidación]
    F --> G{¿Está de acuerdo?}
    G -- Sí --> H[Fin]
    G -- No --> I[Reclamo con pocas pruebas propias]
```

### 2.2 El problema

- **Asimetría de información y de poder**: quien paga es quien mide y quien calcula.
- **El vendedor no tiene una prueba propia confiable** del estado del grano al salir: una planilla interna o una foto en WhatsApp se pueden discutir ("eso lo cargaste después", "esa no es la muestra").
- **Cláusula "análisis molino"**: en noviembre de 2026 la Federación de Acopiadores denunció esta cláusula, que deja al vendedor sin posibilidad de recurrir a un análisis independiente. El resultado del comprador pasa a ser definitivo.
- **Pequeñas diferencias, mucha plata**: una diferencia de décimas en un parámetro puede disparar un descuento de varios puntos sobre una carga entera.

### 2.3 Caso ejemplo (el de la demo)

| | Acopio (vendedor) | Molino (comprador) |
|---|---|---|
| Granos picados | **0,40 %** | **0,80 %** |
| Descuento aplicado | — | **4 %** |

El vendedor no tiene cómo demostrar que el grano salió con 0,40 %. Con Testigo, sí.

### 2.4 Por qué ahora

- La denuncia de la cláusula "análisis molino" puso el tema en agenda gremial.
- Las blockchains públicas de bajo costo (L2 / sidechains) permiten registrar pruebas a costo marginal.
- El celular con cámara + GPS ya está en todas las plantas de acopio.

---

## 3. Actores y roles

| Actor | Ejemplo | Rol en Testigo | Qué puede hacer |
|---|---|---|---|
| **Vendedor** | Acopio (o productor) | `VENDEDOR` | Crear muestras, cargar su análisis, ver comparación, generar expediente, cargar el análisis del comprador "declarado" (si el comprador no usa Testigo). |
| **Comprador** | Molino (o exportador) | `COMPRADOR` | Escanear QR, verificar muestra, cargar su análisis y el descuento aplicado, ver comparación. |
| **Árbitro** | Cámara Arbitral | `ARBITRO` | Ver expedientes que se le derivan, verificar hashes de forma independiente, registrar resultado del re-análisis (roadmap). |
| **Operador Testigo** | Backend de Testigo | `RELAYER` (on-chain) | Firma y envía transacciones con las wallets custodiales; paga el gas. No puede modificar registros existentes. |
| **Administrador** | Equipo Testigo | `ADMIN` (on-chain) | Alta de organizaciones, publicación de tablas de descuento. |

### Organizaciones y usuarios

- Un **Usuario** pertenece a una **Organización** (ej. "Acopio La Esperanza", "Molino del Sur").
- La **Organización** tiene un tipo (`ACOPIO`, `PRODUCTOR`, `MOLINO`, `EXPORTADOR`, `CAMARA_ARBITRAL`) y **una wallet custodial** que la representa on-chain.
- Cada registro on-chain queda firmado por la wallet de la organización; off-chain se guarda además qué usuario concreto lo hizo.

---

## 4. Flujo completo

### 4.1 Diagrama de secuencia

```mermaid
sequenceDiagram
    autonumber
    actor A as Operario Acopio
    participant App as App Testigo
    participant API as Backend Testigo
    participant ST as Storage fotos (servidor/IPFS)
    participant SC as Smart Contract
    actor M as Operario Molino
    actor CA as Cámara Arbitral

    Note over A: Carga del camión
    A->>A: Saca muestra, la embolsa y cierra con precinto QR (MUESTRA-0231)
    A->>App: Escanea QR del precinto
    A->>App: Saca foto de la bolsa cerrada con QR visible
    App->>App: Captura fecha, hora y GPS
    A->>App: Carga análisis (humedad, picados, dañados, materias extrañas, PH) y peso
    App->>API: POST /muestras (foto + datos)
    API->>ST: Guarda foto
    ST-->>API: URI / CID de la foto
    API->>API: Calcula hash SHA-256 de foto + análisis + peso + fecha/hora + GPS + ID
    API->>SC: registrarMuestra(id, hash, parámetros) firmado con wallet del acopio
    SC-->>API: Evento MuestraRegistrada + tx hash
    API-->>App: Muestra sellada
    App-->>A: ✅ Muestra sellada

    Note over M: Llegada del camión
    M->>App: Escanea QR del precinto
    App->>API: GET /muestras/MUESTRA-0231/verificacion
    API->>ST: Obtiene foto
    API->>API: Recalcula hash con los datos guardados
    API->>SC: getMuestra(id)
    SC-->>API: hash on-chain, timestamp, firmante
    API->>API: Compara hash recalculado vs hash on-chain
    API-->>App: Verificado o Alterado
    App-->>M: ✅ Verificado (o ❌ Alterado)
    M->>M: Revisa que el precinto esté intacto
    M->>App: Carga su análisis y el descuento aplicado (4 %)
    App->>API: POST /muestras/MUESTRA-0231/analisis-comprador
    API->>SC: registrarAnalisisComprador(id, hash, parámetros, descuentoAplicado)
    SC-->>API: Evento AnalisisCompradorRegistrado
    API->>SC: compararAnalisis(id)
    SC->>SC: Compara parámetro por parámetro y aplica tabla de descuentos
    SC-->>API: Evento ComparacionRealizada (descuentos calculados, flags)

    alt Sin conflicto
        API-->>App: Comparación OK
    else Descuento excesivo o diferencia fuera de tolerancia
        API-->>App: ⚠️ Conflicto detectado
        A->>App: Generar expediente
        App->>API: POST /muestras/MUESTRA-0231/expediente
        API->>API: Arma PDF con foto, hashes, análisis, diferencias y links a transacciones
        API->>SC: registrarExpediente(id, hashPDF)
        API-->>App: PDF del expediente
        A->>CA: Presenta expediente y muestra física lacrada
        CA->>CA: Verifica hashes en el explorador y re-analiza la muestra
    end
```

### 4.2 Estados de una muestra

```mermaid
stateDiagram-v2
    [*] --> Borrador: Se escanea el precinto
    Borrador --> Sellada: Foto + análisis + peso registrados on-chain
    Sellada --> Verificada: Comprador escanea y el hash coincide
    Sellada --> Alterada: El hash no coincide
    Verificada --> AnalizadaPorComprador: Comprador carga su análisis
    Sellada --> AnalizadaPorComprador: Vendedor carga análisis declarado del comprador
    AnalizadaPorComprador --> SinConflicto: Comparación dentro de tolerancia
    AnalizadaPorComprador --> EnConflicto: Descuento excesivo o diferencia fuera de tolerancia
    EnConflicto --> ExpedienteGenerado: Se genera el PDF
    ExpedienteGenerado --> EnArbitraje: Derivado a la Cámara (roadmap)
    SinConflicto --> [*]
    EnArbitraje --> [*]
    Alterada --> ExpedienteGenerado
```

> "Alterada" en el MVP es un estado calculado (la verificación falla); no se escribe on-chain, porque on-chain el registro no puede alterarse: lo que se detecta es que **los datos off-chain no coinciden con la huella on-chain**.

### 4.3 Variante: el comprador no usa Testigo

1. El acopio sella la muestra igual (pasos 1–5).
2. Cuando recibe la liquidación del molino, carga en Testigo el análisis y el descuento que figuran en ella, adjuntando foto/PDF de la liquidación. Queda registrado como **"análisis declarado por el vendedor según liquidación"** (`origen = DECLARADO_POR_VENDEDOR`).
3. El contrato compara igual y, si corresponde, se genera el expediente.

Así Testigo sirve desde el día uno con **un solo lado** adoptándolo.

---

## 5. Funcionalidades del MVP y fuera de alcance

### 5.1 Must-have (MVP de la hackatón)

| # | Funcionalidad | Actor | Criterio de aceptación |
|---|---|---|---|
| F1 | Registro/login con mail y contraseña | Todos | El usuario entra sin ver nada de cripto. Al crear la organización se genera su wallet custodial. |
| F2 | Alta de organización con tipo | Admin | Se puede crear un acopio y un molino de demo. |
| F3 | Generar e imprimir QR de precintos | Vendedor | Se genera un lote de IDs (`MUESTRA-0231`…) con QR descargable en PDF. |
| F4 | Registrar muestra | Vendedor | Escaneo de QR + foto con fecha/hora/GPS + análisis + peso → queda "Sellada" con tx on-chain. |
| F5 | Escanear y verificar muestra | Comprador | Al escanear se muestra ✅ Verificado o ❌ Alterado, con fecha, hora, lugar y quién la registró. |
| F6 | Cargar análisis del comprador | Comprador | Análisis + descuento aplicado quedan registrados on-chain vinculados al mismo ID. |
| F7 | Cargar análisis declarado del comprador | Vendedor | Si el comprador no usa Testigo, el vendedor carga los valores de la liquidación. |
| F8 | Comparación y cálculo de descuento | Sistema | Tabla parámetro por parámetro, descuento según vendedor, según comprador y aplicado; flags de conflicto. |
| F9 | Tabla de descuentos configurable (trigo) | Admin | Tabla simplificada, versionada, marcada **"a validar con la norma oficial"**. |
| F10 | Expediente PDF | Vendedor / Comprador | PDF con foto, datos, hashes, diferencias, links al explorador y QR de verificación. |
| F11 | Página pública de verificación | Cualquiera (árbitro) | URL `/verificar/MUESTRA-0231` que muestra el estado y los links a las transacciones, sin login. |
| F12 | Demo de alteración | Equipo | Forma controlada de modificar un dato off-chain para mostrar ❌ Alterado en vivo. |

### 5.2 Nice-to-have (si sobra tiempo)

- Captura offline y sincronización posterior.
- Notificaciones por mail al vendedor cuando el comprador carga su análisis.
- Historial de muestras por organización con filtros.
- Firma del operario en pantalla.

### 5.3 Fuera de alcance del MVP (roadmap)

| Fuera de alcance | Motivo |
|---|---|
| Precio, liquidación y pagos | Se pactan en el contrato de compraventa; no es el problema que resolvemos. |
| Otros granos y productos | El MVP valida con trigo. Ver [Roadmap](#14-roadmap). |
| Tablas oficiales completas | Requiere validación normativa. El MVP usa una tabla simplificada ilustrativa. |
| Integración con laboratorios / ZoomAgri | Roadmap. En el MVP los análisis se cargan a mano. |
| Flujo completo de arbitraje dentro de la app | El MVP entrega el expediente; el arbitraje sigue su circuito actual. |
| Wallets propias del usuario (no custodiales) | Roadmap para usuarios avanzados. |
| Mainnet | El MVP corre en testnet. |
| Integración con sistemas de acopio (ERP) | Roadmap vía API. |

---

## 6. Modelo de datos

Modelo **off-chain** (base de datos del backend, p. ej. PostgreSQL). Lo on-chain se describe en la [sección 7](#7-diseño-del-smart-contract).

### 6.1 Diagrama entidad-relación

```mermaid
erDiagram
    ORGANIZACION ||--o{ USUARIO : tiene
    ORGANIZACION ||--o{ MUESTRA : "registra como vendedor"
    ORGANIZACION ||--o{ MUESTRA : "recibe como comprador"
    MUESTRA ||--|{ ANALISIS : tiene
    USUARIO ||--o{ ANALISIS : carga
    MUESTRA ||--o| COMPARACION : genera
    TABLA_DESCUENTO ||--o{ COMPARACION : "se aplica en"
    MUESTRA ||--o{ EXPEDIENTE : genera
    COMPARACION ||--o{ EXPEDIENTE : documenta

    ORGANIZACION {
        uuid id PK
        string razon_social
        string cuit
        enum tipo
        string wallet_address
        string wallet_key_ref
        timestamp creado_en
    }
    USUARIO {
        uuid id PK
        uuid organizacion_id FK
        string email
        string password_hash
        string nombre
        enum rol
        timestamp creado_en
    }
    MUESTRA {
        string id PK
        uuid vendedor_org_id FK
        uuid comprador_org_id FK
        string producto
        string carta_de_porte
        string patente_camion
        decimal peso_carga_kg
        string foto_uri
        string foto_sha256
        timestamp capturada_en
        decimal gps_lat
        decimal gps_lon
        decimal gps_precision_m
        string hash_registro
        string tx_registro
        enum estado
    }
    ANALISIS {
        uuid id PK
        string muestra_id FK
        enum parte
        enum origen
        uuid cargado_por FK
        decimal humedad
        decimal granos_picados
        decimal granos_danados
        decimal materias_extranas
        decimal peso_hectolitrico
        decimal descuento_aplicado
        string adjunto_uri
        string hash
        string tx
        timestamp cargado_en
    }
    COMPARACION {
        uuid id PK
        string muestra_id FK
        string tabla_version FK
        json diferencias_por_parametro
        decimal descuento_segun_vendedor
        decimal descuento_segun_comprador
        decimal descuento_aplicado
        boolean descuento_excesivo
        boolean diferencia_fuera_tolerancia
        string tx
        timestamp calculada_en
    }
    EXPEDIENTE {
        uuid id PK
        string muestra_id FK
        uuid comparacion_id FK
        string pdf_uri
        string pdf_sha256
        string tx
        uuid generado_por FK
        timestamp generado_en
    }
    TABLA_DESCUENTO {
        string version PK
        string producto
        json reglas
        boolean oficial
        string nota
        string tx_publicacion
    }
```

### 6.2 Detalle de entidades

#### Usuario

| Campo | Tipo | Notas |
|---|---|---|
| `id` | UUID | |
| `organizacion_id` | UUID | FK a Organización |
| `email` | string | Único. Login. |
| `password_hash` | string | bcrypt/argon2. Nunca en claro. |
| `nombre` | string | Para el expediente ("registrado por…"). |
| `rol` | enum | `OPERARIO`, `RESPONSABLE`, `ADMIN_ORG` |

#### Organización

| Campo | Tipo | Notas |
|---|---|---|
| `id` | UUID | |
| `razon_social`, `cuit` | string | |
| `tipo` | enum | `ACOPIO`, `PRODUCTOR`, `MOLINO`, `EXPORTADOR`, `CAMARA_ARBITRAL` |
| `wallet_address` | string | Dirección pública de la wallet custodial. |
| `wallet_key_ref` | string | **Referencia** a la clave en un KMS/secret manager. La clave privada nunca se guarda en la base. |

#### Muestra

| Campo | Tipo | Notas |
|---|---|---|
| `id` | string | ID impreso en el precinto. Formato `MUESTRA-NNNN` (en producción, con prefijo de organización para evitar colisiones). |
| `vendedor_org_id` / `comprador_org_id` | UUID | El comprador puede ser nulo si no usa Testigo (se guarda nombre/CUIT en texto). |
| `producto` | string | `TRIGO` en el MVP. |
| `carta_de_porte`, `patente_camion` | string | Opcionales, ayudan a vincular la muestra con la carga real. |
| `peso_carga_kg` | decimal | Peso de la carga (balanza del acopio). |
| `foto_uri`, `foto_sha256` | string | Dónde está la foto y su hash propio. |
| `capturada_en`, `gps_*` | | Metadatos de captura. |
| `hash_registro` | string | SHA-256 del payload canónico (ver 6.3). |
| `tx_registro` | string | Hash de la transacción on-chain. |
| `estado` | enum | Ver diagrama de estados (4.2). |

#### Análisis

| Campo | Tipo | Notas |
|---|---|---|
| `parte` | enum | `VENDEDOR`, `COMPRADOR`, `ARBITRO` (roadmap) |
| `origen` | enum | `PROPIO` (lo carga la parte) o `DECLARADO_POR_VENDEDOR` (el vendedor transcribe la liquidación del comprador) |
| `humedad` | % | |
| `granos_picados` | % | |
| `granos_danados` | % | |
| `materias_extranas` | % | |
| `peso_hectolitrico` | kg/hl | |
| `descuento_aplicado` | % | Solo comprador: el descuento que efectivamente aplicó. |
| `adjunto_uri` | string | Foto/PDF de la liquidación o certificado de análisis. |

#### Comparación

Resultado del cálculo del contrato, espejado off-chain para mostrarlo rápido. Incluye para cada parámetro: valor vendedor, valor comprador, diferencia, tolerancia analítica, fuera de tolerancia (sí/no), descuento por parámetro según cada análisis.

#### Expediente

PDF generado y su hash. El hash del PDF se registra on-chain para que el árbitro pueda verificar que el expediente que recibe es el que generó Testigo.

### 6.3 Payload canónico del hash

Para que el hash se pueda **recalcular siempre igual**, se define un payload canónico:

- JSON canonicalizado según **RFC 8785 (JCS)**: claves ordenadas, sin espacios, números normalizados.
- Los números se representan como **enteros escalados** (centésimas) para evitar problemas de redondeo. Ej.: `0,40 %` → `40`.
- La foto entra por su propio hash (`foto_sha256`), no en bytes.
- Fecha/hora en ISO-8601 UTC.

Campos incluidos (ejemplo ilustrativo):

```json
{
  "version": 1,
  "id": "MUESTRA-0231",
  "producto": "TRIGO",
  "foto_sha256": "<hash de la foto>",
  "capturada_en": "2026-11-28T13:05:22Z",
  "gps": { "lat": -33123456, "lon": -60123456, "precision_m": 8 },
  "peso_carga_kg": 30000,
  "analisis": {
    "humedad": 1350,
    "granos_picados": 40,
    "granos_danados": 50,
    "materias_extranas": 30,
    "peso_hectolitrico": 7900
  },
  "registrado_por": "<wallet de la organización>"
}
```

`hash_registro = SHA-256(JCS(payload))`

---

## 7. Diseño del smart contract

Contrato principal: **`TestigoRegistry`** (Solidity, testnet). Responsabilidades: registrar muestras y análisis de forma inmutable, guardar tablas de descuento versionadas, comparar y calcular descuentos.

### 7.1 Decisiones de diseño

| Decisión | Elección | Por qué |
|---|---|---|
| Números | Enteros escalados ×100 (centésimas de %) | Solidity no tiene decimales. `0,40 %` = `40`; `4 %` = `400` (basis points). |
| Parámetros de análisis | On-chain (además del hash) | Para que el cálculo del descuento sea verificable por cualquiera sin confiar en el backend. Son pocos enteros chicos. |
| Foto, GPS, peso, datos personales | Solo dentro del hash | Peso y privacidad; no hacen falta para el cálculo. |
| Inmutabilidad | Sin funciones de edición ni borrado | Un registro, una vez escrito, no se toca. Las correcciones se hacen con un nuevo registro que referencia al anterior (roadmap). |
| Firma | `msg.sender` = wallet custodial de la organización | La firma on-chain identifica a la organización. |
| Gas | Lo paga Testigo (wallets fondeadas desde una tesorería en testnet) | El usuario no ve cripto. En producción: meta-transacciones / paymaster (roadmap). |
| Upgradeability | No en el MVP | Simplicidad y confianza: las reglas no cambian bajo los pies. Nuevas tablas = nuevas versiones. |

### 7.2 Structs (pseudocódigo, no implementación)

```text
struct Parametros {
    uint16 humedad;            // centésimas de %
    uint16 granosPicados;      // centésimas de %
    uint16 granosDanados;      // centésimas de %
    uint16 materiasExtranas;   // centésimas de %
    uint16 pesoHectolitrico;   // centésimas de kg/hl
}

struct Analisis {
    bytes32    hash;              // SHA-256 del payload canónico del análisis
    Parametros parametros;
    uint16     descuentoAplicado; // basis points (solo comprador)
    Origen     origen;            // PROPIO | DECLARADO_POR_VENDEDOR
    address    registradoPor;
    uint64     timestamp;
    bool       existe;
}

struct Muestra {
    string   id;            // "MUESTRA-0231" (se indexa por keccak256(id))
    bytes32  hashRegistro;  // SHA-256 del payload canónico de la muestra
    address  vendedor;      // wallet de la organización vendedora
    address  comprador;     // opcional (address(0) si no usa Testigo)
    uint64   timestamp;     // block.timestamp al registrar
    string   tablaVersion;  // tabla de descuentos acordada, ej. "TRIGO-SIMPL-v1"
    Analisis analisisVendedor;
    Analisis analisisComprador;
    Comparacion comparacion;
    bytes32[] expedientes;  // hashes de los PDF generados
}

struct ReglaParametro {
    uint16 base;             // valor hasta el cual no hay descuento
    uint16 paso;             // tamaño del escalón por encima de la base
    uint16 descuentoPorPaso; // basis points por cada escalón
    uint16 tope;             // valor a partir del cual la mercadería queda fuera de estándar
    bool   menorEsPeor;      // true para peso hectolítrico (descuenta si está por DEBAJO de la base)
    uint16 toleranciaAnalitica; // diferencia aceptable entre dos laboratorios
}

struct TablaDescuento {
    string version;
    ReglaParametro humedad;
    ReglaParametro granosPicados;
    ReglaParametro granosDanados;
    ReglaParametro materiasExtranas;
    ReglaParametro pesoHectolitrico;
    bool oficial;            // false en el MVP: "a validar con la norma oficial"
    bool activa;
}

struct Comparacion {
    uint16 descuentoSegunVendedor;   // bps
    uint16 descuentoSegunComprador;  // bps
    uint16 descuentoAplicado;        // bps
    uint8  parametrosFueraTolerancia; // bitmask: qué parámetros difieren más que la tolerancia
    bool   descuentoExcesivo;        // aplicado > calculado con el propio análisis del comprador
    bool   descuentoNoSustentado;    // aplicado > calculado con el análisis del vendedor
    uint64 timestamp;
    bool   realizada;
}
```

### 7.3 Funciones

| Función | Quién la llama | Tipo | Descripción |
|---|---|---|---|
| `registrarOrganizacion(address wallet, Rol rol)` | `ADMIN` | escritura | Da de alta una wallet como `VENDEDOR`, `COMPRADOR` o `ARBITRO`. |
| `publicarTabla(TablaDescuento t)` | `ADMIN` | escritura | Publica una nueva versión de tabla. Las versiones no se editan. |
| `registrarMuestra(string id, bytes32 hashRegistro, Parametros p, bytes32 hashAnalisis, address comprador, string tablaVersion)` | `VENDEDOR` | escritura | Crea la muestra con el análisis del vendedor. Falla si el ID ya existe o la tabla no está activa. Emite `MuestraRegistrada`. |
| `registrarAnalisisComprador(string id, bytes32 hashAnalisis, Parametros p, uint16 descuentoAplicado, Origen origen)` | `COMPRADOR` asignado (origen `PROPIO`) o `VENDEDOR` de la muestra (origen `DECLARADO_POR_VENDEDOR`) | escritura | Registra el análisis del comprador. Solo una vez por muestra. Emite `AnalisisCompradorRegistrado`. |
| `compararAnalisis(string id)` | Cualquier parte de la muestra o `RELAYER` | escritura | Calcula diferencias y descuentos, guarda la `Comparacion`. Requiere ambos análisis. Emite `ComparacionRealizada` y, si hay conflicto, `ConflictoDetectado`. |
| `calcularDescuento(Parametros p, string tablaVersion)` | Cualquiera | `view` | Devuelve el descuento total (bps) y el desglose por parámetro. Función pura de reglas: cualquiera puede reproducir el cálculo. |
| `getMuestra(string id)` | Cualquiera | `view` | Devuelve hash, timestamps, firmantes, análisis, comparación y expedientes. Es lo que usa la verificación. |
| `registrarExpediente(string id, bytes32 hashPdf)` | Partes de la muestra | escritura | Ancla el hash del PDF del expediente. Emite `ExpedienteGenerado`. |
| `verificarHash(string id, bytes32 hashCalculado)` | Cualquiera | `view` | Devuelve `true` si coincide con `hashRegistro`. Atajo para la verificación. |

### 7.4 Lógica de cálculo (descripción)

Para cada parámetro, con su `ReglaParametro`:

```text
si menorEsPeor == false:   exceso = max(0, valor - base)
si menorEsPeor == true:    exceso = max(0, base - valor)
pasos      = techo(exceso / paso)
descuento  = pasos * descuentoPorPaso
```

`descuentoTotal = suma de descuentos por parámetro` (en el MVP aditivo; la norma real puede tener otras reglas: a validar).

`compararAnalisis` además:

- Por parámetro: `|valorVendedor − valorComprador| > toleranciaAnalitica` → marca el bit en `parametrosFueraTolerancia`.
- `descuentoExcesivo = descuentoAplicado > descuentoSegunComprador` → el comprador cobró más de lo que su propio análisis justifica.
- `descuentoNoSustentado = descuentoAplicado > descuentoSegunVendedor` → según la prueba sellada en origen, el descuento es mayor al que corresponde.
- **Conflicto** = `descuentoExcesivo || descuentoNoSustentado || parametrosFueraTolerancia != 0`.

> El contrato **no decide quién tiene razón** sobre el valor real del grano: deja asentados los dos análisis, el cálculo según cada uno y el descuento aplicado. La verdad física la resuelve el re-análisis de la muestra lacrada por el árbitro.

### 7.5 Tabla de descuentos simplificada para trigo

> ⚠️ **TABLA ILUSTRATIVA — A VALIDAR CON LA NORMA OFICIAL.** Los valores de abajo **no son oficiales**; son placeholders para la demo, elegidos para que el caso 0,40 vs 0,80 sea claro. Antes de cualquier uso real hay que reemplazarlos con la norma de comercialización vigente para trigo y con lo que pacten las partes. La tabla es **configurable** (se publica como nueva versión) y en el contrato tiene `oficial = false`.

Versión: `TRIGO-SIMPL-v1` (`oficial = false`)

| Parámetro | Unidad | Base sin descuento | Escalón | Descuento por escalón | Tolerancia analítica | Sentido |
|---|---|---|---|---|---|---|
| Humedad | % | ≤ 14,00 *(a validar)* | 0,10 | 0,15 % *(a validar)* | 0,20 | mayor es peor |
| Granos picados | % | ≤ 0,50 *(a validar)* | 0,10 | 0,50 % *(a validar)* | 0,10 | mayor es peor |
| Granos dañados | % | ≤ 1,00 *(a validar)* | 0,10 | 0,10 % *(a validar)* | 0,20 | mayor es peor |
| Materias extrañas | % | ≤ 0,75 *(a validar)* | 0,10 | 0,10 % *(a validar)* | 0,10 | mayor es peor |
| Peso hectolítrico | kg/hl | ≥ 78,00 *(a validar)* | 0,50 | 0,25 % *(a validar)* | 0,50 | menor es peor |

> Nota: en la comercialización real la humedad suele tratarse con **merma** (secado) y no como rebaja porcentual de calidad; y hay parámetros que definen grado y otros que generan rebaja directa. Todo eso queda **a validar**. El MVP lo simplifica a propósito.

**Aplicado al caso de la demo** (con la tabla ilustrativa y el resto de los parámetros dentro de la base):

| | Granos picados | Exceso sobre base | Descuento calculado |
|---|---|---|---|
| Según acopio | 0,40 % | 0 | **0,00 %** |
| Según molino | 0,80 % | 0,30 (3 escalones) | **1,50 %** |
| Aplicado por el molino | — | — | **4,00 %** |

Resultado: `descuentoExcesivo = true` (4 % > 1,5 %), `descuentoNoSustentado = true` (4 % > 0 %), picados fuera de tolerancia (diferencia 0,40 > 0,10). → **Conflicto**.

### 7.6 Eventos

| Evento | Campos indexados | Otros campos |
|---|---|---|
| `OrganizacionRegistrada` | `wallet` | `rol` |
| `TablaPublicada` | `versionHash` | `version`, `oficial` |
| `MuestraRegistrada` | `idHash`, `vendedor` | `id`, `hashRegistro`, `comprador`, `tablaVersion`, `timestamp` |
| `AnalisisCompradorRegistrado` | `idHash`, `registradoPor` | `hashAnalisis`, `descuentoAplicado`, `origen`, `timestamp` |
| `ComparacionRealizada` | `idHash` | `descuentoSegunVendedor`, `descuentoSegunComprador`, `descuentoAplicado`, `parametrosFueraTolerancia` |
| `ConflictoDetectado` | `idHash`, `vendedor`, `comprador` | `descuentoExcesivo`, `descuentoNoSustentado` |
| `ExpedienteGenerado` | `idHash` | `hashPdf`, `timestamp` |

Los eventos permiten que el backend (o cualquier tercero) reconstruya la historia de una muestra leyendo la blockchain, y son la base del futuro ranking de compradores/vendedores.

### 7.7 Permisos

```mermaid
flowchart TB
    ADMIN[ADMIN<br/>equipo Testigo] -->|registrarOrganizacion<br/>publicarTabla| C[(TestigoRegistry)]
    V[VENDEDOR<br/>wallet del acopio] -->|registrarMuestra<br/>registrarAnalisisComprador origen DECLARADO<br/>compararAnalisis<br/>registrarExpediente| C
    K[COMPRADOR<br/>wallet del molino] -->|registrarAnalisisComprador origen PROPIO<br/>compararAnalisis<br/>registrarExpediente| C
    X[Cualquiera<br/>árbitro, auditor, público] -->|getMuestra<br/>calcularDescuento<br/>verificarHash| C
```

Reglas:

- Solo una wallet con rol `VENDEDOR` puede crear muestras, y queda como su vendedor.
- El análisis del comprador lo puede cargar **el comprador asignado** (`PROPIO`) o, si no hay comprador asignado o no lo cargó, **el vendedor** (`DECLARADO_POR_VENDEDOR`). Ambos casos quedan distinguidos.
- Ningún rol (ni `ADMIN`) puede modificar ni borrar muestras, análisis, comparaciones o expedientes.
- `ADMIN` no puede editar una tabla publicada; solo publicar una nueva versión o desactivarla para muestras **futuras**. Una muestra queda atada a la versión con la que se registró.

### 7.8 Red y herramientas

| Ítem | MVP |
|---|---|
| Red | **Polygon Amoy** (gas más barato y rápido) — alternativa: Sepolia |
| Framework | Hardhat **o** Foundry (definir el equipo; recomendación: Foundry para tests rápidos del cálculo) |
| Verificación | Contrato verificado en el explorador (Polygonscan / Etherscan) para que el jurado vea el código |
| Tests obligatorios | Caso 0,40 vs 0,80; doble registro del mismo ID; permisos; peso hectolítrico "menor es peor"; tabla inactiva |

---

## 8. On-chain vs. off-chain

| Dato | Dónde | Por qué |
|---|---|---|
| ID de la muestra | **On-chain** | Es la clave que une el precinto físico con el registro. |
| Hash SHA-256 del registro completo | **On-chain** | Es la "huella": prueba que nada cambió desde el sellado. |
| Timestamp | **On-chain** (`block.timestamp`) | Prueba independiente de *cuándo* se registró; no depende del reloj del celular. |
| Firma / wallet que registró | **On-chain** (`msg.sender`) | Prueba de *quién* registró. |
| Parámetros de análisis (5 enteros) | **On-chain** | Para que el cálculo de descuento sea reproducible y auditable por cualquiera. |
| Descuento aplicado por el comprador | **On-chain** | Es lo que se compara. |
| Comparación y flags | **On-chain** | El resultado del cálculo queda tan firme como los datos. |
| Tablas de descuento versionadas | **On-chain** | Ninguna parte puede cambiar las reglas después. |
| Hash del PDF del expediente | **On-chain** | El árbitro verifica que el PDF no fue editado. |
| **Foto** | **Off-chain** (servidor o IPFS) | Pesa MB; guardarla on-chain sería carísimo. Su hash entra en el hash del registro, así que cualquier cambio se detecta. |
| GPS, fecha/hora del dispositivo, peso de la carga | **Off-chain** (dentro del hash) | No hacen falta para el cálculo; son datos comerciales sensibles. Quedan protegidos por el hash. |
| Usuarios, mails, contraseñas | **Off-chain** | Datos personales. Nunca a una red pública. |
| Razón social, CUIT | **Off-chain** | Privacidad comercial; on-chain solo aparece una dirección. |
| PDF del expediente | **Off-chain** | Se comparte con el árbitro; on-chain solo su hash. |
| Claves privadas de las wallets | **KMS / secret manager** | Nunca en la base de datos ni en el código. |

```mermaid
flowchart LR
    subgraph OFF[Off-chain]
        F[Foto]
        G[GPS + fecha/hora + peso]
        U[Usuarios y organizaciones]
        P[PDF expediente]
    end
    subgraph ON[On-chain]
        H[Hash SHA-256]
        I[ID muestra]
        T[Timestamp + firma]
        A[Parámetros de análisis]
        D[Descuentos y flags]
        HP[Hash del PDF]
    end
    F --> H
    G --> H
    A --> H
    P --> HP
```

**IPFS vs. servidor propio**: en el MVP alcanza con un bucket/servidor propio (más simple). IPFS (vía un servicio de pinning) suma que la foto se pueda recuperar aunque Testigo desaparezca, y su CID ya es un hash del contenido. Recomendación: **servidor propio en la demo, IPFS como opción configurable** si el equipo llega.

> Tradeoff de privacidad: en una red pública, los parámetros de calidad asociados a una dirección son visibles. En el MVP lo aceptamos (no incluyen precio ni identidad legible). En producción se evalúa guardar solo hashes on-chain y hacer el cálculo verificable de otra forma, o usar una red permisionada. Ver [Roadmap](#14-roadmap).

---

## 9. API del backend

Base: `/api/v1`. JSON. Autenticación con JWT (cookie httpOnly) salvo los endpoints públicos. Los errores siguen el formato `{ "error": { "codigo": "...", "mensaje": "..." } }`.

### 9.1 Autenticación y organizaciones

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `POST` | `/auth/registro` | — | Alta de usuario (mail, contraseña, nombre) + organización o código de invitación. Si crea organización, se genera su wallet custodial. |
| `POST` | `/auth/login` | — | Devuelve sesión. |
| `POST` | `/auth/logout` | Usuario | Cierra sesión. |
| `GET` | `/me` | Usuario | Usuario + organización (sin datos de wallet salvo la dirección). |
| `POST` | `/organizaciones/:id/invitaciones` | `ADMIN_ORG` | Invita usuarios a la organización. |
| `GET` | `/organizaciones?tipo=MOLINO&q=` | Usuario | Buscar comprador para asignar a una muestra. |

### 9.2 Precintos / QR

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `POST` | `/precintos/lotes` | Vendedor | Genera N IDs consecutivos reservados para la organización. |
| `GET` | `/precintos/lotes/:loteId/pdf` | Vendedor | PDF imprimible con los QR (cada QR codifica la URL `/verificar/MUESTRA-XXXX`). |

### 9.3 Muestras

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `POST` | `/muestras` | Vendedor | `multipart/form-data`: foto + JSON (id, análisis, peso, GPS, fecha/hora, comprador opcional, tabla). Guarda foto, calcula hash, llama a `registrarMuestra`. Devuelve estado y tx. |
| `GET` | `/muestras?estado=&rol=` | Usuario | Lista de muestras de mi organización (como vendedor o comprador). |
| `GET` | `/muestras/:id` | Parte de la muestra | Detalle completo. |
| `GET` | `/muestras/:id/verificacion` | Público | Recalcula hash, lo compara con `getMuestra` y devuelve `VERIFICADO` / `ALTERADO` / `NO_ENCONTRADO` + datos visibles (fecha, lugar, organización, foto, links al explorador). |

### 9.4 Análisis

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `POST` | `/muestras/:id/analisis-comprador` | Comprador asignado | Análisis + descuento aplicado. Llama a `registrarAnalisisComprador` (origen `PROPIO`) y luego a `compararAnalisis`. |
| `POST` | `/muestras/:id/analisis-declarado` | Vendedor de la muestra | Análisis del comprador transcripto de la liquidación + adjunto. Origen `DECLARADO_POR_VENDEDOR`. |

### 9.5 Comparación y descuentos

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `GET` | `/muestras/:id/comparacion` | Parte / público con token | Tabla por parámetro, descuentos y flags (leídos del contrato, cacheados). |
| `POST` | `/descuentos/simular` | Usuario | Calcula un descuento con `calcularDescuento` (view) sin registrar nada. Útil para el operario. |
| `GET` | `/tablas` | Usuario | Tablas de descuento disponibles, con la marca "a validar con la norma oficial". |
| `POST` | `/tablas` | Admin Testigo | Publica una nueva versión (llama a `publicarTabla`). |

### 9.6 Expedientes

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `POST` | `/muestras/:id/expediente` | Parte de la muestra | Genera el PDF, calcula su hash, llama a `registrarExpediente`, devuelve URL de descarga. |
| `GET` | `/expedientes/:expId/pdf` | Parte / árbitro con link | Descarga del PDF. |

### 9.7 Demo (solo entorno de demo)

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `POST` | `/demo/alterar/:id` | Admin Testigo | Cambia un dato off-chain (ej. granos picados 0,40 → 0,90) para mostrar ❌ Alterado. **Deshabilitado fuera de la demo.** |
| `POST` | `/demo/reset` | Admin Testigo | Restaura datos semilla. |

### 9.8 Arquitectura

```mermaid
flowchart LR
    subgraph Cliente
        W[Next.js PWA<br/>celular / tablet / PC]
    end
    subgraph Backend[Backend Node.js TS]
        API[API REST]
        H[Servicio de hashing<br/>JCS + SHA-256]
        WAL[Servicio de wallets<br/>custodiales + relayer]
        PDF[Generador PDF]
        IDX[Indexador de eventos]
    end
    DB[(PostgreSQL)]
    FS[(Storage fotos/PDF<br/>servidor o IPFS)]
    KMS[(KMS / secret manager)]
    BC[(Testnet<br/>TestigoRegistry)]
    EXP[Explorador de bloques]

    W --> API
    API --> H
    API --> WAL
    API --> PDF
    API --> DB
    API --> FS
    WAL --> KMS
    WAL --> BC
    IDX --> BC
    IDX --> DB
    PDF -. links .-> EXP
```

---

## 10. Pantallas de la app

App web responsive / **PWA** (pensada para usar desde el celular en planta). Lenguaje simple, botones grandes, nada de jerga cripto.

### Mapa de navegación

```mermaid
flowchart TD
    L[Login] --> H[Inicio: mis muestras]
    H --> R[Registrar muestra]
    H --> S[Escanear QR]
    S --> V[Muestra verificada]
    V --> CA[Cargar análisis del comprador]
    H --> D[Detalle de muestra]
    D --> AD[Cargar análisis declarado]
    D --> C[Comparación]
    CA --> C
    AD --> C
    C --> E[Generar expediente]
    P[Verificación pública<br/>sin login] -.-> V
```

### 10.1 Login

- Mail + contraseña. "¿Olvidaste tu contraseña?". Alta de cuenta con invitación de la organización.

### 10.2 Inicio — Mis muestras

- Lista con ID, fecha, comprador, estado (chip de color: Sellada / Verificada / Sin conflicto / ⚠️ En conflicto).
- Botones grandes: **"Registrar muestra"** (vendedor) y **"Escanear QR"** (comprador).

### 10.3 Registrar muestra (vendedor) — wizard de 4 pasos

1. **Precinto**: escanear el QR del precinto (o tipear el ID). Muestra "MUESTRA-0231".
2. **Foto**: cámara en vivo con guía ("que se vea el QR"). Se registran fecha, hora y GPS automáticamente; si el GPS no está disponible, se avisa y se marca.
3. **Análisis y carga**: humedad, granos picados, granos dañados, materias extrañas, peso hectolítrico, peso de la carga (kg). Comprador (opcional), carta de porte, patente. Tabla de descuentos (por defecto `TRIGO-SIMPL-v1`, con el aviso "a validar con la norma oficial").
4. **Confirmar y sellar**: resumen + botón "Sellar muestra". Resultado: pantalla verde **"✅ Muestra sellada"** con fecha/hora. (Detalle técnico plegado: "Ver comprobante" → link al explorador.)

### 10.4 Escanear QR (comprador)

- Abre la cámara. Al leer el QR muestra la **ficha de la muestra**:
  - Estado grande: **✅ Verificado** (verde) o **❌ Alterado** (rojo, "Los datos no coinciden con el registro original").
  - Foto de la muestra sellada, fecha, hora, mapa con el punto GPS, organización que la registró, análisis del vendedor.
  - Checklist para el operario: "¿El precinto está intacto?" Sí / No (si es No, queda registrado como observación).
  - Botón **"Cargar mi análisis"**.

### 10.5 Cargar análisis (comprador / declarado)

- Mismos 5 parámetros + **descuento aplicado (%)**.
- Vista previa en vivo: "Según la tabla acordada, tu análisis implica un descuento de X %".
- Versión "declarado por el vendedor": además pide adjuntar la foto/PDF de la liquidación y muestra la leyenda "Datos transcriptos por el vendedor desde la liquidación del comprador".

### 10.6 Ver comparación

| Parámetro | Acopio | Molino | Diferencia | Tolerancia | Estado |
|---|---|---|---|---|---|
| Granos picados | 0,40 % | 0,80 % | 0,40 | 0,10 | ⚠️ Fuera de tolerancia |
| Humedad | 13,50 % | 13,60 % | 0,10 | 0,20 | ✅ |
| … | … | … | … | … | … |

Debajo, tres números grandes:

- **Descuento según el análisis del acopio: 0,00 %**
- **Descuento según el análisis del molino: 1,50 %**
- **Descuento aplicado por el molino: 4,00 %** → ⚠️ "El descuento aplicado es mayor al que surge de la tabla acordada."

Aviso fijo: *"Tabla ilustrativa TRIGO-SIMPL-v1 — a validar con la norma oficial."*

Botón: **"Generar expediente para la Cámara Arbitral"**.

### 10.7 Generar expediente

- Vista previa del PDF y botón "Descargar". Contenido del PDF:
  1. Carátula: ID de la muestra, partes, fechas, estado del conflicto.
  2. Foto de la muestra sellada con fecha, hora y GPS.
  3. Análisis del vendedor y del comprador, con origen (propio / declarado).
  4. Tabla comparativa y cálculo de descuentos, con la versión de tabla aplicada.
  5. Prueba de integridad: hashes, timestamps on-chain, wallets firmantes y **links a cada transacción** en el explorador.
  6. Instrucciones de verificación independiente (cómo recalcular el hash) y QR a la página pública.
  7. Recordatorio: "La muestra física se conserva lacrada con el precinto MUESTRA-0231 para re-análisis".

### 10.8 Verificación pública (sin login)

- `testigo.app/verificar/MUESTRA-0231`: estado (✅/❌), fecha, organización, links a transacciones. Pensada para el árbitro o cualquier tercero.

---

## 11. Seguridad y supuestos

### 11.1 Qué garantiza la blockchain y qué NO

| ✅ Garantiza | ❌ No garantiza |
|---|---|
| Que el registro **no fue modificado** después de sellarse. | Que el dato cargado **sea verdadero** (el acopio podría cargar 0,40 cuando era 0,80). |
| **Cuándo** se registró (timestamp del bloque). | Que la muestra de la bolsita represente la carga entera. |
| **Quién** lo registró (firma de la wallet de la organización). | Que la foto corresponda a esa carga (sin otros controles). |
| Que el cálculo del descuento sigue **reglas públicas** e iguales para ambos. | Que la tabla de descuentos sea la norma oficial (la del MVP **no lo es**). |
| Que el expediente PDF no fue editado (hash anclado). | Que el árbitro o las partes acepten la prueba (eso es contractual/legal). |

### 11.2 Cómo se cubre lo que la blockchain no cubre

| Riesgo | Mitigación |
|---|---|
| El vendedor carga un análisis falso | **Precinto + re-análisis**: la muestra física queda lacrada; el árbitro la vuelve a analizar. Mentir queda expuesto. |
| Se cambia la muestra antes de cerrarla | Foto con QR visible + fecha/hora/GPS en el momento de la carga; procedimiento de muestreo en presencia del transportista (roadmap: firma del chofer). |
| Se abre la bolsa en el viaje | El precinto de seguridad se rompe al abrirse; el comprador lo constata al escanear. |
| Se reutiliza un precinto | Cada ID se registra una sola vez on-chain (el contrato rechaza duplicados). |
| Se altera la foto o los datos en el servidor | El hash recalculado no coincide → ❌ Alterado. |
| GPS / reloj del celular falseados | El timestamp de referencia es el del bloque. El GPS es evidencia complementaria, no prueba absoluta. Se registra la precisión del GPS. |
| El comprador carga un análisis falso | Mismo mecanismo: su análisis queda firmado y la muestra lacrada permite re-análisis. |
| El vendedor transcribe mal la liquidación | Queda marcado como `DECLARADO_POR_VENDEDOR` con el adjunto; el árbitro coteja con la liquidación original. |

### 11.3 Seguridad de la plataforma

| Área | Medida |
|---|---|
| Contraseñas | Hash con argon2/bcrypt, rate limiting en login. |
| Wallets custodiales | Claves en KMS/secret manager, una wallet por organización, nunca expuestas al frontend. Tesorería separada para fondear gas. |
| Relayer | Solo puede firmar en nombre de la organización del usuario autenticado; cada llamada on-chain queda logueada con el usuario. |
| Contrato | Sin funciones de borrado/edición; control de roles; tests de permisos; contrato verificado en el explorador. |
| Endpoints de demo | Deshabilitados por variable de entorno fuera de la demo. |
| Datos personales | Nunca on-chain. |
| Storage | Fotos con URL firmada / acceso por parte; la integridad la da el hash, no el storage. |

### 11.4 Supuestos

1. Las partes pactan en el contrato de compraventa usar Testigo (o al menos aceptar el expediente como prueba) y la versión de tabla.
2. Existe un procedimiento de muestreo razonable en origen y se usan precintos de seguridad con QR.
3. La muestra lacrada se conserva hasta que se cierre la operación.
4. La custodia de claves por parte de Testigo es aceptable para el usuario (como un banco custodia fondos). Testigo **no puede** alterar registros pasados, aunque custodie las claves.
5. Para la hackatón se usa testnet; los costos de gas en producción se asumen bajos en una L2/sidechain.

---

## 12. Plan de la demo

Duración objetivo: **3–4 minutos** de demo dentro del pitch. Dos dispositivos (o dos pestañas): **"Acopio La Esperanza"** y **"Molino del Sur"** (nombres ficticios).

### 12.1 Preparación

- [ ] Contrato desplegado y verificado en testnet, con tabla `TRIGO-SIMPL-v1` publicada.
- [ ] Organizaciones de demo creadas y wallets fondeadas.
- [ ] Una bolsita real con trigo y un precinto con QR `MUESTRA-0231` impreso.
- [ ] Datos de respaldo pre-cargados (`MUESTRA-0230`) por si falla la red en vivo.
- [ ] Video grabado de toda la demo como plan C.
- [ ] Explorador de bloques abierto en una pestaña.

### 12.2 Guion

| # | Momento | Qué se muestra | Qué se dice |
|---|---|---|---|
| 1 | El problema | Slide: 0,40 vs 0,80 y rebaja del 4 % | "Hoy el que compra mide, calcula y decide." |
| 2 | Sellado | En el celular del acopio: escanear precinto, foto de la bolsita, cargar picados 0,40 %, sellar | "En la carga, la muestra queda lacrada y su huella queda en blockchain." |
| 3 | Prueba | "✅ Muestra sellada" y, plegado, el link a la transacción en el explorador | "Esto ya no lo puede cambiar nadie. Ni nosotros." |
| 4 | Llegada | En la pantalla del molino: escanear el QR → "✅ Verificado" | "El molino ve exactamente lo que salió del acopio." |
| 5 | Análisis molino | Carga picados 0,80 % y descuento aplicado 4 % | "El molino carga su análisis, también queda firmado." |
| 6 | Comparación | Tabla con ⚠️ y los tres números: 0 % / 1,5 % / 4 % | "Incluso con su propio análisis, el descuento correcto sería 1,5 %, no 4 %." |
| 7 | Alteración (efecto) | Llamar a `/demo/alterar` cambiando el 0,40 → 0,20 y re-escanear → "❌ Alterado" | "Si alguien toca un solo dato, se nota." |
| 8 | Expediente | Generar y abrir el PDF | "Y si hay conflicto, el acopio va a la Cámara Arbitral con todas las pruebas y la muestra lacrada para re-analizar." |
| 9 | Cierre | Slide del pitch | "Hoy, el que compra decide cuánto vale tu grano. Con Testigo, lo decide una prueba que nadie puede cambiar." |

> Aclarar siempre en la demo que la tabla es **ilustrativa y a validar con la norma oficial**.

### 12.3 Plan B

| Falla | Respuesta |
|---|---|
| La testnet está lenta | Mostrar la UI con estado "Sellando…" y pasar a la muestra pre-cargada `MUESTRA-0230`. |
| Sin internet | Video grabado. |
| No lee el QR | Tipear el ID manualmente. |

---

## 13. Reparto de tareas

Equipo sugerido de 4 personas (ajustar según el equipo real).

| Rol | Responsable de | Entregables |
|---|---|---|
| **Contrato** | `TestigoRegistry`, tabla ilustrativa, tests, deploy y verificación | Contrato en testnet, ABI, direcciones, tests del caso demo |
| **Backend** | API, hashing canónico, wallets custodiales/relayer, storage de fotos, PDF, indexador | API documentada, script de seed de demo, endpoints de demo |
| **Frontend** | PWA Next.js: login, wizard de registro, escáner QR, comparación, expediente, verificación pública | App deployada, flujo completo en celular |
| **Pitch / producto** | Pitch, slides, guion de la demo, precintos y bolsita física, video de respaldo, preguntas del jurado | Deck, video, kit físico, ensayo cronometrado |

### Dependencias y orden

```mermaid
gantt
    title Plan de la hackatón (orientativo)
    dateFormat  HH:mm
    axisFormat  %H:%M
    section Contrato
    Structs, roles y registrarMuestra          :c1, 09:00, 3h
    Cálculo de descuento y comparación + tests  :c2, after c1, 4h
    Deploy y verificación en testnet            :c3, after c2, 1h
    section Backend
    Auth, organizaciones y wallets              :b1, 09:00, 3h
    Hashing canónico y storage de fotos         :b2, after b1, 2h
    Integración con contrato (ABI mock primero) :b3, after b2, 3h
    PDF del expediente y endpoints de demo      :b4, after b3, 2h
    section Frontend
    Login, inicio y wizard de registro          :f1, 09:00, 4h
    Escáner QR y verificación                   :f2, after f1, 2h
    Comparación y expediente                    :f3, after f2, 3h
    section Pitch
    Guion, slides y kit físico                  :p1, 09:00, 5h
    Video de respaldo y ensayos                 :p2, after p1, 4h
```

Acuerdos para no bloquearse:

1. **Primera hora**: congelar el **ABI** del contrato y el **formato del payload canónico** (sección 6.3). Backend trabaja contra un mock del contrato hasta que esté desplegado.
2. **Contrato de API** (sección 9) como fuente de verdad entre frontend y backend; frontend arranca con datos mock.
3. Un solo `.env.example` con red, dirección del contrato y flags de demo.

---

## 14. Roadmap

```mermaid
flowchart LR
    MVP[MVP<br/>trigo, acopio a molino,<br/>carga manual, testnet] --> V1
    V1[V1<br/>tablas oficiales validadas,<br/>todos los granos,<br/>exportadores, mainnet L2] --> V2
    V2[V2<br/>integración con laboratorios<br/>y equipos como ZoomAgri,<br/>API para sistemas de acopio] --> V3
    V3[V3<br/>ranking de compradores y vendedores,<br/>arbitraje dentro de la app,<br/>otros productos]
```

| Línea | Descripción |
|---|---|
| **Tablas oficiales** | Reemplazar la tabla ilustrativa por las normas de comercialización vigentes, validadas con especialistas, para cada grano. |
| **Más granos y tramos** | Maíz, soja, girasol, cebada. Tramos productor → acopio y acopio → exportador/puerto. |
| **Otros productos** | **Leche** (grasa, proteína, recuento bacteriano en la usina), **hacienda** (peso y rendimiento en frigorífico), **miel** (humedad, HMF, color en el exportador), **frutas** (calibre, defectos en empaque/exportación). Mismo patrón: muestra sellada en origen + análisis en destino + reglas de descuento. |
| **Integración con laboratorios y equipos** | Que el análisis llegue firmado directamente desde el laboratorio o desde equipos de medición como **ZoomAgri**, sin carga manual → menos espacio para errores o manipulación. |
| **Integración con sistemas de acopio** | API/conectores para que el registro salga del sistema de gestión del acopio sin doble carga. |
| **Ranking de compradores y vendedores** | Indicador público u opt-in basado en el historial de diferencias: "este molino descuenta en promedio X puntos más que lo que surge de los análisis de origen". Incentiva el comportamiento justo de ambos lados. |
| **Arbitraje integrado** | La Cámara Arbitral recibe el expediente en la app, registra el resultado del re-análisis on-chain y cierra el caso. |
| **Wallets propias y meta-transacciones** | Paymaster / ERC-4337 para que el gas lo pague Testigo sin custodiar claves; opción de wallet propia para usuarios avanzados. |
| **Privacidad** | Solo hashes on-chain y cálculo verificable off-chain (o red permisionada) para que los datos de calidad no sean públicos. |
| **Modo offline** | Captura sin señal en planta y sellado al recuperar conexión (con marca de "capturado offline"). |
| **Firma del transportista** | El chofer confirma en la app que presenció el muestreo y el precintado. |

### Modelo de negocio (hipótesis)

| Opción | Quién paga |
|---|---|
| Suscripción mensual por planta | Acopio (el más interesado en tener prueba) |
| Pago por muestra sellada | Acopio / productor |
| Licencia institucional | Federación de Acopiadores, cámaras, bolsas |
| API para laboratorios y equipos | Laboratorios / fabricantes de equipos |

---

## 15. Diferencial

| Solución | Qué hace | Qué le falta |
|---|---|---|
| **ZoomAgri** y equipos de medición | Mide calidad de forma rápida y objetiva. | El dato queda en el sistema de quien lo mide; no es una **prueba compartida** entre las partes ni calcula el descuento acordado de forma neutral. |
| **Sistemas de gestión de acopio** | Calculan descuentos y liquidaciones. | Lo hacen **en su propio sistema**, con sus propias reglas, editables por quien las administra. |
| **Laboratorios / análisis independiente** | Análisis confiable. | Llega tarde y, con la cláusula "análisis molino", puede no tener valor. Además, depende de que la muestra se haya conservado sin manipulación. |
| **Planillas, fotos, WhatsApp** | Algo de registro. | Se pueden discutir: no prueban cuándo, quién ni que no se modificó. |
| **Testigo** | Prueba **neutral, compartida e inmutable** de la calidad en origen + comparación automática con reglas públicas + expediente para el árbitro + muestra física lacrada. | — |

**En una línea:** otros miden o calculan; **Testigo es la prueba que ninguna de las dos partes controla**. Y no compite con ZoomAgri: lo complementa (un equipo así puede ser la fuente del análisis que Testigo sella).

---

## 16. Preguntas probables del jurado

| Pregunta | Respuesta |
|---|---|
| **¿Por qué blockchain y no una base de datos?** | Porque la base de datos la controla alguien: el molino, el acopio o nosotros. La prueba sirve justamente porque **ninguna de las partes —ni Testigo— la puede cambiar** y cualquiera la puede verificar, incluso si Testigo deja de existir. |
| **¿Y si el acopio carga un dato falso?** | La blockchain no garantiza que el dato sea verdadero; garantiza que no cambió. Para la verdad está la **muestra lacrada**: el árbitro la re-analiza. Si el acopio mintió, queda expuesto con su propia firma. Por eso a nadie le conviene mentir. |
| **¿Qué pasa si el molino no usa Testigo?** | Sirve igual. El acopio sella su prueba en origen y, cuando llega la liquidación, carga lo que dice el molino (queda marcado como "declarado"). Con eso arma el expediente para la Cámara. |
| **¿El productor tiene que saber de cripto?** | No. Entra con mail y contraseña y ve "Verificado". Las wallets y el gas los manejamos nosotros. |
| **¿Quién paga el gas y cuánto cuesta?** | Testigo, incluido en la suscripción. En redes como Polygon el costo por registro es de centavos (a confirmar con mediciones en producción), contra descuentos de miles de dólares por camión. |
| **¿Si ustedes custodian las wallets, no podrían falsificar registros?** | Podríamos firmar registros **nuevos**, pero no cambiar los existentes, que tienen su timestamp. Y el registro siempre se cruza con la muestra física. En el roadmap está la opción de wallets propias / paymaster para eliminar la custodia. |
| **¿La tabla de descuentos es la oficial?** | No, y lo decimos explícitamente: es una tabla simplificada e ilustrativa, **a validar con la norma oficial**. Es configurable y versionada; la oficial se carga como una nueva versión. |
| **¿Tiene validez legal?** | Testigo genera evidencia (registro con fecha cierta tecnológica, firma, foto, muestra lacrada). Su peso depende de que las partes lo pacten en el contrato y de cómo lo valore la Cámara Arbitral. El objetivo es que se incorpore como cláusula: "la muestra sellada en Testigo es la muestra de referencia". |
| **¿Y si cambian la muestra antes de precintarla?** | Ese es el momento crítico y por eso hay foto con QR visible, fecha, hora y GPS. En el roadmap: firma del chofer como testigo presencial. Igual que hoy, el muestreo en origen requiere un procedimiento. |
| **¿Y si se rompe el precinto en el viaje?** | Se ve al escanear y queda registrado. Esa muestra pierde valor como contraprueba, pero el registro del análisis en origen sigue siendo válido como evidencia. |
| **¿Por qué no manejan el precio?** | Porque el precio ya se pacta en el contrato de compraventa y no es donde está el conflicto. Nos enfocamos en la calidad y el descuento, que es donde hoy decide una sola parte. |
| **¿No es esto lo mismo que ZoomAgri?** | No. ZoomAgri mide; Testigo hace que la medición sea una **prueba compartida y neutral**. Son complementarios: un ZoomAgri en el acopio podría ser la fuente del análisis que Testigo sella. |
| **¿Qué pasa con la privacidad? Los datos están en una red pública.** | On-chain no hay nombres, CUIT, precios ni fotos: solo hashes, una dirección y parámetros de calidad. En producción evaluamos dejar solo hashes on-chain o una red permisionada. |
| **¿Qué pasa si no hay señal en el campo?** | MVP: requiere conexión al sellar. Roadmap: captura offline con sellado al recuperar señal, marcado como tal. |
| **¿Cuál es el modelo de negocio?** | Suscripción por planta de acopio o pago por muestra; licencias institucionales para federaciones y cámaras; API para laboratorios y equipos. |
| **¿Por qué lo adoptaría un molino?** | Porque reduce reclamos y arbitrajes, mejora su reputación (ranking) y le da a él también una prueba de lo que recibió. Un molino que descuenta justo no tiene nada que perder. |
| **¿Escala a otros productos?** | Sí: el patrón muestra sellada en origen + análisis en destino + reglas de descuento aplica a leche, hacienda, miel y frutas. |

---

## 17. Glosario

| Término | Significado |
|---|---|
| **Acopio** | Empresa que recibe, almacena y comercializa granos de productores. |
| **Análisis molino** | Cláusula por la cual el análisis del molino es el que vale, sin posibilidad de análisis independiente. |
| **Cámara Arbitral** | Institución que resuelve disputas comerciales de granos, incluyendo calidad. |
| **Granos picados** | Granos dañados por insectos. Parámetro de calidad. |
| **Peso hectolítrico (PH)** | Peso de un hectolitro de grano (kg/hl). Indicador de calidad; menor es peor. |
| **Precinto de seguridad** | Cierre que se rompe al abrirse; evidencia de manipulación. |
| **Hash (SHA-256)** | Huella digital de un conjunto de datos. Si cambia un solo dato, cambia el hash. |
| **On-chain / off-chain** | Guardado en la blockchain / fuera de ella (servidor, IPFS). |
| **Wallet custodial** | Cuenta de blockchain cuyas claves administra Testigo en nombre del usuario. |
| **Gas** | Costo de ejecutar una transacción en la blockchain. |
| **Testnet** | Red de prueba de una blockchain, sin valor económico real. |
| **Expediente** | PDF con todas las pruebas de una muestra para presentar ante el árbitro. |
| **Basis points (bps)** | Centésimas de punto porcentual. 4 % = 400 bps. |
