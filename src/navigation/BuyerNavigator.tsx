import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/theme';
import HomeScreen from '../screens/buyer/HomeScreen';
import OrderHistoryScreen from '../screens/buyer/OrderHistoryScreen';
import ProfileScreen from '../screens/buyer/ProfileScreen';
import VendorMenuScreen from '../screens/buyer/VendorMenuScreen';
import CartScreen from '../screens/buyer/CartScreen';
import CheckoutScreen from '../screens/buyer/CheckoutScreen';
import OrderTrackingScreen from '../screens/buyer/OrderTrackingScreen';
import CreateVendorScreen from '../screens/buyer/CreateVendorScreen';
import AdminVendorsScreen from '../screens/buyer/AdminVendorsScreen';
import AdminPayoutsScreen from '../screens/buyer/AdminPayoutsScreen';
import ChatScreen from '../screens/shared/ChatScreen';
import { BuyerStackParamList, BuyerTabParamList } from './types';

const Stack = createNativeStackNavigator<BuyerStackParamList>();
const Tab = createBottomTabNavigator<BuyerTabParamList>();

function BuyerTabs() {
  // En Android con navegación por gestos, el sistema dibuja su barra/píldora encima del
  // contenido en vez de dejarle su propio espacio (edge-to-edge). Sin este ajuste, esa
  // franja del sistema le "roba" los toques a los botones del menú inferior de la app.
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          borderTopColor: colors.border,
          height: 60 + insets.bottom,
          paddingBottom: 8 + insets.bottom,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Pedidos"
        component={OrderHistoryScreen}
        options={{
          title: 'Pedidos',
          tabBarIcon: ({ color, size }) => <Ionicons name="receipt-outline" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Perfil"
        component={ProfileScreen}
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function BuyerNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="BuyerTabs" component={BuyerTabs} />
      <Stack.Screen name="VendorMenu" component={VendorMenuScreen} />
      <Stack.Screen
        name="AdminVendors"
        component={AdminVendorsScreen}
        options={{ headerShown: true, title: 'Solicitudes de vendedores' }}
      />
      <Stack.Screen
        name="AdminPayouts"
        component={AdminPayoutsScreen}
        options={{ headerShown: true, title: 'Pagos y reembolsos' }}
      />
      <Stack.Screen name="Cart" component={CartScreen} options={{ headerShown: true, title: 'Carrito' }} />
      <Stack.Screen name="Checkout" component={CheckoutScreen} options={{ headerShown: true, title: 'Pago' }} />
      <Stack.Screen
        name="OrderTracking"
        component={OrderTrackingScreen}
        options={{ headerShown: true, title: 'Tu pedido', headerBackVisible: false }}
      />
      <Stack.Screen name="Chat" component={ChatScreen} options={{ headerShown: true, title: 'Chat' }} />
      <Stack.Screen
        name="CreateVendor"
        component={CreateVendorScreen}
        options={{ headerShown: true, title: 'Crear negocio', presentation: 'modal' }}
      />
    </Stack.Navigator>
  );
}
