import Link from "next/link";
import { BotonesCta, VerificarMuestra } from "@/components/Landing";

export const dynamic = "force-dynamic";

const PASOS = [
  {
    n: "1",
    icono: "🔒",
    titulo: "Sella",
    texto:
      "En la carga, el acopio cierra la muestra con un precinto con QR, le saca una foto con fecha, hora y GPS y carga su análisis. La huella de todo queda en blockchain.",
  },
  {
    n: "2",
    icono: "✅",
    titulo: "Verifica",
    texto:
      "Cuando llega el camión, el molino escanea el QR y ve “Verificado”: nadie tocó el registro. Carga su propio análisis y el descuento que aplica.",
  },
  {
    n: "3",
    icono: "⚖️",
    titulo: "Compara",
    texto:
      "Un contrato inteligente compara parámetro por parámetro con la tabla acordada y marca si el descuento es mayor al que corresponde. Si hay conflicto, arma el expediente.",
  },
];

const PRINCIPIOS = [
  { icono: "📱", titulo: "Cero cripto", texto: "Mail y contraseña. Nadie ve hashes, wallets ni gas." },
  { icono: "🤝", titulo: "Sirve con un solo lado", texto: "El acopio sella su prueba aunque el comprador no use Testigo." },
  { icono: "📏", titulo: "Reglas públicas", texto: "La tabla de descuentos está en el contrato, igual para los dos." },
  { icono: "🧪", titulo: "Lo físico manda", texto: "La muestra lacrada queda para que la Cámara Arbitral la re-analice." },
];

export default function Landing() {
  const contrato =
    process.env.EXPLORER_URL && process.env.CONTRACT_ADDRESS
      ? `${process.env.EXPLORER_URL}/address/${process.env.CONTRACT_ADDRESS}`
      : null;

  return (
    <div className="min-h-dvh">
      {/* Barra */}
      <header className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={32} height={37} />
        <span className="text-xl font-bold tracking-tight">Testigo</span>
        <Link href="/login" className="ml-auto rounded-xl px-3 py-2 font-semibold text-verde hover:bg-crema">
          Entrar
        </Link>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-5xl items-center gap-10 px-4 pt-6 pb-16 md:grid-cols-[1.3fr_1fr] md:pt-14">
        <div>
          <p className="mb-4 inline-block rounded-full bg-oro-claro px-3 py-1 text-sm font-semibold">
            Calidad de granos · acopio → molino
          </p>
          <h1 className="text-4xl leading-tight font-bold tracking-tight md:text-5xl">
            Hoy, el que compra decide cuánto vale tu grano.
            <span className="mt-2 block text-oro-oscuro">Con Testigo, lo decide una prueba que nadie puede cambiar.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-verde/80">
            Testigo deja una prueba inmutable de la calidad del grano en el momento de la carga, la compara con el análisis del
            comprador y calcula, con reglas públicas, cuál es el descuento justo.
          </p>
          <div className="mt-8">
            <BotonesCta />
          </div>
        </div>
        <div className="flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Bolsa de muestra con precinto QR verificado" className="w-56 drop-shadow-xl md:w-72" />
        </div>
      </section>

      {/* El problema */}
      <section className="bg-verde py-16 text-white">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="text-3xl font-bold">El problema</h2>
          <p className="mt-3 max-w-2xl text-white/80">
            Un acopio despacha trigo con 0,40 % de granos picados. El molino dice 0,80 % y le descuenta un 4 %. ¿Quién tiene
            razón? Hoy, el que compra: mide él, calcula él y decide él. Con la cláusula “análisis molino”, el vendedor ni
            siquiera puede pedir un análisis independiente.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-white/10 p-5">
              <div className="text-sm text-white/70">Según el acopio</div>
              <div className="mt-1 text-4xl font-bold">0,00 %</div>
              <div className="mt-1 text-sm text-white/70">picados 0,40 %</div>
            </div>
            <div className="rounded-2xl bg-white/10 p-5">
              <div className="text-sm text-white/70">Según el propio molino</div>
              <div className="mt-1 text-4xl font-bold">1,50 %</div>
              <div className="mt-1 text-sm text-white/70">picados 0,80 %</div>
            </div>
            <div className="rounded-2xl bg-oro p-5 text-verde">
              <div className="text-sm font-semibold">Descuento aplicado</div>
              <div className="mt-1 text-4xl font-bold">4,00 %</div>
              <div className="mt-1 text-sm font-semibold">⚠️ más de lo que surge de cualquier análisis</div>
            </div>
          </div>
          <p className="mt-4 text-xs text-white/60">
            Ejemplo con la tabla ilustrativa TRIGO-SIMPL-v1 — a validar con la norma oficial.
          </p>
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como-funciona" className="mx-auto max-w-5xl scroll-mt-4 px-4 py-16">
        <h2 className="text-3xl font-bold">Cómo funciona</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {PASOS.map((p) => (
            <div key={p.n} className="rounded-2xl border border-borde bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-oro text-lg font-bold">{p.n}</span>
                <span className="text-2xl">{p.icono}</span>
              </div>
              <h3 className="mt-4 text-xl font-bold">{p.titulo}</h3>
              <p className="mt-2 text-verde/80">{p.texto}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Principios */}
      <section className="bg-crema py-16">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="text-3xl font-bold">El testigo neutral que hoy falta</h2>
          <p className="mt-3 max-w-2xl text-verde/80">
            Otros miden o calculan. Testigo es la prueba que ninguna de las dos partes controla — ni siquiera nosotros — y que
            cualquiera puede verificar.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PRINCIPIOS.map((p) => (
              <div key={p.titulo} className="rounded-2xl bg-white p-5 shadow-sm">
                <div className="text-3xl">{p.icono}</div>
                <h3 className="mt-3 font-bold">{p.titulo}</h3>
                <p className="mt-1 text-sm text-verde/80">{p.texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Verificar */}
      <section className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h2 className="text-3xl font-bold">Verificá una muestra</h2>
        <p className="mt-3 text-verde/80">Escribí el ID del precinto. No hace falta cuenta.</p>
        <div className="mt-6 text-left">
          <VerificarMuestra />
        </div>
      </section>

      <footer className="border-t border-borde">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-sm text-verde/60 sm:flex-row sm:items-center">
          <span>Testigo · Hackatón del agro — Track Finanzas</span>
          <span className="sm:ml-auto">
            {contrato ? (
              <a href={contrato} target="_blank" rel="noreferrer" className="underline">
                Ver el contrato en blockchain ↗
              </a>
            ) : null}
          </span>
        </div>
      </footer>
    </div>
  );
}
