import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/theme';
import SellerDashboardScreen from '../screens/seller/SellerDashboardScreen';
import SellerMenuScreen from '../screens/seller/SellerMenuScreen';
import SellerOrdersScreen from '../screens/seller/SellerOrdersScreen';
import SellerProfileScreen from '../screens/seller/SellerProfileScreen';
import SellerOrderDetailScreen from '../screens/seller/SellerOrderDetailScreen';
import AddProductScreen from '../screens/seller/AddProductScreen';
import SellerLocationScreen from '../screens/seller/SellerLocationScreen';
import ChatScreen from '../screens/shared/ChatScreen';
import { SellerStackParamList, SellerTabParamList } from './types';

const Stack = createNativeStackNavigator<SellerStackParamList>();
const Tab = createBottomTabNavigator<SellerTabParamList>();

function SellerTabs() {
  // Igual que en BuyerNavigator: en Android con gestos, el sistema dibuja su barra
  // encima del contenido si no le damos espacio propio abajo (edge-to-edge).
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
        name="Panel"
        component={SellerDashboardScreen}
        options={{
          title: 'Panel',
          tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Menu"
        component={SellerMenuScreen}
        options={{
          title: 'Menú',
          tabBarIcon: ({ color, size }) => <Ionicons name="restaurant-outline" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="PedidosVendedor"
        component={SellerOrdersScreen}
        options={{
          title: 'Pedidos',
          tabBarIcon: ({ color, size }) => <Ionicons name="receipt-outline" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="PerfilVendedor"
        component={SellerProfileScreen}
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function SellerNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="SellerTabs" component={SellerTabs} />
      <Stack.Screen
        name="OrderDetail"
        component={SellerOrderDetailScreen}
        options={{ headerShown: true, title: 'Detalle del pedido' }}
      />
      <Stack.Screen
        name="AddProduct"
        component={AddProductScreen}
        options={({ route }) => ({ headerShown: true, title: route.params?.product ? 'Editar producto' : 'Nuevo producto', presentation: 'modal' })}
      />
      <Stack.Screen
        name="SellerLocation"
        component={SellerLocationScreen}
        options={{ headerShown: true, title: 'Mi ubicación' }}
      />
      <Stack.Screen name="Chat" component={ChatScreen} options={{ headerShown: true, title: 'Chat' }} />
    </Stack.Navigator>
  );
}
