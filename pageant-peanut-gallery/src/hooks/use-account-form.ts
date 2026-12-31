import { router } from 'expo-router';
import { useState } from 'react';
import { authErrorMessage, authRedirect } from '@/utils/auth-redirect';
import { supabase } from '@/utils/supabase';

export function useAccountForm(mode: 'login' | 'signup') {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const signup = mode === 'signup';
  const submit = async (values?: { email: string; username: string; password: string }) => {
    const credentials = values ?? { email, username, password };
    setBusy(true); setMessage('');
    try {
      if (signup) {
        if (!/^[a-zA-Z0-9_ ]{3,24}$/.test(credentials.username.trim())) throw new Error('Use 3–24 letters, numbers, spaces, or underscores for your username.');
        const { data: existing, error: lookupError } = await supabase.from('profiles')
          .select('id').eq('username', credentials.username.trim()).limit(1).maybeSingle();
        if (lookupError) throw new Error('Could not check username availability. Please try again.');
        if (existing) throw new Error('That username is already taken. Please choose another.');
        const { data, error } = await supabase.auth.signUp({
          email: credentials.email.trim(), password: credentials.password,
          options: { data: { username: credentials.username.trim() }, emailRedirectTo: authRedirect('profile') },
        });
        if (error) throw error;
        if (data.user?.identities?.length === 0) {
          throw new Error('Could not create an account with these details. If you already have an account, sign in or reset your password.');
        }
        if (!data.session) {
          setUsername(''); setEmail(''); setPassword('');
          setConfirmationSent(true);
          setMessage('Check your email to confirm your account, then sign in.');
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: credentials.email.trim(), password: credentials.password });
        if (error) throw error;
      }
      router.replace('/profile');
    } catch (value) {
      setMessage(authErrorMessage(value, 'Could not access your account. Please try again.'));
    } finally { setBusy(false); }
  };
  return { email, setEmail, username, setUsername, password, setPassword, message, busy, confirmationSent, signup, submit };
}
