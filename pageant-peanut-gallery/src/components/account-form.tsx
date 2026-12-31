import { Link, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput } from 'react-native';
import AuthPage, { authStyles as s } from '@/components/auth-page';
import PasswordField from '@/components/password-field';
import { authErrorMessage, authRedirect } from '@/utils/auth-redirect';
import { supabase } from '@/utils/supabase';

export default function AccountForm({ mode }: { mode: 'login' | 'signup' }) {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const signup = mode === 'signup';
  const submit = async () => {
    setBusy(true); setMessage('');
    try {
      if (signup) {
        if (!/^[a-zA-Z0-9_ ]{3,24}$/.test(username.trim())) throw new Error('Use 3–24 letters, numbers, spaces, or underscores for your username.');
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { username: username.trim() }, emailRedirectTo: authRedirect('profile') },
        });
        if (error) throw error;
        if (!data.session) {
          setUsername(''); setEmail(''); setPassword('');
          setConfirmationSent(true);
          setMessage('Check your email to confirm your account, then sign in.');
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
      router.replace('/profile');
    } catch (value) {
      setMessage(authErrorMessage(value, 'Could not access your account. Please try again.'));
    } finally { setBusy(false); }
  };
  return <AuthPage title={signup ? 'Create an account' : 'Sign in'}>
    {!confirmationSent && <>
    <Text style={s.copy}>{signup ? 'Create an account to manage events and keep your ballots together.' : 'Access your profile and manage your events.'}</Text>
    {signup && <TextInput style={s.field} accessibilityLabel="Username" placeholder="Username" autoCapitalize="none" value={username} onChangeText={setUsername} />}
    <TextInput style={s.field} accessibilityLabel="Email" placeholder="Email" autoCapitalize="none" keyboardType="email-address" autoComplete="email" value={email} onChangeText={setEmail} />
    <PasswordField accessibilityLabel="Password" placeholder="Password" autoComplete={signup ? 'new-password' : 'current-password'} value={password} onChangeText={setPassword} />
    </>}
    {!!message && <Text accessibilityRole="alert" style={s.copy}>{message}</Text>}
    {!confirmationSent && <Pressable style={s.button} disabled={busy || !email.trim() || !password || (signup && !username.trim())} onPress={() => void submit()}>
      {busy ? <ActivityIndicator color="#151515" /> : <Text style={s.buttonText}>{signup ? 'CREATE ACCOUNT' : 'SIGN IN'}</Text>}
    </Pressable>}
    {!signup && <Link href="/forgot-password" style={s.link}>Forgot your password?</Link>}
    <Link href={signup ? '/sign-in' : '/create-account'} style={s.link}>{confirmationSent ? 'Go to sign in' : signup ? 'Already have an account? Sign in' : 'Create an account'}</Link>
  </AuthPage>;
}
