# CG-FOOD — Backend

API en Node.js + Express + PostgreSQL para CG-FOOD. Maneja login con correo institucional (código de verificación por correo, sin contraseñas), negocios (vendedores), productos y pedidos.

No procesa pagos: los pedidos se pagan en efectivo o por transferencia directamente entre comprador y vendedor, la API solo coordina el pedido (ver la conversación del proyecto para el porqué de esta decisión).

## Estructura

```
src/
  db/
    schema.sql   tablas de la base de datos
    migrate.ts   aplica schema.sql (correr una vez, y de nuevo si cambia el esquema)
    seed.ts      inserta vendedores/productos de ejemplo (opcional)
    pool.ts      conexión a PostgreSQL
  lib/
    jwt.ts       firmar/verificar tokens de sesión
    codes.ts     generar y hashear códigos de verificación
    email.ts     envío del correo con el código, vía Brevo
  middleware/
    auth.ts      exige token válido en rutas protegidas
  routes/
    auth.ts      /auth/request-code, /auth/verify-code, /auth/me, /auth/me/role
    vendors.ts   /vendors (listar, ver, crear mi negocio, editar mi negocio)
    products.ts  /products (crear, editar, borrar productos de mi negocio)
    orders.ts    /orders (crear pedido, ver mis pedidos, ver pedidos de mi negocio, cambiar estado)
  app.ts         arma la app de Express
  server.ts      punto de entrada (arranca el servidor)
```

## Cómo probarlo en tu computadora

1. Necesitas Node.js instalado y una base de datos PostgreSQL (puede ser local, o directamente la de Railway apuntando `DATABASE_URL` a ella).
2. Copia `.env.example` como `.env` y llena los valores (al menos `DATABASE_URL` y `JWT_SECRET`; `BREVO_API_KEY` puede quedar vacío mientras pruebas — si no está configurado, el código de verificación se imprime en la consola del servidor en lugar de mandarse por correo, para que puedas seguir probando).
3. Instala dependencias:
   ```
   npm install
   ```
4. Crea las tablas en la base de datos:
   ```
   npm run migrate
   ```
5. (Opcional) inserta vendedores y productos de ejemplo:
   ```
   npm run seed
   ```
6. Levanta el servidor:
   ```
   npm run dev
   ```
   Debería decir "CG-FOOD backend escuchando en el puerto 3000". Prueba abriendo `http://localhost:3000/health` en el navegador — debe responder `{"ok":true,...}`.

## Endpoints principales

Autenticación (sin contraseña, con código de 6 dígitos al correo institucional):
- `POST /auth/request-code` — `{ nombre, correo }` → manda el código.
- `POST /auth/verify-code` — `{ correo, code }` → responde `{ token, user }`. Ese `token` va en el header `Authorization: Bearer <token>` de las siguientes peticiones.
- `GET /auth/me` — datos del usuario autenticado.
- `PATCH /auth/me/role` — `{ rol: "comprador" | "vendedor" }` — cambia el modo activo.

Vendedores:
- `GET /vendors` — lista todos (público).
- `GET /vendors/:id` — detalle de uno (público).
- `GET /vendors/mine` — el negocio del usuario autenticado.
- `POST /vendors` — crea el negocio del usuario autenticado (uno por usuario).
- `PATCH /vendors/:id` — edita tu negocio (nombre, abierto/cerrado, etc.).

Productos:
- `GET /products/vendor/:vendorId` — menú de un vendedor (público).
- `POST /products` — agrega un producto a tu negocio.
- `PATCH /products/:id` — edita/activa/desactiva un producto tuyo.
- `DELETE /products/:id` — borra un producto tuyo.

Pedidos:
- `POST /orders` — el comprador crea un pedido.
- `GET /orders/mine` — pedidos que yo hice (como comprador).
- `GET /orders/vendor` — pedidos que me han hecho (como vendedor).
- `GET /orders/:id` — detalle (solo el comprador o el vendedor de ese pedido).
- `PATCH /orders/:id/status` — el vendedor avanza el estado (pendiente → confirmado → preparando → listo → entregado, o cancelado en cualquier punto antes de entregado).

## Desplegarlo en Railway

1. **Sube este código a un repositorio de GitHub** (ver siguiente sección si no sabes cómo).
2. En tu proyecto de Railway, agrega un servicio nuevo → "Deploy from GitHub repo" → elige el repositorio de este backend. Railway detecta que es un proyecto Node.js automáticamente.
3. **Agrega una base de datos**: en el mismo proyecto de Railway, botón "New" → "Database" → "Add PostgreSQL". Railway crea sola la variable `DATABASE_URL` (o `DATABASE_PUBLIC_URL`) — solo necesitas referenciarla en las variables del servicio del backend (Railway te deja hacer esto con una referencia tipo `${{Postgres.DATABASE_URL}}`).
4. En la pestaña **Variables** del servicio del backend, agrega: `JWT_SECRET` (cualquier cadena larga y aleatoria), `UNIVERSITY_EMAIL_DOMAIN`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`. `PORT` no hace falta, Railway lo define solo.
5. En **Settings → Deploy**, define el "Start Command" como `npm run build && npm run migrate && npm start` (así cada despliegue reconstruye, aplica cualquier cambio de esquema, y arranca) — o corre `npm run migrate` manualmente la primera vez desde la pestaña de comandos/shell de Railway.
6. Cuando el despliegue termine, Railway te da una URL pública (algo como `https://tuapp.up.railway.app`). Esa es la URL que la app de React Native usará para hablar con el backend.

## Subir este código a GitHub (si no lo has hecho)

1. Crea una cuenta en github.com si no tienes, y crea un repositorio nuevo y vacío (por ejemplo `cgfood-backend`).
2. Desde la terminal, dentro de esta carpeta:
   ```
   git init
   git add .
   git commit -m "Backend inicial de CG-FOOD"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/cgfood-backend.git
   git push -u origin main
   ```
   (GitHub te va a pedir iniciar sesión la primera vez que hagas push — sigue las instrucciones en pantalla.)

## Conseguir tu API key de Brevo

1. Entra a tu cuenta de Brevo → menú de tu perfil (arriba a la derecha) → **SMTP & API**.
2. Pestaña **API Keys** → **Generar una nueva clave API**.
3. Copia esa clave y ponla como `BREVO_API_KEY` en Railway (y en tu `.env` local si quieres probar el envío real).
4. `BREVO_SENDER_EMAIL` debe ser un remitente verificado en tu cuenta de Brevo (Brevo no te deja mandar correos "de parte de" una dirección que no hayas verificado ahí).

## Siguiente paso: conectar la app (frontend) con este backend

Ahora mismo, la app de React Native (`cgfood/`) todavía usa datos de ejemplo en memoria (`AuthContext`, `CartContext`, `OrdersContext`, `ProductsContext`). El siguiente paso es reemplazar esas simulaciones por llamadas reales a esta API (con `fetch` o `axios`), usando la URL pública que te da Railway. Cuando quieras, seguimos con eso.

## Producción (Railway)

- Root Directory: `backend`. Build: `npm run build`. Start: `npm run migrate:prod && npm start` (aplica el esquema —seguro de repetir— y arranca el servidor).
- Límites de seguridad del login: máximo 3 códigos por correo cada 24 horas, y cada código se bloquea tras 5 intentos fallidos.
