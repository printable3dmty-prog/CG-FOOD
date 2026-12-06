-- Esquema de base de datos de CG-FOOD.
-- Se ejecuta con: npm run migrate (ver src/db/migrate.ts)
-- Es seguro correrlo varias veces: todo usa IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS users (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre       TEXT NOT NULL,
  correo       TEXT NOT NULL UNIQUE,
  rol          TEXT NOT NULL DEFAULT 'comprador' CHECK (rol IN ('comprador', 'vendedor')),
  avatar_color TEXT NOT NULL DEFAULT '#FF5A36',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Códigos de verificación de un solo uso para el login por correo institucional.
CREATE TABLE IF NOT EXISTS email_codes (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  correo     TEXT NOT NULL,
  nombre     TEXT NOT NULL,
  code_hash  TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed   BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Intentos fallidos de verificación (el código se bloquea al llegar al máximo).
ALTER TABLE email_codes ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_email_codes_correo ON email_codes(correo);

CREATE TABLE IF NOT EXISTS vendors (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id       UUID REFERENCES users(id) ON DELETE SET NULL,
  nombre              TEXT NOT NULL,
  tipo                TEXT NOT NULL DEFAULT 'estudiante' CHECK (tipo IN ('estudiante', 'negocio')),
  categoria           TEXT NOT NULL,
  calificacion        NUMERIC(2,1) NOT NULL DEFAULT 5.0,
  tiempo_entrega_min  INTEGER NOT NULL DEFAULT 10,
  tiempo_entrega_max  INTEGER NOT NULL DEFAULT 20,
  ubicacion           TEXT NOT NULL,
  emoji               TEXT NOT NULL DEFAULT '🍽️',
  color_fondo         TEXT NOT NULL DEFAULT '#FFE8DE',
  abierto             BOOLEAN NOT NULL DEFAULT true,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id    UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  nombre       TEXT NOT NULL,
  descripcion  TEXT NOT NULL DEFAULT '',
  precio       NUMERIC(10,2) NOT NULL CHECK (precio >= 0),
  categoria    TEXT NOT NULL,
  disponible   BOOLEAN NOT NULL DEFAULT true,
  emoji        TEXT NOT NULL DEFAULT '🍽️',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_vendor ON products(vendor_id);

CREATE TABLE IF NOT EXISTS orders (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id      UUID NOT NULL REFERENCES vendors(id),
  buyer_id       UUID NOT NULL REFERENCES users(id),
  total          NUMERIC(10,2) NOT NULL,
  estado         TEXT NOT NULL DEFAULT 'pendiente'
                 CHECK (estado IN ('pendiente','confirmado','preparando','listo','en_camino','entregado','cancelado')),
  punto_entrega  TEXT NOT NULL,
  metodo_pago    TEXT NOT NULL CHECK (metodo_pago IN ('efectivo', 'transferencia')),
  notas          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_vendor ON orders(vendor_id);
CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_id);

CREATE TABLE IF NOT EXISTS order_items (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id  UUID NOT NULL REFERENCES products(id),
  nombre      TEXT NOT NULL,
  precio      NUMERIC(10,2) NOT NULL,
  cantidad    INTEGER NOT NULL CHECK (cantidad > 0)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

-- Aceptación de términos y condiciones (registro legal de qué versión aceptó cada quien y cuándo).
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_version TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ;
-- Momento en que el vendedor aceptó ser responsable de la higiene y salubridad de sus alimentos.
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS responsabilidad_aceptada_at TIMESTAMPTZ;

-- Revisión de solicitudes de vendedor. Los negocios existentes quedan aprobados;
-- los nuevos se crean en 'pendiente' (ver routes/vendors.ts).
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS estado_aprobacion TEXT NOT NULL DEFAULT 'aprobado'
  CHECK (estado_aprobacion IN ('pendiente', 'aprobado', 'rechazado'));
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS motivo_rechazo TEXT;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS solicitado_at TIMESTAMPTZ;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS revisado_at TIMESTAMPTZ;
-- RFC del vendedor (opcional). Define la tasa de retención de IVA/ISR.
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS rfc TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_vendor_created ON orders(vendor_id, created_at);
