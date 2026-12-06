// Configuración dinámica: toma app.json y agrega los plugins nativos (mapa, ubicación,
// fotos y notificaciones). Las claves NO van en el repositorio, se leen de variables de EAS:
//   GOOGLE_MAPS_API_KEY  -> clave de Google Maps para Android (texto)
//   GOOGLE_SERVICES_JSON -> archivo google-services.json de Firebase (variable de tipo archivo),
//                           necesario para las notificaciones push en Android.
// Ver README, secciones "Mapa" y "Notificaciones".
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
  },
  plugins: [
    ...(config.plugins ?? []),
    [
      'expo-location',
      {
        locationWhenInUsePermission: 'CG-FOOD usa tu ubicación para marcar en el mapa dónde estás vendiendo.',
      },
    ],
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY }],
    [
      'expo-image-picker',
      {
        photosPermission: 'CG-FOOD usa tus fotos para que puedas ponerle imagen a tus productos.',
        cameraPermission: 'CG-FOOD usa la cámara para que tomes fotos de tus productos.',
        microphonePermission: false,
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 240,
        resizeMode: 'contain',
        backgroundColor: '#FFFFFF',
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/android-icon-monochrome.png',
        color: '#FF5A36',
        defaultChannel: 'default',
      },
    ],
  ],
});
