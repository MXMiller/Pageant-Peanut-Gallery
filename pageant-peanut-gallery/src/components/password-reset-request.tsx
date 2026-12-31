import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput } from 'react-native';
import AuthPage, { authStyles as s } from '@/components/auth-page';
import { authErrorMessage, authRedirect } from '@/utils/auth-redirect';
import { supabase } from '@/utils/supabase';

export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: authRedirect('reset-password') });
  if (error) throw error;
}

export default function PasswordResetRequest() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setMessage('');
    try {
      await sendPasswordReset(email);
      setMessage('If an account exists for this email, a password reset link has been sent.');
    } catch (value) { setMessage(authErrorMessage(value, 'Could not send the reset email.')); }
    finally { setBusy(false); }
  };
  return <AuthPage title="Reset password">
    <Text style={s.copy}>Enter the email address associated with your account.</Text>
    <TextInput style={s.field} accessibilityLabel="Email" placeholder="Email" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
    <Pressable style={s.button} disabled={busy || !email.trim()} onPress={() => void submit()}>
      {busy ? <ActivityIndicator color="#151515" /> : <Text style={s.buttonText}>SEND RESET EMAIL</Text>}
    </Pressable>
    {!!message && <Text accessibilityRole="alert" style={s.copy}>{message}</Text>}
  </AuthPage>;
}
