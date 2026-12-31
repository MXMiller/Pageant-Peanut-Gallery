import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

export default function PasswordField(props: Omit<TextInputProps, 'secureTextEntry' | 'style'>) {
  const [visible, setVisible] = useState(false);
  const label = props.accessibilityLabel ?? props.placeholder ?? 'Password';

  return <View style={s.field}>
    <TextInput {...props} secureTextEntry={!visible} autoCapitalize="none" style={s.input} />
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${visible ? 'Hide' : 'Show'} ${label}`}
      onPress={() => setVisible(value => !value)}
      style={({ pressed }) => [s.toggle, pressed && s.pressed]}>
      <Text style={s.toggleText}>{visible ? 'HIDE' : 'SHOW'}</Text>
    </Pressable>
  </View>;
}

const s = StyleSheet.create({
  field: { minHeight: 48, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D8CCAC', borderRadius: 6 },
  input: { flex: 1, minWidth: 0, minHeight: 46, paddingHorizontal: 12, color: '#151515', fontSize: 15 },
  toggle: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center' },
  toggleText: { color: '#806017', fontSize: 11, fontWeight: '900', letterSpacing: .7 },
  pressed: { opacity: .6 },
});
