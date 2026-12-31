import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import type { Contestant, EventCategory, PageantEvent } from '@/constants/events';
import { supabase } from '@/utils/supabase';

export type SubmittedBallot = {
  id: string;
  eventId?: string;
  judgeId?: string;
  submittedAt: string;
  submittedBy?: string;
  submittedTitle?: string;
  categories: EventCategory[];
  scores: Record<string, number[]>;
  contestants: Contestant[];
  winners: Record<string, string>;
};

export type EventDraft = {
  categories: EventCategory[];
  scores: Record<string, number[]>;
  contestants: Contestant[];
  winners: Record<string, string>;
};

export type ArchivedBallot = { event: PageantEvent; ballot: SubmittedBallot };

const webStorageKey = 'pageant-peanut-gallery-drafts';
const fileName = 'pageant-scorecard-drafts.json';
let writeQueue: Promise<void> = Promise.resolve();

function nativeFile() {
  return new File(Paths.document, fileName);
}

function readWebDrafts(): Record<string, EventDraft> {
  if (typeof localStorage === 'undefined') return {};
  try { return JSON.parse(localStorage.getItem(webStorageKey) ?? '{}') as Record<string, EventDraft>; } catch { return {}; }
}

function draftKey(eventId: string, userId: string) { return `${userId}:${eventId}`; }

export async function loadEventDraft(eventId: string, userId: string): Promise<EventDraft | null> {
  const key = draftKey(eventId, userId);
  if (Platform.OS === 'web') return readWebDrafts()[key] ?? null;
  const file = nativeFile();
  if (!file.exists) return null;
  try { return (JSON.parse(await file.text()) as Record<string, EventDraft>)[key] ?? null; } catch { return null; }
}

export function saveEventDraft(eventId: string, userId: string, draft: EventDraft): Promise<void> {
  const key = draftKey(eventId, userId);
  writeQueue = writeQueue.then(async () => {
    if (Platform.OS === 'web') {
      const all = readWebDrafts();
      all[key] = draft;
      if (typeof localStorage !== 'undefined') localStorage.setItem(webStorageKey, JSON.stringify(all));
      return;
    }
    const file = nativeFile();
    let all: Record<string, EventDraft> = {};
    if (file.exists) { try { all = JSON.parse(await file.text()) as Record<string, EventDraft>; } catch { all = {}; } }
    all[key] = draft;
    const contents = JSON.stringify(all);
    if (file.exists) await file.write(contents);
    else { file.create({ intermediates: true }); await file.write(contents); }
  });
  return writeQueue;
}

function toBallot(row: Record<string, unknown>): SubmittedBallot {
  return {
    id: String(row.id),
    eventId: String(row.event_id),
    judgeId: String(row.judge_id),
    submittedAt: String(row.submitted_at),
    submittedBy: String(row.judge_username ?? 'Judge'),
    submittedTitle: typeof row.judge_title === 'string' ? row.judge_title : undefined,
    categories: row.categories as EventCategory[],
    contestants: row.contestants as Contestant[],
    scores: row.scores as Record<string, number[]>,
    winners: row.winners as Record<string, string>,
  };
}

export async function loadEventBallots(eventId: string): Promise<SubmittedBallot[]> {
  const { data, error } = await supabase.from('ballots').select('*').eq('event_id', eventId).order('submitted_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => toBallot(row as Record<string, unknown>));
}

export async function submitEventBallot(eventId: string, judgeId: string, judgeUsername: string, ballot: Omit<SubmittedBallot, 'id' | 'eventId' | 'judgeId' | 'submittedAt' | 'submittedBy' | 'submittedTitle'>): Promise<SubmittedBallot> {
  const { data: existing, error: lookupError } = await supabase.from('ballots')
    .select('id').eq('event_id', eventId).eq('judge_id', judgeId).order('submitted_at', { ascending: false }).limit(1).maybeSingle();
  if (lookupError) throw lookupError;
  const payload = {
    event_id: eventId,
    judge_id: judgeId,
    judge_username: judgeUsername,
    judge_name_key: judgeUsername.trim().toLowerCase(),
    submitted_at: new Date().toISOString(),
    categories: ballot.categories,
    contestants: ballot.contestants,
    scores: ballot.scores,
    winners: ballot.winners,
  };
  const query = existing
    ? supabase.from('ballots').update(payload).eq('id', existing.id)
    : supabase.from('ballots').upsert(payload, { onConflict: 'event_id,judge_name_key' });
  const { data, error } = await query.select('*').single();
  if (error) throw error;
  return toBallot(data as Record<string, unknown>);
}

export function subscribeToEventBallots(eventId: string, onChange: () => void) {
  const channel = supabase.channel(`event-ballots-${eventId}-${Date.now()}-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ballots', filter: `event_id=eq.${eventId}` }, onChange)
    .subscribe();
  return () => { void supabase.removeChannel(channel); };
}

export async function loadMyBallots(userId: string): Promise<ArchivedBallot[]> {
  const { data, error } = await supabase.from('ballots')
    .select('*, events(id, owner_id, name, subtitle, venue, status, color, categories, contestants)')
    .eq('judge_id', userId)
    .order('submitted_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).flatMap((value) => {
    const row = value as Record<string, unknown> & { events?: Record<string, unknown> | null };
    if (!row.events) return [];
    const eventRow = row.events;
    const event: PageantEvent = {
      id: String(eventRow.id), ownerId: String(eventRow.owner_id), name: String(eventRow.name),
      subtitle: String(eventRow.subtitle ?? ''), venue: String(eventRow.venue ?? ''),
      status: String(eventRow.status ?? ''), color: String(eventRow.color ?? '#F7F4ED'),
      categories: (eventRow.categories ?? []) as EventCategory[], contestants: (eventRow.contestants ?? []) as Contestant[],
    };
    return [{ event, ballot: toBallot(row) }];
  });
}
