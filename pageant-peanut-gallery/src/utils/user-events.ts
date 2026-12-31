import type { Contestant, EventCategory, PageantEvent } from '@/constants/events';
import { defaultCategories, defaultContestants } from '@/constants/events';
import { supabase } from '@/utils/supabase';

type EventRow = {
  id: string;
  owner_id: string;
  name: string;
  subtitle: string;
  venue: string;
  status: string;
  color: string;
  categories: EventCategory[];
  contestants: Contestant[];
};

function toPageantEvent(row: EventRow): PageantEvent {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    subtitle: row.subtitle,
    venue: row.venue,
    status: row.status,
    color: row.color,
    categories: row.categories ?? [],
    contestants: row.contestants ?? [],
  };
}

export async function loadUserEvents(): Promise<PageantEvent[]> {
  const { data, error } = await supabase.from('events')
    .select('id, owner_id, name, subtitle, venue, status, color, categories, contestants')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => toPageantEvent(row as EventRow));
}

export async function loadUserEvent(id: string): Promise<PageantEvent | null> {
  const { data, error } = await supabase.from('events')
    .select('id, owner_id, name, subtitle, venue, status, color, categories, contestants')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? toPageantEvent(data as EventRow) : null;
}

export async function createUserEvent(ownerId: string, event: Pick<PageantEvent, 'name' | 'subtitle' | 'venue' | 'status' | 'color'>): Promise<PageantEvent> {
  const { data, error } = await supabase.from('events').insert({
    owner_id: ownerId,
    name: event.name,
    subtitle: event.subtitle,
    venue: event.venue,
    status: event.status,
    color: event.color,
    categories: defaultCategories,
    contestants: defaultContestants,
  }).select('id, owner_id, name, subtitle, venue, status, color, categories, contestants').single();
  if (error) throw error;
  return toPageantEvent(data as EventRow);
}

export async function updateUserEvent(id: string, event: Pick<PageantEvent, 'name' | 'subtitle' | 'venue'>): Promise<void> {
  const { error } = await supabase.from('events').update({
    name: event.name,
    subtitle: event.subtitle,
    venue: event.venue,
    updated_at: new Date().toISOString(),
  }).eq('id', id);
  if (error) throw error;
}

export async function deleteUserEvent(id: string, ownerId: string): Promise<void> {
  const { data, error } = await supabase.from('events')
    .delete()
    .eq('id', id)
    .eq('owner_id', ownerId)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Only the event creator can delete this event.');
}

export async function updateEventScorecard(id: string, categories: EventCategory[], contestants: Contestant[]): Promise<void> {
  const { error } = await supabase.from('events').update({
    categories,
    contestants,
    updated_at: new Date().toISOString(),
  }).eq('id', id);
  if (error) throw error;
}

export function subscribeToEvents(onChange: () => void) {
  const channel = supabase.channel(`shared-events-${Date.now()}-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, onChange)
    .subscribe();
  return () => { void supabase.removeChannel(channel); };
}

export function mapEventRow(row: EventRow): PageantEvent {
  return toPageantEvent(row);
}

export async function loadEditorEventIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from('event_editors').select('event_id').eq('user_id', userId);
  if (error) throw error;
  return (data ?? []).map(row => String(row.event_id));
}

export async function loadEventEditors(eventId: string): Promise<{ id: string; username: string }[]> {
  const { data, error } = await supabase.from('event_editors').select('user_id').eq('event_id', eventId);
  if (error) throw error;
  const ids = (data ?? []).map(row => String(row.user_id));
  if (!ids.length) return [];
  const profiles = await supabase.from('profiles').select('id, username').in('id', ids);
  if (profiles.error) throw profiles.error;
  return (profiles.data ?? []) as { id: string; username: string }[];
}

export async function addEventEditor(eventId: string, username: string): Promise<void> {
  const { data, error } = await supabase.from('profiles').select('id').eq('username', username.trim()).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('No account with that username was found.');
  const result = await supabase.from('event_editors').insert({ event_id: eventId, user_id: data.id });
  if (result.error) throw result.error;
}

export async function removeEventEditor(eventId: string, userId: string): Promise<void> {
  const { error } = await supabase.from('event_editors').delete().eq('event_id', eventId).eq('user_id', userId);
  if (error) throw error;
}

export type EventDisplayRole = 'Peanut Gallery' | 'Official Judge' | 'Event Organizer';

export async function loadEventRole(eventId: string, userId: string): Promise<EventDisplayRole> {
  const { data, error } = await supabase.rpc('event_display_role', { target_event: eventId, target_user: userId });
  if (error) throw error;
  return data === 'Event Organizer' || data === 'Official Judge' ? data : 'Peanut Gallery';
}

export async function loadEventJudges(eventId: string): Promise<{ id: string; username: string }[]> {
  const { data, error } = await supabase.from('event_judges').select('user_id').eq('event_id', eventId);
  if (error) throw error;
  const ids = (data ?? []).map(row => String(row.user_id));
  if (!ids.length) return [];
  const profiles = await supabase.from('profiles').select('id, username').in('id', ids);
  if (profiles.error) throw profiles.error;
  return (profiles.data ?? []) as { id: string; username: string }[];
}

export async function addEventJudge(eventId: string, username: string): Promise<void> {
  const { data, error } = await supabase.from('profiles').select('id').eq('username', username.trim()).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('No account with that username was found.');
  const result = await supabase.from('event_judges').insert({ event_id: eventId, user_id: data.id });
  if (result.error?.code === '23505') throw new Error('This user is already an official judge.');
  if (result.error) throw result.error;
}

export async function removeEventJudge(eventId: string, userId: string): Promise<void> {
  const { data, error } = await supabase.from('event_judges').delete()
    .eq('event_id', eventId).eq('user_id', userId).select('user_id').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Could not remove this judge.');
}

export async function loadOrganizedEvents(userId: string): Promise<PageantEvent[]> {
  const [owned, editors] = await Promise.all([
    supabase.from('events').select('id, owner_id, name, subtitle, venue, status, color, categories, contestants').eq('owner_id', userId),
    supabase.from('event_editors').select('event_id').eq('user_id', userId),
  ]);
  if (owned.error) throw owned.error;
  if (editors.error) throw editors.error;
  const events = (owned.data ?? []).map(row => toPageantEvent(row as EventRow));
  const ownedIds = new Set(events.map(event => event.id));
  const ids = (editors.data ?? []).map(row => String(row.event_id)).filter(id => !ownedIds.has(id));
  if (!ids.length) return events;
  const { data, error } = await supabase.from('events')
    .select('id, owner_id, name, subtitle, venue, status, color, categories, contestants').in('id', ids);
  if (error) throw error;
  return [...events, ...(data ?? []).map(row => toPageantEvent(row as EventRow))];
}

export async function loadJudgedEvents(userId: string): Promise<PageantEvent[]> {
  const { data: assignments, error } = await supabase.from('event_judges').select('event_id').eq('user_id', userId);
  if (error) throw error;
  const ids = (assignments ?? []).map(row => String(row.event_id));
  if (!ids.length) return [];
  const { data, error: eventsError } = await supabase.from('events')
    .select('id, owner_id, name, subtitle, venue, status, color, categories, contestants').in('id', ids);
  if (eventsError) throw eventsError;
  return (data ?? []).map(row => toPageantEvent(row as EventRow));
}
