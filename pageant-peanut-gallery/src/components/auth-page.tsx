import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const authStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAF9F6' },
  page: { width: '100%', maxWidth: 520, alignSelf: 'center', padding: 22, paddingBottom: 60, gap: 12 },
  back: { color: '#776E5B', fontSize: 12, fontWeight: '800', paddingVertical: 10 },
  kicker: { color: '#776E5B', fontSize: 10, fontWeight: '900', letterSpacing: 1.3 },
  heading: { fontFamily: 'Georgia', fontSize: 30, fontWeight: '700', color: '#151515' },
  copy: { fontSize: 14, lineHeight: 21, color: '#776E5B' },
  field: { minHeight: 48, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D8CCAC', borderRadius: 6, paddingHorizontal: 12, color: '#151515', fontSize: 15 },
  button: { minHeight: 48, backgroundColor: '#C6A24A', borderRadius: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  buttonText: { fontSize: 11, fontWeight: '900', letterSpacing: .8, color: '#151515' },
  link: { fontSize: 14, fontWeight: '700', color: '#806017', paddingVertical: 8 },
  error: { fontSize: 13, lineHeight: 19, color: '#9C3535' },
});

export default function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return <SafeAreaView style={authStyles.safe} edges={['top', 'bottom']}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={authStyles.page}>
      <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace('/profile')}>
        <Text style={authStyles.back}>BACK</Text>
      </Pressable>
      <View>
        <Text style={authStyles.kicker}>PAGEANT PEANUT GALLERY</Text>
        <Text style={authStyles.heading}>{title}</Text>
      </View>
      {children}
    </ScrollView>
  </SafeAreaView>;
}
