import React, { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { colors } from '../theme/theme';
import { useAuth } from '../context/AuthContext';
import LoginScreen from '../screens/auth/LoginScreen';
import BuyerNavigator from './BuyerNavigator';
import SellerNavigator from './SellerNavigator';
import UpdateNotices from '../components/UpdateNotices';
import { DatosAviso, escucharToques, registrarNotificaciones } from '../lib/notificaciones';

const navigationRef = createNavigationContainerRef<any>();

export default function RootNavigator() {
  const { user, bootstrapping } = useAuth();
  const pendiente = useRef<DatosAviso | null>(null);

  // Al tocar un aviso de pedido, abre ese pedido (si el modo actual de la app tiene esa pantalla).
  const abrirAviso = useCallback(
    (datos: DatosAviso) => {
      if (!datos?.orderId) return;
      const ruta =
        datos.tipo === 'pedido_vendedor' ? 'OrderDetail' : datos.tipo === 'pedido' ? 'OrderTracking' : datos.tipo === 'chat' ? 'Chat' : null;
      if (!ruta) return;
      if (!navigationRef.isReady() || !user) {
        pendiente.current = datos;
        return;
      }
      const rutas = navigationRef.getRootState()?.routeNames ?? [];
      if (rutas.includes(ruta)) navigationRef.navigate(ruta, { orderId: datos.orderId });
    },
    [user]
  );

  useEffect(() => escucharToques(abrirAviso), [abrirAviso]);

  // Con sesión iniciada, registra este celular para recibir avisos.
  useEffect(() => {
    if (user?.id) registrarNotificaciones();
  }, [user?.id]);

  if (bootstrapping) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <>
      <NavigationContainer
        ref={navigationRef}
        onReady={() => {
          const d = pendiente.current;
          pendiente.current = null;
          if (d) abrirAviso(d);
        }}
      >
        {!user ? <LoginScreen /> : user.rol === 'vendedor' ? <SellerNavigator /> : <BuyerNavigator />}
      </NavigationContainer>
      <UpdateNotices />
    </>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
});
