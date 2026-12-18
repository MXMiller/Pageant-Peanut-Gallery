import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/utils/auth-context';
import { supabase } from '@/utils/supabase';

const ink = '#151515';
const gold = '#C6A24A';
const muted = '#776E5B';
const paper = '#FAF9F6';

export default function LoginScreen() {
  const { session, loading } = useAuth();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const emailRedirectTo = () => typeof window !== 'undefined' ? window.location.origin : undefined;

  if (!loading && session) return <Redirect href="/" />;

  const submit = async () => {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      if (mode === 'sign-up') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { username: username.trim().replace(/^@/, '') },
            emailRedirectTo: emailRedirectTo(),
          },
        });
        if (authError) throw authError;
        if (!data.session) setMessage('Check your email for a confirmation link, then come back to sign in.');
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
      }
    } catch (value) {
      setError(value instanceof Error ? value.message : 'Could not connect to your account. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const resendConfirmation = async () => {
    setResending(true);
    setMessage('');
    setError('');
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: emailRedirectTo() },
      });
      if (resendError) throw resendError;
      setMessage('If this address has a pending signup, a new confirmation email is on its way.');
    } catch (value) {
      setError(value instanceof Error ? value.message : 'Could not resend the confirmation email. Please try again later.');
    } finally {
      setResending(false);
    }
  };

  return <SafeAreaView style={styles.safe}>
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Text style={styles.kicker}>PAGEANT PEANUT GALLERY</Text>
        <Text style={styles.brand}>The panel is in session.</Text>
        <Text style={styles.copy}>Sign in to find shared pageants, submit your ballot, and see the judges’ scores come together.</Text>
        <View style={styles.card}>
          <View style={styles.modeRow}>
            <Pressable onPress={() => { setMode('sign-in'); setError(''); setMessage(''); }} style={[styles.modeButton, mode === 'sign-in' && styles.modeActive]}><Text style={[styles.modeText, mode === 'sign-in' && styles.modeTextActive]}>SIGN IN</Text></Pressable>
            <Pressable onPress={() => { setMode('sign-up'); setError(''); setMessage(''); }} style={[styles.modeButton, mode === 'sign-up' && styles.modeActive]}><Text style={[styles.modeText, mode === 'sign-up' && styles.modeTextActive]}>CREATE ACCOUNT</Text></Pressable>
          </View>
          {mode === 'sign-up' && <><Text style={styles.label}>USERNAME</Text><TextInput value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} placeholder="Your pageant name" placeholderTextColor="#968D7E" style={styles.field} /></>}
          <Text style={styles.label}>EMAIL</Text><TextInput value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" placeholder="you@example.com" placeholderTextColor="#968D7E" style={styles.field} />
          <Text style={styles.label}>PASSWORD</Text><TextInput value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" placeholder="At least 6 characters" placeholderTextColor="#968D7E" style={styles.field} onSubmitEditing={submit} />
          {Boolean(message) && <Text style={styles.message}>{message}</Text>}
          {Boolean(error) && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          <Pressable disabled={busy || !email.trim() || !password || (mode === 'sign-up' && !username.trim())} onPress={submit} style={[styles.submit, (busy || !email.trim() || !password || (mode === 'sign-up' && !username.trim())) && styles.disabled]}>
            {busy ? <ActivityIndicator color={ink} /> : <Text style={styles.submitText}>{mode === 'sign-in' ? 'SIGN IN' : 'CREATE ACCOUNT'}</Text>}
          </Pressable>
          {mode === 'sign-up' && <Pressable disabled={resending || !email.trim()} onPress={resendConfirmation} style={styles.resend}>
            {resending ? <ActivityIndicator color={ink} /> : <Text style={[styles.resendText, (!email.trim() || resending) && styles.disabledText]}>RESEND CONFIRMATION EMAIL</Text>}
          </Pressable>}
          <Text style={styles.foot}>Your name will appear beside the ballots you submit.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: paper },
  fill: { flex: 1 },
  page: { flexGrow: 1, justifyContent: 'center', padding: 24, width: '100%', maxWidth: 540, alignSelf: 'center' },
  kicker: { fontSize: 9, fontWeight: '900', letterSpacing: 1.5, color: muted },
  brand: { fontFamily: 'Georgia', fontSize: 34, fontWeight: '700', color: ink, marginTop: 8 },
  copy: { fontSize: 13, lineHeight: 19, color: '#625F59', marginTop: 9, marginBottom: 22 },
  card: { padding: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D8CCAC', borderRadius: 8 },
  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  modeButton: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D8CCAC', borderRadius: 5 },
  modeActive: { backgroundColor: '#F5EEDC', borderColor: gold },
  modeText: { fontSize: 8, fontWeight: '900', letterSpacing: 0.7, color: muted },
  modeTextActive: { color: ink },
  label: { fontSize: 9, fontWeight: '900', letterSpacing: 1, color: muted, marginTop: 14, marginBottom: 7 },
  field: { height: 46, borderWidth: 1, borderColor: '#D8CCAC', borderRadius: 5, paddingHorizontal: 11, backgroundColor: paper, fontSize: 13, color: ink },
  submit: { height: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: gold, borderRadius: 5, marginTop: 20 },
  submitText: { fontSize: 10, fontWeight: '900', letterSpacing: 1, color: ink },
  resend: { minHeight: 38, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  resendText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.5, color: ink, textDecorationLine: 'underline' },
  disabledText: { opacity: 0.45 },
  disabled: { opacity: 0.5 },
  message: { fontSize: 11, lineHeight: 16, color: '#426045', marginTop: 11 },
  error: { fontSize: 11, lineHeight: 16, color: '#9C3535', marginTop: 11 },
  foot: { fontSize: 10, textAlign: 'center', color: muted, marginTop: 15 },
});
