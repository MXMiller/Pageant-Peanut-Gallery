import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const PromptContext = createContext<(() => void) | null>(null);

export function AccountPromptProvider({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  const showPrompt = useCallback(() => setVisible(true), []);
  const navigate = (page: '/sign-in' | '/create-account') => {
    setVisible(false);
    router.push(page);
  };

  return <PromptContext.Provider value={showPrompt}>
    <View style={s.root}>
      {children}
      {visible && <SafeAreaView edges={['bottom']} pointerEvents="box-none" style={s.overlay}>
        <View style={s.card}>
          <View style={s.heading}>
            <Text style={s.title}>Account required</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Dismiss account prompt" onPress={() => setVisible(false)} style={s.close}>
              <Text style={s.closeText}>×</Text>
            </Pressable>
          </View>
          <Text style={s.copy}>Sign in or create an account to manage events and scorecards.</Text>
          <View style={s.actions}>
            <Pressable accessibilityRole="button" onPress={() => navigate('/sign-in')} style={s.button}><Text style={s.buttonText}>SIGN IN</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => navigate('/create-account')} style={s.button}><Text style={s.buttonText}>CREATE ACCOUNT</Text></Pressable>
          </View>
        </View>
      </SafeAreaView>}
    </View>
  </PromptContext.Provider>;
}

export function useAccountPrompt() {
  const show = useContext(PromptContext);
  if (!show) throw new Error('useAccountPrompt requires AccountPromptProvider');
  return show;
}

const s = StyleSheet.create({
  root: { flex: 1 },
  overlay: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center', zIndex: 100, elevation: 12 },
  card: { width: '94%', maxWidth: 440, backgroundColor: '#151515', borderWidth: 1, borderColor: '#C6A24A', borderRadius: 10, padding: 16, marginBottom: 10, gap: 8 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#FFFFFF', fontFamily: 'Georgia', fontSize: 19, fontWeight: '700' },
  close: { paddingHorizontal: 8, paddingVertical: 2 },
  closeText: { color: '#C6A24A', fontSize: 24 },
  copy: { color: '#E8E4DA', fontSize: 13, lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  button: { backgroundColor: '#C6A24A', paddingHorizontal: 14, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 5 },
  buttonText: { color: '#151515', fontSize: 10, fontWeight: '900', letterSpacing: .7 },
});
