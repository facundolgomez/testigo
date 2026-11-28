"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import type { EstadoMuestra, EstadoVerificacion, MeRespuesta } from "@/lib/tipos-api";
import { cerrarSesion } from "@/lib/cliente/useSesion";

export function Logo({ tam = 40 }: { tam?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo.png" alt="Testigo" width={tam} height={Math.round(tam * 1.153)} className="shrink-0" />;
}

export function Pantalla({ children }: { children: ReactNode }) {
  return <main className="mx-auto w-full max-w-lg px-4 pb-16">{children}</main>;
}

export function Encabezado({ me, volver }: { me?: MeRespuesta | null; volver?: string }) {
  return (
    <header className="no-imprimir sticky top-0 z-10 -mx-4 mb-5 flex items-center gap-3 border-b border-borde bg-fondo/95 px-4 py-3 backdrop-blur">
      {volver ? (
        <Link href={volver} className="-ml-1 rounded-lg px-2 py-1 text-2xl leading-none" aria-label="Volver">
          ←
        </Link>
      ) : null}
      <Link href="/inicio" className="flex items-center gap-2">
        <Logo tam={28} />
        <span className="text-lg font-bold tracking-tight">Testigo</span>
      </Link>
      <div className="ml-auto text-right text-xs leading-tight">
        {me ? (
          <>
            <div className="font-semibold">{me.organizacion.nombre}</div>
            <button onClick={cerrarSesion} className="text-oro-oscuro underline">
              Salir
            </button>
          </>
        ) : null}
      </div>
    </header>
  );
}

type Variante = "primario" | "secundario" | "peligro" | "fantasma";
const estilos: Record<Variante, string> = {
  primario: "bg-oro text-verde hover:bg-oro-oscuro hover:text-white",
  secundario: "border-2 border-verde bg-white text-verde hover:bg-crema",
  peligro: "bg-mal text-white hover:opacity-90",
  fantasma: "text-verde underline",
};

export function Boton({
  children,
  variante = "primario",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return (
    <button
      {...props}
      className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-5 text-lg font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${estilos[variante]} ${className}`}
    >
      {children}
    </button>
  );
}

export function BotonLink({
  href,
  children,
  variante = "primario",
}: {
  href: string;
  children: ReactNode;
  variante?: Variante;
}) {
  return (
    <Link
      href={href}
      className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-5 text-lg font-semibold transition ${estilos[variante]}`}
    >
      {children}
    </Link>
  );
}

export function Tarjeta({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-borde bg-white p-4 shadow-sm ${className}`}>{children}</section>;
}

const CHIP: Record<EstadoMuestra, { texto: string; clase: string }> = {
  SELLADA: { texto: "Sellada", clase: "bg-oro-claro text-verde" },
  ANALIZADA: { texto: "Analizada", clase: "bg-crema text-verde" },
  SIN_CONFLICTO: { texto: "Sin conflicto", clase: "bg-ok-claro text-ok" },
  EN_CONFLICTO: { texto: "⚠️ En conflicto", clase: "bg-alerta-claro text-alerta" },
};

export function ChipEstado({ estado }: { estado: EstadoMuestra }) {
  const c = CHIP[estado] ?? CHIP.SELLADA;
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${c.clase}`}>{c.texto}</span>;
}

export function EstadoGrande({ estado }: { estado: EstadoVerificacion | "SIN_CONEXION" }) {
  if (estado === "VERIFICADO") {
    return (
      <div className="rounded-2xl border-2 border-ok bg-ok-claro p-5 text-center">
        <div className="text-5xl">✅</div>
        <div className="mt-1 text-2xl font-bold text-ok">Verificado</div>
        <p className="mt-1 text-sm text-verde/80">Nadie tocó el registro desde que se selló la muestra.</p>
      </div>
    );
  }
  if (estado === "ALTERADO") {
    return (
      <div className="rounded-2xl border-2 border-mal bg-mal-claro p-5 text-center">
        <div className="text-5xl">❌</div>
        <div className="mt-1 text-2xl font-bold text-mal">Alterado</div>
        <p className="mt-1 text-sm text-verde/80">Los datos no coinciden con el registro original.</p>
      </div>
    );
  }
  if (estado === "NO_ENCONTRADO") {
    return (
      <div className="rounded-2xl border-2 border-borde bg-white p-5 text-center">
        <div className="text-5xl">🔍</div>
        <div className="mt-1 text-2xl font-bold">No encontrada</div>
        <p className="mt-1 text-sm text-verde/80">Esta muestra todavía no fue sellada en Testigo.</p>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border-2 border-alerta bg-alerta-claro p-5 text-center">
      <div className="text-5xl">📡</div>
      <div className="mt-1 text-xl font-bold text-alerta">No se pudo verificar ahora</div>
      <p className="mt-1 text-sm">No hay conexión con la red. Probá de nuevo en unos segundos.</p>
    </div>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-verde/70">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-oro-claro border-t-oro" />
      <span>{texto}</span>
    </div>
  );
}

export function MensajeError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <div className="rounded-xl border border-mal bg-mal-claro p-3 text-sm text-mal">{children}</div>;
}

export function AvisoTabla() {
  return (
    <p className="rounded-xl bg-alerta-claro px-3 py-2 text-xs text-alerta">
      Tabla ilustrativa <b>TRIGO-SIMPL-v1</b> — a validar con la norma oficial.
    </p>
  );
}

export function CampoTexto({
  etiqueta,
  ayuda,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; ayuda?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{etiqueta}</span>
      <input
        {...props}
        className="w-full rounded-xl border-2 border-borde bg-white px-4 py-3 text-lg outline-none focus:border-oro"
      />
      {ayuda ? <span className="mt-1 block text-xs text-verde/60">{ayuda}</span> : null}
    </label>
  );
}

/** "Ver comprobante" plegado: el detalle técnico, para quien lo quiera. */
export function Comprobante({ txUrl, hash, titulo = "Ver comprobante" }: { txUrl?: string | null; hash?: string; titulo?: string }) {
  if (!txUrl && !hash) return null;
  return (
    <details className="rounded-xl border border-borde bg-white px-4 py-3 text-sm">
      <summary className="cursor-pointer font-semibold">{titulo}</summary>
      <div className="mt-2 space-y-2 break-all">
        {txUrl ? (
          <a href={txUrl} target="_blank" rel="noreferrer" className="block text-oro-oscuro underline">
            Ver la transacción en el explorador de bloques ↗
          </a>
        ) : null}
        {hash ? (
          <div>
            <span className="text-verde/60">Huella digital (hash): </span>
            <code className="font-mono text-xs">{hash}</code>
          </div>
        ) : null}
      </div>
    </details>
  );
}
