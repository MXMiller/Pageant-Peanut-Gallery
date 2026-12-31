import { Link } from 'expo-router';
import { useState, type CSSProperties, type FormEvent } from 'react';
import { Text } from 'react-native';
import AuthPage, { authStyles as s } from '@/components/auth-page';
import { useAccountForm } from '@/hooks/use-account-form';

const field: CSSProperties = {
  boxSizing: 'border-box', width: '100%', minHeight: 48, padding: '0 12px',
  border: '1px solid #D8CCAC', borderRadius: 6, backgroundColor: '#FFFFFF',
  color: '#151515', fontSize: 15,
};
const button: CSSProperties = {
  minHeight: 48, border: 0, borderRadius: 6, backgroundColor: '#C6A24A',
  color: '#151515', fontSize: 11, fontWeight: 900, letterSpacing: '.8px', cursor: 'pointer',
};

export default function AccountForm({ mode }: { mode: 'login' | 'signup' }) {
  const { message, busy, confirmationSent, signup, submit } = useAccountForm(mode);
  const [visible, setVisible] = useState(false);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    void submit({
      email: String(data.get('email') ?? ''),
      username: String(data.get('display_name') ?? ''),
      password: String(data.get('password') ?? ''),
    });
  };

  return <AuthPage title={signup ? 'Create an account' : 'Sign in'}>
    {!confirmationSent && <>
      <Text style={s.copy}>{signup ? 'Create an account to manage events and keep your ballots together.' : 'Access your profile and manage your events.'}</Text>
      <form id="pageant-peanut-gallery-auth" onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {signup && <input aria-label="Username" name="display_name" autoComplete="nickname" placeholder="Username" required style={field} />}
        <input aria-label="Email" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Email" required style={field} />
        <div style={{ position: 'relative' }}>
          <input aria-label="Password" name="password" type={visible ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} placeholder="Password" required style={{ ...field, paddingRight: 70 }} />
          <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(value => !value)} style={{ position: 'absolute', right: 8, top: 0, height: '100%', border: 0, background: 'transparent', color: '#806017', fontWeight: 900, fontSize: 11, cursor: 'pointer' }}>{visible ? 'HIDE' : 'SHOW'}</button>
        </div>
        <button type="submit" disabled={busy} style={button}>{busy ? 'PLEASE WAIT' : signup ? 'CREATE ACCOUNT' : 'SIGN IN'}</button>
      </form>
    </>}
    {!!message && <Text accessibilityRole="alert" style={s.copy}>{message}</Text>}
    {!signup && <Link href="/forgot-password" style={s.link}>Forgot your password?</Link>}
    <Link href={signup ? '/sign-in' : '/create-account'} style={s.link}>{confirmationSent ? 'Go to sign in' : signup ? 'Already have an account? Sign in' : 'Create an account'}</Link>
  </AuthPage>;
}
