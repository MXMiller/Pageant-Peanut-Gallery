import { Link } from 'expo-router';
import { ActivityIndicator, Pressable, Text, TextInput } from 'react-native';
import AuthPage, { authStyles as s } from '@/components/auth-page';
import PasswordField from '@/components/password-field';
import { useAccountForm } from '@/hooks/use-account-form';

export default function AccountForm({ mode }: { mode: 'login' | 'signup' }) {
  const { email, setEmail, username, setUsername, password, setPassword, message, busy, confirmationSent, signup, submit } = useAccountForm(mode);
  return <AuthPage title={signup ? 'Create an account' : 'Sign in'}>
    {!confirmationSent && <>
    <Text style={s.copy}>{signup ? 'Create an account to manage events and keep your ballots together.' : 'Access your profile and manage your events.'}</Text>
    {signup && <TextInput style={s.field} accessibilityLabel="Username" placeholder="Username" autoCapitalize="none" autoComplete="nickname" value={username} onChangeText={setUsername} />}
    <TextInput style={s.field} accessibilityLabel="Email" placeholder="Email" autoCapitalize="none" keyboardType="email-address" autoComplete={signup ? 'email' : 'username'} value={email} onChangeText={setEmail} />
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
