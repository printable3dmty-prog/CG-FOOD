import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';

// La pantalla de inicio nativa (estática) se queda hasta que esta animación está lista,
// para que no haya parpadeo entre las dos.
SplashScreen.preventAutoHideAsync().catch(() => {});

// Capas del logo (mismo lienzo de 660×527, se apilan exactas). Ver assets/splash/.
const CAPAS = {
  cuerpo: require('../../assets/splash/cuerpo.png'),
  letrero: require('../../assets/splash/letrero.png'),
  tapa: require('../../assets/splash/tapa.png'),
  gotas: require('../../assets/splash/gotas.png'),
};
const ANCHO = 240;
const ALTO = Math.round((ANCHO * 527) / 660);

interface Props {
  onTerminar: () => void;
}

// Animación de entrada: se levanta la tapa del cloche (¡sale vapor!), cae con rebote,
// el letrero "CG FOOD" hace un pulso y todo se desvanece hacia la app. ~1.9 s.
export default function AnimatedSplash({ onTerminar }: Props) {
  const tapa = useRef(new Animated.Value(0)).current; // 0 cerrada · 1 levantada
  const gotas = useRef(new Animated.Value(0)).current; // 0 en reposo · 1 salpicando
  const letrero = useRef(new Animated.Value(0)).current;
  const entrada = useRef(new Animated.Value(0)).current; // aparición del logo
  const salida = useRef(new Animated.Value(0)).current; // 0 visible · 1 desvanecido
  const [listo, setListo] = useState(false);

  const arrancar = async () => {
    await SplashScreen.hideAsync().catch(() => {});
    const sinMovimiento = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
    const nativo = { useNativeDriver: true };

    if (sinMovimiento) {
      entrada.setValue(1);
      Animated.timing(salida, { toValue: 1, duration: 300, delay: 400, ...nativo }).start(onTerminar);
      return;
    }

    Animated.sequence([
      Animated.timing(entrada, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(1.6)), ...nativo }),
      // Se levanta la tapa y salpican las gotas.
      Animated.parallel([
        Animated.timing(tapa, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), ...nativo }),
        Animated.timing(gotas, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), ...nativo }),
      ]),
      Animated.delay(90),
      // Cae con rebote y las gotas regresan.
      Animated.parallel([
        Animated.spring(tapa, { toValue: 0, friction: 4, tension: 140, ...nativo }),
        Animated.spring(gotas, { toValue: 0, friction: 5, tension: 120, ...nativo }),
      ]),
      // Pulso del letrero.
      Animated.timing(letrero, { toValue: 1, duration: 170, easing: Easing.out(Easing.quad), ...nativo }),
      Animated.timing(letrero, { toValue: 0, duration: 200, easing: Easing.in(Easing.quad), ...nativo }),
      Animated.delay(120),
      Animated.timing(salida, { toValue: 1, duration: 320, easing: Easing.in(Easing.cubic), ...nativo }),
    ]).start(() => onTerminar());
  };

  useEffect(() => {
    if (listo) arrancar();
  }, [listo]);

  const capa = (src: any, transform: any[] = []) => (
    <Animated.Image source={src} style={[StyleSheet.absoluteFill, { width: ANCHO, height: ALTO, transform }]} resizeMode="contain" />
  );

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.fondo, { opacity: salida.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}
      onLayout={() => setListo(true)}
      accessible
      accessibilityLabel="CG FOOD"
    >
      <Animated.View
        style={{
          width: ANCHO,
          height: ALTO,
          transform: [
            { scale: entrada.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
            { scale: salida.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] }) },
          ],
        }}
      >
        {capa(CAPAS.cuerpo)}
        {capa(CAPAS.letrero, [
          { translateY: ALTO * 0.378 }, // mueve el centro de escala al centro del letrero (87.8 % de alto)
          { scale: letrero.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
          { translateY: -ALTO * 0.378 },
        ])}
        {capa(CAPAS.gotas, [
          { translateX: ANCHO * 0.313 }, // centro de las gotas: 81.3 % × 24.4 %
          { translateY: -ALTO * 0.256 },
          { translateX: gotas.interpolate({ inputRange: [0, 1], outputRange: [0, 6] }) },
          { translateY: gotas.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) },
          { scale: gotas.interpolate({ inputRange: [0, 1], outputRange: [1, 1.3] }) },
          { translateX: -ANCHO * 0.313 },
          { translateY: ALTO * 0.256 },
        ])}
        {capa(CAPAS.tapa, [
          { translateX: ANCHO * 0.3 }, // gira desde el lado derecho del borde, como si se abriera
          { translateY: -ALTO * 0.2 },
          { translateY: tapa.interpolate({ inputRange: [0, 1], outputRange: [0, -ALTO * 0.16] }) },
          { rotate: tapa.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-14deg'] }) },
          { translateX: -ANCHO * 0.3 },
          { translateY: ALTO * 0.2 },
        ])}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fondo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, elevation: 100, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
});
