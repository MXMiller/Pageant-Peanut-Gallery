import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

export function authRedirect(path: 'profile' | 'reset-password'): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}/${path}`;
  }
  return Linking.createURL(path);
}

export function authErrorMessage(value: unknown, fallback: string): string {
  if (value && typeof value === 'object' && 'message' in value && typeof value.message === 'string') {
    return value.message;
  }
  return fallback;
}
