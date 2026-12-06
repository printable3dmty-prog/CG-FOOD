// Configuración dinámica: toma app.json y agrega los plugins del mapa y la ubicación.
// La clave de Google Maps NO va en el repositorio: se lee de la variable de entorno
// GOOGLE_MAPS_API_KEY (en EAS: `eas env:create`, ver README).
module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    [
      'expo-location',
      {
        locationWhenInUsePermission: 'CG-FOOD usa tu ubicación para marcar en el mapa dónde estás vendiendo.',
      },
    ],
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY }],
  ],
});
