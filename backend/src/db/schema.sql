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

-- ===== Pagos con Mercado Pago y liquidaciones a vendedores =====
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_metodo_pago_check;
ALTER TABLE orders ADD CONSTRAINT orders_metodo_pago_check
  CHECK (metodo_pago IN ('efectivo', 'transferencia', 'mercadopago'));

-- no_aplica: efectivo/transferencia. pendiente: esperando pago en Mercado Pago.
-- reembolso_pendiente: pedido pagado que se canceló; hay que devolver el dinero desde Mercado Pago.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pago_estado TEXT NOT NULL DEFAULT 'no_aplica'
  CHECK (pago_estado IN ('no_aplica', 'pendiente', 'aprobado', 'rechazado', 'reembolso_pendiente', 'reembolsado'));
ALTER TABLE orders ADD COLUMN IF NOT EXISTS mp_preference_id TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS mp_checkout_url TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS mp_payment_id TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pagado_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS entregado_at TIMESTAMPTZ;
-- Desglose congelado al entregar un pedido pagado en línea (lo que se le debe al vendedor).
ALTER TABLE orders ADD COLUMN IF NOT EXISTS comision NUMERIC(10,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS iva_retenido NUMERIC(10,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS isr_retenido NUMERIC(10,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS neto_vendedor NUMERIC(10,2);

-- Cuenta donde el vendedor recibe sus liquidaciones (CLABE de 18 dígitos, p. ej. la de su cuenta Mercado Pago).
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS clabe TEXT;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS titular_cuenta TEXT;

CREATE TABLE IF NOT EXISTS liquidaciones (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id   UUID NOT NULL REFERENCES vendors(id),
  monto       NUMERIC(10,2) NOT NULL CHECK (monto > 0),
  clabe       TEXT NOT NULL,
  titular     TEXT,
  motivo      TEXT NOT NULL CHECK (motivo IN ('umbral', 'semanal')),
  estado      TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'pagada', 'fallida')),
  referencia  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  pagada_at   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_liquidaciones_vendor ON liquidaciones(vendor_id, created_at DESC);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS liquidacion_id UUID REFERENCES liquidaciones(id);
CREATE INDEX IF NOT EXISTS idx_orders_por_liquidar ON orders(vendor_id) WHERE liquidacion_id IS NULL AND neto_vendedor IS NOT NULL;

-- Ubicación del vendedor en el mapa (pin). La puede cambiar cuando quiera.
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS ubicacion_actualizada_at TIMESTAMPTZ;

-- Fotos de productos (JPEG ya reducido en el celular, ~50-150 KB). Se guardan en la base
-- para no depender de otro servicio; la URL lleva ?v= para que el celular la guarde en caché.
CREATE TABLE IF NOT EXISTS product_fotos (
  product_id  UUID PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  mime        TEXT NOT NULL,
  datos       BYTEA NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE products ADD COLUMN IF NOT EXISTS foto_actualizada_at TIMESTAMPTZ;

-- Tokens de notificaciones push (Expo) por usuario y dispositivo.
CREATE TABLE IF NOT EXISTS push_tokens (
  token       TEXT PRIMARY KEY,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens(user_id);

-- Calificaciones: el comprador califica (1 a 5 estrellas) cada pedido entregado.
-- La calificación del negocio es el promedio; mientras no tenga ninguna se muestra como "Nuevo".
CREATE TABLE IF NOT EXISTS calificaciones (
  order_id    UUID PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  vendor_id   UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  buyer_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  estrellas   SMALLINT NOT NULL CHECK (estrellas BETWEEN 1 AND 5),
  comentario  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_calificaciones_vendor ON calificaciones(vendor_id, updated_at DESC);
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS calificaciones_total INTEGER NOT NULL DEFAULT 0;

-- Pre-orden: el negocio todavía no llega al campus pero ya recibe pedidos para cuando llegue.
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS llegada_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS es_preorden BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS llegada_at TIMESTAMPTZ;

-- Calificaciones: el comprador califica (1 a 5 estrellas) cada pedido entregado.
-- La calificación del negocio es el promedio; mientras no tenga ninguna se muestra como "Nuevo".
CREATE TABLE IF NOT EXISTS calificaciones (
  order_id    UUID PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  vendor_id   UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  buyer_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  estrellas   SMALLINT NOT NULL CHECK (estrellas BETWEEN 1 AND 5),
  comentario  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_calificaciones_vendor ON calificaciones(vendor_id, updated_at DESC);
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS calificaciones_total INTEGER NOT NULL DEFAULT 0;

-- Pre-orden: el negocio todavía no llega al campus pero ya recibe pedidos para cuando llegue.
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS llegada_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS es_preorden BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS llegada_at TIMESTAMPTZ;

-- Entrega: cada vendedor decide si entrega en su punto, si lleva el pedido (solo dentro de
-- Ciudad Universitaria) o ambas. El comprador elige entre lo que el vendedor acepte.
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS acepta_recoger BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS acepta_domicilio BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS modo_entrega TEXT NOT NULL DEFAULT 'recoger';
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_modo_entrega_check;
ALTER TABLE orders ADD CONSTRAINT orders_modo_entrega_check CHECK (modo_entrega IN ('recoger', 'domicilio'));
ALTER TABLE orders ADD COLUMN IF NOT EXISTS entrega_lat DOUBLE PRECISION;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS entrega_lng DOUBLE PRECISION;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelado_at TIMESTAMPTZ;

-- Chat por pedido entre comprador y vendedor.
CREATE TABLE IF NOT EXISTS order_mensajes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  autor_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  texto       TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS idx_order_mensajes_order ON order_mensajes(order_id, created_at);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS chat_leido_comprador_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS chat_leido_vendedor_at TIMESTAMPTZ;

-- Banner del negocio (imagen ancha arriba de su menú). Solo se guarda la versión aprobada.
CREATE TABLE IF NOT EXISTS vendor_banners (
  vendor_id   UUID PRIMARY KEY REFERENCES vendors(id) ON DELETE CASCADE,
  mime        TEXT NOT NULL,
  datos       BYTEA NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS banner_actualizado_at TIMESTAMPTZ;

-- Imágenes que suben los vendedores (fotos de productos y banners) esperando revisión del equipo.
CREATE TABLE IF NOT EXISTS imagenes_revision (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo         TEXT NOT NULL CHECK (tipo IN ('producto', 'banner')),
  ref_id       UUID NOT NULL,           -- id del producto o del negocio
  vendor_id    UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  mime         TEXT NOT NULL,
  datos        BYTEA,                   -- se borra al decidir
  estado       TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobada', 'rechazada')),
  motivo       TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  revisado_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_imagenes_revision_estado ON imagenes_revision(estado, created_at);
CREATE INDEX IF NOT EXISTS idx_imagenes_revision_ref ON imagenes_revision(tipo, ref_id, created_at DESC);
