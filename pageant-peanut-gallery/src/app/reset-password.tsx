import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import AuthPage, { authStyles as s } from '@/components/auth-page';
import PasswordField from '@/components/password-field';
import { useAuth } from '@/utils/auth-context';
import { authErrorMessage } from '@/utils/auth-redirect';
import { supabase } from '@/utils/supabase';

export default function ResetPasswordScreen() {
  const { user, loading } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (password !== confirm) { setMessage('Passwords do not match.'); return; }
    setBusy(true); setMessage('');
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      router.replace('/profile');
    } catch (value) { setMessage(authErrorMessage(value, 'Could not reset your password.')); }
    finally { setBusy(false); }
  };
  return <AuthPage title="Choose a new password">
    {loading ? <ActivityIndicator color="#C6A24A" /> : !user || user.is_anonymous
      ? <Text style={s.copy}>Open the password reset link from your email to continue.</Text>
      : <>
        <PasswordField accessibilityLabel="New password" placeholder="New password" autoComplete="new-password" value={password} onChangeText={setPassword} />
        <PasswordField accessibilityLabel="Confirm password" placeholder="Confirm password" autoComplete="new-password" value={confirm} onChangeText={setConfirm} />
        <Pressable style={s.button} disabled={busy || !password || !confirm} onPress={() => void submit()}>
          {busy ? <ActivityIndicator color="#151515" /> : <Text style={s.buttonText}>SAVE PASSWORD</Text>}
        </Pressable>
      </>}
    {!!message && <Text accessibilityRole="alert" style={s.error}>{message}</Text>}
  </AuthPage>;
}
