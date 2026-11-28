"use client";
import { useEffect, useRef, useState } from "react";
import { idDesdeQr } from "@/lib/cliente/api";
import { Boton, CampoTexto } from "./ui";

/**
 * Lee el QR del precinto con la cámara (html5-qrcode). Siempre ofrece tipear el ID como plan B.
 * Llama a onId una sola vez con el ID ya normalizado ("MUESTRA-0231").
 */
export function LectorQr({ onId, textoBoton = "Continuar" }: { onId: (id: string) => void; textoBoton?: string }) {
  const [camara, setCamara] = useState<"apagada" | "prendiendo" | "prendida" | "error">("apagada");
  const [errorCamara, setErrorCamara] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [errorManual, setErrorManual] = useState<string | null>(null);
  const lector = useRef<{ stop: () => Promise<void>; isScanning?: boolean } | null>(null);
  const listo = useRef(false);

  async function apagar() {
    const l = lector.current;
    lector.current = null;
    if (l) {
      try {
        await l.stop();
      } catch {
        /* ya estaba apagada */
      }
    }
  }

  async function prender() {
    setErrorCamara(null);
    setCamara("prendiendo");
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const l = new Html5Qrcode("lector-qr", { verbose: false });
      lector.current = l;
      await l.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (texto) => {
          if (listo.current) return;
          const id = idDesdeQr(texto);
          if (!id) return;
          listo.current = true;
          navigator.vibrate?.(80);
          apagar().finally(() => onId(id));
        },
        () => {},
      );
      setCamara("prendida");
    } catch (e) {
      lector.current = null;
      setCamara("error");
      setErrorCamara(
        String((e as Error)?.message ?? e).includes("Permission")
          ? "No diste permiso para usar la cámara. Podés tipear el ID abajo."
          : "No se pudo abrir la cámara. Podés tipear el ID abajo.",
      );
    }
  }

  useEffect(() => {
    return () => {
      apagar();
    };
  }, []);

  function enviarManual(e: React.FormEvent) {
    e.preventDefault();
    const id = idDesdeQr(manual.includes("-") || manual.includes("/") ? manual : `MUESTRA-${manual.padStart(4, "0")}`);
    if (!id) {
      setErrorManual("Escribí el ID como figura en el precinto, por ejemplo MUESTRA-0231");
      return;
    }
    listo.current = true;
    apagar().finally(() => onId(id));
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border-2 border-dashed border-oro bg-crema">
        <div id="lector-qr" className={camara === "prendida" || camara === "prendiendo" ? "" : "hidden"} />
        {camara !== "prendida" ? (
          <div className="flex flex-col items-center gap-3 p-6 text-center">
            <div className="text-5xl">📷</div>
            <p className="text-sm">Apuntá la cámara al QR del precinto.</p>
            <Boton onClick={prender} disabled={camara === "prendiendo"}>
              {camara === "prendiendo" ? "Abriendo cámara…" : "Escanear QR"}
            </Boton>
            {errorCamara ? <p className="text-sm text-mal">{errorCamara}</p> : null}
          </div>
        ) : (
          <div className="p-3 text-center text-sm">
            Buscando el QR…{" "}
            <button className="underline" onClick={() => apagar().then(() => setCamara("apagada"))}>
              Cancelar
            </button>
          </div>
        )}
      </div>

      <form onSubmit={enviarManual} className="space-y-3">
        <CampoTexto
          etiqueta="¿No lee el QR? Tipeá el ID"
          placeholder="MUESTRA-0231"
          value={manual}
          onChange={(e) => {
            setManual(e.target.value.toUpperCase());
            setErrorManual(null);
          }}
          autoCapitalize="characters"
          autoComplete="off"
        />
        {errorManual ? <p className="text-sm text-mal">{errorManual}</p> : null}
        <Boton type="submit" variante="secundario" disabled={!manual.trim()}>
          {textoBoton}
        </Boton>
      </form>
    </div>
  );
}
