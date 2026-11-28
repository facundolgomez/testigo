# Testigo — Backlog del MVP

Ruta para ir de 11:00 a 18:00. Las tareas se hacen **en orden dentro de cada carril** y cada una es un pedazo chico, pensado para pedírselo a Claude de a uno. Todo el detalle técnico está en [SPEC-TECNICO.md](SPEC-TECNICO.md).

**Carriles:** **A** = blockchain + backend (con Claude) · **B** = frontend · **C** = pitch, demo y QA

**Prioridad:** 🔴 sin esto no hay demo · 🟡 suma mucho · ⚪ solo si sobra tiempo

**Cómo usarlo:** al empezar una tarea, cambiar `[ ]` por `[~]`; al terminarla, por `[x]`. Para pedírsela a Claude alcanza con decir *"hacé la tarea A3 del backlog"*.

---

## Checkpoints (go / no-go)

| Hora | Tiene que estar | Si no está… |
|---|---|---|
| **11:30** | Repo armado, Supabase creado, hash congelado (A0), faucet pedido | Se sigue igual, pero C insiste con el faucet. |
| **13:30** | Contrato con los tests en verde (A3) | Se recorta: sin `registrarExpediente` y sin origen declarado. |
| **15:00** | Contrato en Amoy + `POST /api/muestras` andando | Se demo en red local desde la notebook. |
| **16:30** | Demo completa de punta a punta en Vercel. **Se congelan las funcionalidades.** | Se corta lo ⚪ y lo 🟡 que falte. Solo se arreglan errores. |
| **17:45** | Video de respaldo grabado y ensayo con cronómetro | — |

---

## Fase 0 — Setup (11:00–11:30)

- [x] **S1** 🔴 (A) Crear la estructura del repo (`contracts/`, `app/`, `supabase/`) y el `.gitignore` con `.env`, `.env.local` y `node_modules`. *Listo cuando:* el primer commit no tiene secretos.
- [x] **S2** 🔴 (B) ~~`npx create-next-app@latest app` con TypeScript, Tailwind y App Router~~ (ya creada: Next 15, `src/`, vitest). Falta: página de inicio "Testigo". Repo conectado a Vercel con **Root Directory = `app`**. *Listo cuando:* la URL de Vercel abre en el celular.
- [x] **S3** 🔴 (C) Crear el proyecto en Supabase, correr `supabase/schema.sql`, crear el bucket privado `fotos` y los usuarios `acopio@demo.test` y `molino@demo.test` en el panel de Auth. *Listo cuando:* las tablas existen y los dos usuarios pueden loguearse.
- [x] **S4** 🔴 (A) Crear una **wallet nueva solo para testnet** en MetaMask, que no se use para nada más. Agregar la red Amoy y pedir POL en un faucet (faucet.polygon.technology o el de Alchemy). *Listo cuando:* la wallet tiene saldo. Si a las 13:00 sigue sin saldo, probar Base Sepolia. **La clave privada va solo a archivos `.env`, nunca al chat ni al repo.**
- [ ] **S5** 🟡 (C) Crear una cuenta en Etherscan y generar la API key (sirve para verificar el contrato).

## Carril A — Blockchain + backend

### Contrato (11:30–13:30)

- [x] **A0** 🔴 Congelar el formato del hash: `app/src/lib/numeros.ts` (`aEntero`, `aTexto`) y `app/src/lib/hash.ts` (`armarPayloadMuestra`, `armarPayloadAnalisis`, `sha256Hex`), con tests. *Listo cuando:* el mismo input da siempre el mismo hash y "0,40" da 40. **B y A no cambian esto después sin avisar.**
- [x] **A1** 🔴 Inicializar Hardhat en `contracts/` (toolbox viem + OpenZeppelin). *Listo cuando:* `npx hardhat compile` corre sin errores.
- [x] **A2** 🔴 `TestigoRegistry.sol` según la sección 4 del spec técnico: structs, tabla en el constructor, `calcularDescuento`, `registrarMuestra`, `registrarAnalisisComprador` (con la comparación adentro), los getters, `verificarHash` y los eventos.
- [x] **A3** 🔴 Los 6 tests de la sección 4.6. *Listo cuando:* `npx hardhat test` da todo en verde, y el caso de la demo da 0 / 150 / 400 con conflicto.
- [x] **A4** 🔴 `scripts/deploy.ts`: despliega, imprime la dirección y copia el ABI a `app/src/abi/`. Probarlo contra la red local (`npx hardhat node`).
- [x] **A5** 🔴 Deploy en Amoy (requiere S4). *Listo cuando:* el contrato se ve en amoy.polygonscan.com.
- [ ] **A6** 🟡 Verificar el contrato en Polygonscan (requiere S5). *Listo cuando:* la pestaña "Contract" muestra el código fuente.

### Backend (13:30–16:00)

- [x] **A7** 🔴 `lib/supabase.ts` (cliente con service role) + helper `usuarioDesdeRequest(req)` que valida el Bearer y devuelve el perfil y la organización. Ruta `GET /api/me`. — *Probado end-to-end (`npm run probar-api`) contra Supabase + red local.*
- [x] **A8** 🔴 `lib/chain.ts` con viem: las funciones de la sección 7.1. *Listo cuando:* un script de prueba registra una muestra en la red local y `verificarHash` da true.
- [x] **A9** 🔴 `POST /api/muestras`: subir la foto, calcular el hash de la foto, insertar, calcular el hash del registro, llamar a `registrarMuestra` y guardar la tx. *Listo cuando:* con curl o Postman queda la fila en Supabase y la tx en el explorador. — *Probado end-to-end (`npm run probar-api`) contra Supabase + red local.*
- [x] **A10** 🔴 `GET /api/verificar/:id` (público): recalcular y llamar a `verificarHash`. *Listo cuando:* da `VERIFICADO` para la 0231. — *Probado end-to-end (`npm run probar-api`) contra Supabase + red local.*
- [x] **A11** 🔴 `POST /api/demo/alterar/:id` y `/api/demo/reset/:id`, protegidos con `DEMO_MODE`. *Listo cuando:* alterar → `ALTERADO`; reset → `VERIFICADO`. — *Probado end-to-end (`npm run probar-api`) contra Supabase + red local.*
- [x] **A12** 🔴 `POST /api/muestras/:id/analisis`: inserta, hashea, llama a `registrarAnalisisComprador`, lee `getComparacion` y la guarda en `comparacion`. *Listo cuando:* el caso de la demo devuelve 0 / 150 / 400 y conflicto. — *Probado end-to-end (`npm run probar-api`) contra Supabase + red local.*
- [x] **A13** 🔴 `GET /api/muestras` y `GET /api/muestras/:id` (con signed URL de la foto y la comparación). — *Probado end-to-end (`npm run probar-api`) contra Supabase + red local.*
- [x] **A14** 🔴 `GET /api/organizaciones?tipo=MOLINO`. — *Probado end-to-end (`npm run probar-api`) contra Supabase + red local.*
- [ ] **A15** 🔴 Cargar todas las variables de entorno en Vercel y probar las rutas de A9 a A13 contra Amoy desde el deploy.
- [x] **A16** 🟡 Script `seed-demo` que deja la `MUESTRA-0230` sellada y analizada en Amoy (el respaldo de la demo). — *Probado en red local (idempotente). Falta correrlo contra Amoy después de A5: `npm run seed-demo` con .env.local apuntando a Amoy.*
- [x] **A17** 🟡 Origen `DECLARADO_POR_VENDEDOR`: cuando el que llama es el vendedor, se acepta con ese origen. — *Probado end-to-end (`npm run probar-api`) contra Supabase + red local.*
- [ ] **A18** ⚪ Expediente: el hash de la página imprimible y `registrarExpediente`.

## Carril B — Frontend

### Con mocks (11:30–15:00)

- [x] **B1** 🔴 (innecesario: se conectó directo a la API real) `src/mocks/` con respuestas falsas que respetan las formas de la sección 7 del spec (muestra 0231, verificación, comparación 0 / 150 / 400). Un `src/lib/api.ts` con un flag `USE_MOCKS`.
- [x] **B2** 🔴 Layout base para celular: botones grandes, chips de estado, header con la organización. Componente `<EstadoGrande estado="VERIFICADO|ALTERADO" />`.
- [x] **B3** 🔴 `/login` con Supabase Auth. Guardar la sesión y mandar `Authorization: Bearer` en `api.ts`.
- [x] **B4** 🔴 `/` "Mis muestras": lista y botón según el tipo de organización.
- [x] **B5** 🔴 `/muestras/nueva` paso 1: escanear el QR con `html5-qrcode` o tipear el ID. El QR trae una URL: hay que extraer `MUESTRA-XXXX`.
- [x] **B6** 🔴 Paso 2: foto con `<input type="file" accept="image/*" capture="environment">` + `navigator.geolocation` + hora. Si no hay GPS, avisar y seguir.
- [x] **B7** 🔴 Paso 3: los 5 parámetros (aceptan coma), el peso de la carga y un select de comprador. Aviso "Tabla ilustrativa — a validar con la norma oficial".
- [x] **B8** 🔴 Paso 4: resumen + "Sellar muestra" → estado "Sellando…" → pantalla verde "✅ Muestra sellada" + "Ver comprobante" plegado (link al explorador).
- [x] **B9** 🔴 `/escanear` → redirige a `/muestras/:id`. Con input manual como plan B.
- [x] **B10** 🔴 `/muestras/:id`: estado grande, foto, fecha, GPS (texto o link a Google Maps), análisis del vendedor y botón "Cargar análisis".
- [x] **B11** 🔴 `/muestras/:id/analisis`: 5 parámetros + descuento aplicado + vista previa en vivo con `lib/descuentos.ts`.
- [x] **B12** 🔴 `/muestras/:id/comparacion`: tabla por parámetro con ⚠️/✅, los 3 números grandes y el aviso fijo.
- [x] **B13** 🔴 `/verificar/:id` público, sin login.

### Integración (15:00–16:30)

- [x] **B14** 🔴 `USE_MOCKS=false` y probar cada pantalla contra `/api` en Vercel.
- [ ] **B15** 🔴 Prueba en el celular real: cámara, GPS y escaneo del QR impreso.
- [x] **B16** 🟡 Botón "Imprimir expediente" en la comparación, con CSS de impresión (`window.print()`).
- [ ] **B17** ⚪ Manifest PWA + ícono (para "Agregar a pantalla de inicio").

## Carril C — Pitch, demo y QA

- [ ] **C1** 🔴 (11:30) Guion de 3–4 minutos según la sección 12.2 de SPEC.md, usando **0,40 → 0,20** en la alteración.
- [ ] **C2** 🔴 Slides: problema (0,40 contra 0,80 y 4 %), solución en 3 pasos, demo, diferencial, roadmap y cierre.
- [ ] **C3** 🔴 Kit físico: bolsita con trigo, precinto y QR impresos de `MUESTRA-0231` y `MUESTRA-0230` (con la URL `/verificar/...` de Vercel).
- [ ] **C4** 🟡 Respuestas cortas a las preguntas del jurado (sección 16 de SPEC.md), sobre todo "¿por qué blockchain?" y "¿y si el acopio miente?".
- [ ] **C5** 🔴 (15:00) QA: correr la demo completa en Vercel y anotar los errores para A y B.
- [ ] **C6** 🔴 (16:30) Ensayo cronometrado con todo el equipo.
- [ ] **C7** 🔴 (17:00) Grabar el video de respaldo de la demo completa.
- [ ] **C8** 🔴 (17:45) Preparar la entrega: link de Vercel, link del contrato en el explorador, repo, video y slides.

---

## Dependencias clave

```
S4 (faucet) ──────────────► A5 (deploy Amoy) ──► A15 (Vercel + Amoy) ──► B14 (sin mocks) ──► C5 (QA)
A0 (hash) ──► A9, A10, A12
A2 + A3 ──► A4 ──► A8 ──► A9 ──► A10 ──► A11 ──► A12
S2 + S3 ──► B3 (login)
B1 (mocks) ──► B4…B13 (B no espera al backend)
```

## Fuera del MVP (no tocar hoy)

Wallets por organización, versionado de tablas, indexador, IPFS, PDF real, notificaciones, modo offline, registro con invitaciones, lotes de QR.
