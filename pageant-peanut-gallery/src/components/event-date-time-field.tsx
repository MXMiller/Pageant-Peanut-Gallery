import { eventFieldTypography } from '@/constants/event-field-typography';
import EventEditorLabel from './event-editor-label';
import { StyleSheet, TextInput, View } from 'react-native';

export type EventDateTimeFieldProps = {
  date: string;
  time: string;
  onDateChange: (value: string) => void;
  onTimeChange: (value: string) => void;
};

export default function EventDateTimeField({ date, time, onDateChange, onTimeChange }: EventDateTimeFieldProps) {
  return <View style={s.row}>
    <View style={s.item}><EventEditorLabel>Date</EventEditorLabel><TextInput accessibilityLabel="Event date" placeholder="YYYY-MM-DD" value={date} onChangeText={onDateChange} style={s.field} /></View>
    <View style={s.item}><EventEditorLabel>Time</EventEditorLabel><TextInput accessibilityLabel="Event time" placeholder="HH:MM" value={time} onChangeText={onTimeChange} style={s.field} /></View>
  </View>;
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 17 },
  item: { flex: 1, minWidth: 110, gap: 4 },
  field: { minHeight: 44, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D8CCAC', borderRadius: 6, paddingHorizontal: 10, ...eventFieldTypography, color: '#151515' },
});
