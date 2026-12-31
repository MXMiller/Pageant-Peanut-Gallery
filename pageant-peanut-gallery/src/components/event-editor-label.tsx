import { StyleSheet, Text } from 'react-native';

export default function EventEditorLabel({ children }: { children: string }) {
  return <Text style={s.label}>{children.toUpperCase()}</Text>;
}

const s = StyleSheet.create({
  label: { fontSize: 9, fontWeight: '900', letterSpacing: 1, color: '#776E5B' },
});
