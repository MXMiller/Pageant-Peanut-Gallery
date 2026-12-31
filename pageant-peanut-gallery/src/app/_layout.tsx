import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AccountPromptProvider } from '@/components/account-prompt';
import { AuthProvider, useAuth } from '@/utils/auth-context';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();
  return <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
    <AuthProvider>
      <AnimatedSplashOverlay />
      <AccountPromptProvider><AuthenticatedRoutes /></AccountPromptProvider>
    </AuthProvider>
  </ThemeProvider>;
}

function AuthenticatedRoutes() {
  const { session, loading, error, retry } = useAuth();
  if (loading) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAF9F6' }}><ActivityIndicator color="#C6A24A" /></View>;
  if (!session) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAF9F6', padding: 24 }}>
    <Text style={{ maxWidth: 480, textAlign: 'center', color: '#151515', fontSize: 15, lineHeight: 23 }}>{error || 'Could not start a guest session.'}</Text>
    <Pressable onPress={() => void retry()} style={{ marginTop: 16, backgroundColor: '#C6A24A', paddingHorizontal: 18, paddingVertical: 12, borderRadius: 6 }}><Text style={{ color: '#151515', fontWeight: '800' }}>RETRY</Text></Pressable>
  </View>;
  return <Stack screenOptions={{ headerShown: false }}>
    <Stack.Screen name="(tabs)" />
    <Stack.Screen name="event/[id]" />
  </Stack>;
}
