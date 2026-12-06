import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { VendorsProvider } from './src/context/VendorsContext';
import { CartProvider } from './src/context/CartContext';
import RootNavigator from './src/navigation/RootNavigator';
import AnimatedSplash from './src/components/AnimatedSplash';

export default function App() {
  const [intro, setIntro] = useState(true);
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <VendorsProvider>
          <CartProvider>
            <StatusBar style="dark" />
            <RootNavigator />
            {intro && <AnimatedSplash onTerminar={() => setIntro(false)} />}
          </CartProvider>
        </VendorsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
