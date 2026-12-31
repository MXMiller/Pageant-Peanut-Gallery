import EventEditorLabel from '@/components/event-editor-label';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { addEventJudge, loadEventJudges, removeEventJudge } from '@/utils/user-events';
import { authErrorMessage } from '@/utils/auth-redirect';

export default function EventJudges({ eventId }: { eventId: string }) {
  const [judges, setJudges] = useState<{ id: string; username: string }[]>([]);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = async () => setJudges(await loadEventJudges(eventId));
  useEffect(() => { void refresh().catch(() => setMessage('Could not load official judges.')); }, [eventId]);
  const change = async (id?: string) => {
    setBusy(true); setMessage('');
    try {
      if (id) await removeEventJudge(eventId, id);
      else { await addEventJudge(eventId, name); setName(''); }
      await refresh();
    } catch (value) { setMessage(authErrorMessage(value, 'Could not update official judges.')); }
    finally { setBusy(false); }
  };
  return <View style={{ gap: 8, marginTop: 20 }}>
    <EventEditorLabel>Official judges</EventEditorLabel>
    <Text style={{ fontSize: 12, color: '#776E5B' }}>Add an account by username to mark them as an official judge for this event.</Text>
    <TextInput value={name} onChangeText={setName} placeholder="Username" autoCapitalize="none" style={{ height: 44, borderWidth: 1, borderColor: '#D8CCAC', paddingHorizontal: 10, borderRadius: 5, color: '#151515' }} />
    <Pressable accessibilityRole="button" disabled={!name.trim() || busy} onPress={() => void change()}><Text style={{ color: '#8B6A1E', fontWeight: '900', fontSize: 9, letterSpacing: 1 }}>ADD OFFICIAL JUDGE</Text></Pressable>
    {busy && <ActivityIndicator color="#C6A24A" />}
    {judges.map(judge => <View key={judge.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text style={{ color: '#151515' }}>{judge.username}</Text>
      <Pressable disabled={busy} onPress={() => void change(judge.id)}><Text style={{ color: '#9C3535', padding: 8 }}>Remove</Text></Pressable>
    </View>)}
    {!!message && <Text accessibilityRole="alert" style={{ color: '#9C3535' }}>{message}</Text>}
  </View>;
}
