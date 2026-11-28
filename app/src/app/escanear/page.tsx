"use client";
import { useRouter } from "next/navigation";
import { useSesion } from "@/lib/cliente/useSesion";
import { LectorQr } from "@/components/LectorQr";
import { Cargando, Encabezado, Pantalla } from "@/components/ui";

export default function Escanear() {
  const { me } = useSesion();
  const router = useRouter();
  if (!me) return <Pantalla><Cargando /></Pantalla>;
  return (
    <Pantalla>
      <Encabezado me={me} volver="/inicio" />
      <h1 className="text-2xl font-bold">Escanear precinto</h1>
      <p className="mt-1 mb-5 text-verde/80">Escaneá el QR de la muestra que llegó con el camión.</p>
      <LectorQr textoBoton="Buscar muestra" onId={(id) => router.push(`/muestras/${id}`)} />
    </Pantalla>
  );
}
