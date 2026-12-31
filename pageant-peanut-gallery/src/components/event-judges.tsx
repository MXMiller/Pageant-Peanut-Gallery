import UsernameAddRows from '@/components/username-add-rows';
import EventEditorLabel from '@/components/event-editor-label';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { addEventJudge, loadEventJudges, removeEventJudge } from '@/utils/user-events';
import { authErrorMessage } from '@/utils/auth-redirect';

export default function EventJudges({ eventId }: { eventId: string }) {
  const [judges, setJudges] = useState<{ id: string; username: string }[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = async () => setJudges(await loadEventJudges(eventId));
  useEffect(() => { void refresh().catch(() => setMessage('Could not load official judges.')); }, [eventId]);
  const change = async (id: string) => {
    setBusy(true); setMessage('');
    try {
      await removeEventJudge(eventId, id);
      await refresh();
    } catch (value) { setMessage(authErrorMessage(value, 'Could not update official judges.')); }
    finally { setBusy(false); }
  };
  return <View style={{ gap: 8, marginTop: 20 }}>
    <EventEditorLabel>Official judges</EventEditorLabel>
    <Text style={{ fontSize: 12, color: '#776E5B' }}>Add an account by username to mark them as an official judge for this event.</Text>
    {busy && <ActivityIndicator color="#C6A24A" />}
    {judges.map(judge => <View key={judge.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text style={{ color: '#151515' }}>{judge.username}</Text>
      <Pressable disabled={busy} onPress={() => void change(judge.id)}><Text style={{ color: '#9C3535', padding: 8 }}>Remove</Text></Pressable>
    </View>)}
    {!!message && <Text accessibilityRole="alert" style={{ color: '#9C3535' }}>{message}</Text>}
    <UsernameAddRows label="ADD OFFICIAL JUDGE" onAdd={async name => { await addEventJudge(eventId, name); await refresh(); }} />
  </View>;
}
