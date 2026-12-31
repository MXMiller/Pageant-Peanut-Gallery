import { supabase } from '@/utils/supabase';

export type UserProfile = { id: string; username: string; title: string };
const defaultTitle = 'Peanut Gallery Judge';

export async function loadUserProfile(userId: string, email?: string): Promise<UserProfile> {
  const { data, error } = await supabase.from('profiles').select('id, username, title').eq('id', userId).maybeSingle();
  if (error) throw error;
  if (data) return data as UserProfile;

  const fallback = email?.split('@')[0]?.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20) || `judge_${userId.slice(0, 8)}`;
  const { data: created, error: createError } = await supabase.from('profiles')
    .insert({ id: userId, username: fallback, title: defaultTitle })
    .select('id, username, title')
    .single();
  if (createError) throw createError;
  return created as UserProfile;
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const { error } = await supabase.from('profiles').update({
    username: profile.username,
    title: profile.title,
  }).eq('id', profile.id).select('id').single();
  if (error?.code === '23505') throw new Error('That username is already taken. Please choose another.');
  if (error) throw error;
}
