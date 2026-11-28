-- Testigo — esquema de la base (SPEC-TECNICO.md §6)
-- Cómo usarlo: Supabase → SQL Editor → New query → pegar TODO este archivo → Run.
-- Se puede correr más de una vez sin romper nada (usa "if not exists").

create extension if not exists pgcrypto;

create table if not exists organizaciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  tipo text not null check (tipo in ('ACOPIO','MOLINO')),
  creado_en timestamptz default now()
);

create table if not exists perfiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  organizacion_id uuid not null references organizaciones(id),
  nombre text not null
);

create table if not exists muestras (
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

create table if not exists analisis_comprador (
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

create index if not exists muestras_vendedor_idx on muestras (vendedor_org_id);
create index if not exists muestras_comprador_idx on muestras (comprador_org_id);

-- RLS activado SIN políticas: con la anon key no se lee ni se escribe nada.
-- Todo pasa por /api con la service role (que saltea RLS).
alter table organizaciones enable row level security;
alter table perfiles enable row level security;
alter table muestras enable row level security;
alter table analisis_comprador enable row level security;

-- Bucket privado para las fotos (equivale a crearlo a mano en Storage → New bucket → "fotos", sin tildar Public).
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', false)
on conflict (id) do nothing;
