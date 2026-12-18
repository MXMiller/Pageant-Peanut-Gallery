import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { Redirect, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthProvider, useAuth } from '@/utils/auth-context';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();
  return <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
    <AuthProvider>
      <AnimatedSplashOverlay />
      <AuthenticatedRoutes />
    </AuthProvider>
  </ThemeProvider>;
}

function AuthenticatedRoutes() {
  const { session, loading } = useAuth();
  const pathname = usePathname();
  if (loading) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAF9F6' }}><ActivityIndicator color="#C6A24A" /></View>;
  if (!session && pathname !== '/login') return <Redirect href={'/login' as never} />;
  if (session && pathname === '/login') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }}>
    <Stack.Screen name="login" />
    <Stack.Screen name="(tabs)" />
    <Stack.Screen name="event/[id]" />
  </Stack>;
}
