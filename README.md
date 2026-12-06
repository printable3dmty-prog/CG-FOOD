# CG-FOOD 🍽️

App móvil (React Native + Expo, TypeScript) para un marketplace de comida dentro del campus universitario. Acceso solo con correo institucional. Incluye flujo de **comprador** (explorar vendedores, carrito, checkout, seguimiento de pedido) y flujo de **vendedor** (panel, gestión de menú, pedidos entrantes).

Este proyecto es la interfaz gráfica (frontend) con datos de ejemplo (mock). No tiene backend real todavía: la autenticación, los pedidos y los productos viven en memoria mientras usas la app.

## Estructura

```
src/
  theme/        colores, tipografía, espaciados (tema visual)
  types/        tipos TypeScript del dominio (Order, Product, Vendor, User)
  data/         datos de ejemplo (vendedores y productos)
  context/      estado global: sesión, carrito, pedidos, productos
  navigation/   navegación (stacks y tabs, comprador y vendedor)
  screens/
    auth/       login con correo institucional
    buyer/      pantallas del comprador
    seller/     pantallas del vendedor
  components/   piezas reutilizables (botones, tarjetas, badges, etc.)
```

## Cómo probarla ahora mismo (sin compilar nada)

1. Instala dependencias (solo la primera vez):
   ```
   npm install
   ```
2. Levanta el servidor de desarrollo:
   ```
   npx expo start
   ```
3. Instala la app **Expo Go** en tu celular (Play Store / App Store) y escanea el código QR que aparece en la terminal. La app correrá en tu teléfono al instante, sin necesidad de generar un APK.

Correo de prueba para entrar: cualquier correo que termine en `@estudiantes.uni.edu.mx` (dominio de ejemplo, ver siguiente sección). Activa el switch "Quiero vender comida" en el login para poder probar también el panel de vendedor.

## Antes de lanzarla de verdad

- **Cambia el dominio institucional**: en `src/context/AuthContext.tsx`, edita la constante `UNIVERSITY_EMAIL_DOMAIN` por el dominio real de correo de tu universidad.
- **Conecta un backend real**: ahora mismo `AuthContext`, `CartContext`, `OrdersContext` y `ProductsContext` guardan todo en memoria (se pierde al cerrar la app). Para producción necesitas una API/base de datos (autenticación real por correo, pedidos persistentes, pagos, etc.).
- **Vendedor de ejemplo**: en la demo, cualquier usuario en "modo vendedor" administra el negocio de ejemplo `v1` (ver `src/screens/seller/sellerConstants.ts`). En producción cada cuenta vendedora tendría su propio negocio ligado a su usuario.
- **Identificador de la app**: revisa `app.json` → `android.package` / `ios.bundleIdentifier` (actualmente `com.cgfood.app`, cámbialo si ya tienes un dominio/nombre definido).
- **Ícono y splash**: reemplaza los archivos en `assets/` por los definitivos de tu marca.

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
