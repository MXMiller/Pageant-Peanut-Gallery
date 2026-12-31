import { eventFieldTypography } from '@/constants/event-field-typography';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { authErrorMessage } from '@/utils/auth-redirect';

export default function UsernameAddRows({ label, onAdd }: { label: string; onAdd: (name: string) => Promise<void> }) {
  const nextId = useRef(0);
  const [rows, setRows] = useState<{ id: number; name: string; busy: boolean; error: string }[]>([]);
  const save = async (id: number, name: string) => {
    if (!name.trim()) return;
    setRows(old => old.map(row => row.id === id ? { ...row, busy: true, error: '' } : row));
    try {
      await onAdd(name.trim());
      setRows(old => old.filter(row => row.id !== id));
    } catch (value) {
      setRows(old => old.map(row => row.id === id ? { ...row, busy: false, error: authErrorMessage(value, 'Could not add this username.') } : row));
    }
  };
  return <View style={{ gap: 8 }}>
    {rows.map(row => <View key={row.id} style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TextInput autoFocus value={row.name} editable={!row.busy} onChangeText={name => setRows(old => old.map(entry => entry.id === row.id ? { ...entry, name } : entry))}
          placeholder="Username" autoCapitalize="none" autoCorrect={false}
          onSubmitEditing={() => void save(row.id, row.name)}
          style={{ flex: 1, height: 44, borderWidth: 1, borderColor: '#D8CCAC', paddingHorizontal: 10, borderRadius: 5, ...eventFieldTypography, color: '#151515' }} />
        <Pressable accessibilityRole="button" disabled={row.busy || !row.name.trim()} onPress={() => void save(row.id, row.name)} style={{ padding: 8 }}>
          {row.busy ? <ActivityIndicator color="#8B6A1E" /> : <Text style={{ color: '#8B6A1E', fontWeight: '900' }}>Save</Text>}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Remove username field" disabled={row.busy} onPress={() => setRows(old => old.filter(entry => entry.id !== row.id))} style={{ padding: 8 }}>
          <Text style={{ color: '#9C3535' }}>Cancel</Text>
        </Pressable>
      </View>
      {!!row.error && <Text accessibilityRole="alert" style={{ color: '#9C3535' }}>{row.error}</Text>}
    </View>)}
    <Pressable accessibilityRole="button" onPress={() => {
      const id = nextId.current++;
      setRows(old => [...old, { id, name: '', busy: false, error: '' }]);
    }}><Text style={{ color: '#8B6A1E', fontWeight: '900', fontSize: 9, letterSpacing: 1 }}>{label}</Text></Pressable>
  </View>;
}
