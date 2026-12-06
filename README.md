# CG-FOOD 🍽️

App móvil (React Native + Expo, TypeScript) para un marketplace de comida dentro del campus universitario. Acceso solo con correo institucional. Incluye flujo de **comprador** (explorar vendedores, carrito, checkout, seguimiento de pedido) y flujo de **vendedor** (panel, gestión de menú, pedidos entrantes).

La app móvil habla con un backend propio (carpeta `backend/`, Node + Express + PostgreSQL) desplegado en Railway. La URL del backend está en `src/config.ts`.

## Estructura

```
App.tsx, index.ts   punto de entrada de la app móvil (Expo)
src/                app móvil
  api/              llamadas al backend (auth, vendors, products, orders)
  context/          estado global: sesión, vendedores, carrito
  navigation/       navegación (comprador y vendedor)
  screens/          pantallas (auth, buyer, seller)
  components/       piezas reutilizables
  theme/, types/, data/, lib/, config.ts
backend/            API (su propio package.json; ver backend/README.md)
```

Son dos proyectos independientes: la app (raíz) y el backend (`backend/`), cada uno con su `package.json` y su `npm install`. `node_modules` nunca se sube a git.

## Probar la app

```
npm install
npx expo start
```

Escanea el QR con **Expo Go**. Para entrar necesitas un correo `@estudiantes.uni.edu.mx` (el código de verificación llega por correo).

## Backend

Ver `backend/README.md`. Resumen para desarrollo local:

```
cd backend
npm install
cp .env.example .env     # llena DATABASE_URL y JWT_SECRET
npm run migrate && npm run seed
npm run dev
```

**Railway:** el servicio del backend debe tener **Root Directory = `backend`** (Settings → Source). Build: `npm run build`, start: `npm run migrate:prod && npm start`. Variables: `DATABASE_URL`, `JWT_SECRET`, `UNIVERSITY_EMAIL_DOMAIN`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `ADMIN_EMAILS` (correos que aprueban vendedores, separados por coma) y opcional `TZ_NEGOCIO` (por defecto `America/Mexico_City`).

## Solicitudes de vendedores

Cada negocio nuevo queda **en revisión** y no aparece para los compradores hasta que un administrador lo aprueba (plazo comunicado: 24 a 48 horas hábiles). Los administradores son los correos de `ADMIN_EMAILS`; en la app ven **Perfil → Solicitudes de vendedores** para aprobar o rechazar (con motivo). El vendedor recibe un correo con la decisión.

## Impuestos (IVA e ISR)

Las tasas están en `backend/src/lib/taxes.ts` (confirmarlas con un contador). El panel del vendedor separa:
- **Retenido por CG-FOOD**: pagos en línea con Mercado Pago (`METODOS_CON_RETENCION`).
- **A cargo del vendedor**: efectivo y transferencia directa, que no pasan por la plataforma.

## Pagos con Mercado Pago y transferencias a vendedores

1. En [Mercado Pago Developers](https://www.mercadopago.com.mx/developers/panel/app) crea una aplicación (Checkout Pro) y copia el **Access Token de producción**.
2. En la misma aplicación, **Webhooks → Configurar notificaciones**: URL de producción `https://cg-food-production.up.railway.app/payments/mercadopago/webhook`, evento **Pagos**. Copia la **clave secreta** que te muestra.
3. Variables en Railway: `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `PUBLIC_API_URL=https://cg-food-production.up.railway.app` y, opcionales, `COMISION_PORCENTAJE` (default 5) y `UMBRAL_LIQUIDACION` (default 300).

Cómo funciona:
- El comprador elige **Pagar en línea**; se abre el checkout de Mercado Pago. El vendedor no ve el pedido hasta que el pago se confirma (el webhook lo marca; si no llega, la app lo consulta al abrir el pedido).
- Al entregar un pedido pagado en línea se congela su desglose: total − comisión 5% − IVA retenido − ISR retenido = neto del vendedor.
- Cada 15 minutos el backend crea una **liquidación** por vendedor cuando su saldo llega a $300 o, cada lunes, por lo entregado la semana anterior (`TZ_NEGOCIO`).
- Mercado Pago no ofrece una API pública para enviar SPEI a terceros, así que el administrador hace la transferencia desde su cuenta y la marca en **Perfil → Pagos a vendedores y reembolsos** con la clave de rastreo (el vendedor recibe un correo). Si falla, el saldo regresa al vendedor.
- Si se cancela un pedido ya pagado, aparece en **Reembolsos**: devuélvelo desde el panel de Mercado Pago y márcalo ahí.

## Mapa y "Cómo llegar"

El vendedor marca su pin en **Panel → Pon tu ubicación en el mapa** (o Perfil → Mi ubicación en el mapa): toca el mapa, arrastra el pin o usa su GPS, y lo cambia cuando quiera. Los compradores ven el mapa en el menú del vendedor y el botón **Cómo llegar**, que abre Google Maps con la ruta caminando (también en el seguimiento del pedido).

El mapa usa módulos nativos (`react-native-maps`, `expo-location`), así que **necesita un APK nuevo** (no llega con `eas update`) y una clave de Google Maps:

1. En [Google Cloud Console](https://console.cloud.google.com/) crea un proyecto (pide una cuenta de facturación; el mapa en apps Android no se cobra por uso).
2. **APIs y servicios → Biblioteca → Maps SDK for Android → Habilitar**.
3. **Credenciales → Crear credenciales → Clave de API**. Restríngela a *Apps para Android* con el paquete `com.cgfood.app` y la huella SHA-1 que muestra `eas credentials -p android`.
4. Guárdala en EAS (no en el repositorio):
   ```bash
   eas env:create --name GOOGLE_MAPS_API_KEY --value TU_CLAVE --environment preview --environment production --visibility sensitive
   ```
5. Compila e instala el APK nuevo: `eas build -p android --profile preview`.

`app.config.js` lee esa variable al compilar. El centro del mapa cuando el vendedor aún no pone su pin está en `src/lib/mapas.ts` (`CENTRO_CAMPUS`).

## Fotos de productos

El vendedor pone la foto al crear el producto o tocando la imagen en **Menú**. Se recorta en cuadro y se reduce a 800 px en el celular (~50-150 KB) y se guarda en la base de datos (`product_fotos`), así que no hace falta otro servicio.

## Notificaciones push

Avisan al vendedor de pedidos nuevos (en línea: cuando se confirma el pago) y al comprador de cada cambio de estado; también de la aprobación del negocio y de las transferencias. Tocar el aviso abre el pedido.

Antes de compilar el APK (el archivo de Firebase va dentro del APK):
1. En [Firebase](https://console.firebase.google.com/) crea un proyecto → **Agregar app → Android** con el paquete `com.cgfood.app` → descarga `google-services.json` (no lo subas a GitHub).
2. Guárdalo en EAS:
   ```bash
   eas env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --environment preview --environment production --visibility secret
   ```

Para que Expo pueda enviar (se puede hacer después, sin APK nuevo):
3. Firebase → Configuración del proyecto → **Cuentas de servicio → Generar nueva clave privada**.
4. `eas credentials -p android` → *Google Service Account* → *Manage your Google Service Account Key for Push Notifications (FCM V1)* → sube ese JSON.

## Actualizaciones dentro de la app

- Al abrir la app se busca una actualización (`eas update`); si hay, aparece **"Hay una actualización lista → Actualizar"**. También en **Perfil → Buscar actualizaciones**, que muestra la versión instalada.
- Cuando un cambio necesite APK nuevo: sube `version` en `app.json`, compila, y en Railway pon `APP_VERSION_MINIMA` (la nueva versión) y `APP_APK_URL` (el enlace de descarga del build en expo.dev). Las apps con un APK anterior mostrarán **"Descarga la nueva versión"**.

## Aviso de privacidad

El texto está en `src/legal/privacy.ts`. **Llena los datos del responsable** (`RESPONSABLE`: nombre, domicilio y correo) y haz que lo revise un abogado antes de publicar la app.

## Antes de lanzarla de verdad

- **Dominio institucional**: debe ser el mismo en `UNIVERSITY_EMAIL_DOMAIN` (variable del backend) y en `src/context/AuthContext.tsx`.
- **URL del backend**: `src/config.ts`.
- **Identificador de la app**: `app.json` → `android.package` / `ios.bundleIdentifier` (hoy `com.cgfood.app`).
- **Ícono y splash**: archivos en `assets/`.

## Mandar actualizaciones

- **Solo código de la app** (pantallas, textos, lógica en `src/`): sin APK nuevo, con EAS Update. La app la descarga sola al abrirse.
  ```
  eas update --branch preview --message "Qué cambió"
  ```
  Llega a los APK compilados con el perfil `preview` (canal `preview`) que tengan la misma `version` de `app.json`.
- **Cambios nativos** (librerías nativas, ícono, nombre, permisos, versión de Expo): sube `version` en `app.json` y compila un APK nuevo con `eas build -p android --profile preview`.
- **Backend**: se despliega solo en Railway al subir a `main`.

## Cómo generar el APK instalable

Este entorno de trabajo no tiene el SDK de Android instalado, así que el APK no se generó automáticamente aquí. Para obtenerlo, la forma más simple es con **EAS Build** (servicio gratuito de Expo que compila en la nube):

1. Instala la herramienta (una sola vez en tu computadora):
   ```
   npm install -g eas-cli
   ```
2. Crea una cuenta gratuita en https://expo.dev si no tienes una, e inicia sesión:
   ```
   eas login
   ```
3. Dentro de la carpeta del proyecto, configura el build:
   ```
   eas build:configure
   ```
4. Genera el APK (ideal para probar/instalar directo en un celular Android, sin pasar por Google Play):
   ```
   eas build -p android --profile preview
   ```
   Si el proyecto no tiene aún un perfil "preview" en `eas.json`, EAS te ofrece crearlo; elige la opción de generar un **.apk** (no .aab) para poder instalarlo directamente.
5. Cuando termine (10-20 min típicamente), EAS te da un link para descargar el `.apk`. Lo pasas a un celular Android y lo instalas (puede pedirte activar "Instalar apps de orígenes desconocidos").

Alternativa: si prefieres compilarlo tú mismo sin depender de la nube de Expo, necesitas tener instalado Android Studio + Android SDK en tu computadora y correr `npx expo run:android --variant release`.
