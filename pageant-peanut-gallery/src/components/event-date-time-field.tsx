import { StyleSheet, Text, TextInput, View } from 'react-native';

export type EventDateTimeFieldProps = {
  date: string;
  time: string;
  onDateChange: (value: string) => void;
  onTimeChange: (value: string) => void;
};

export default function EventDateTimeField({ date, time, onDateChange, onTimeChange }: EventDateTimeFieldProps) {
  return <View style={s.row}>
    <View style={s.item}><Text style={s.label}>Date</Text><TextInput accessibilityLabel="Event date" placeholder="YYYY-MM-DD" value={date} onChangeText={onDateChange} style={s.field} /></View>
    <View style={s.item}><Text style={s.label}>Time</Text><TextInput accessibilityLabel="Event time" placeholder="HH:MM" value={time} onChangeText={onTimeChange} style={s.field} /></View>
  </View>;
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  item: { flex: 1, minWidth: 110, gap: 4 },
  label: { color: '#776E5B', fontSize: 12 },
  field: { minHeight: 44, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D8CCAC', borderRadius: 6, paddingHorizontal: 10, fontSize: 12, color: '#151515' },
});
