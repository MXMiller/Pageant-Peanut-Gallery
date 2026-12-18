import { Link, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export default function PageNavigation({ underBanner = false }: { underBanner?: boolean }) {
  const pathname = usePathname();
  const isProfile = pathname === '/profile';

  return (
    <View style={StyleSheet.flatten([styles.row, underBanner && styles.underBanner])}>
      <Link href="/" asChild>
        <Pressable style={StyleSheet.flatten([styles.button, !isProfile && styles.activeButton])}>
          <Text style={StyleSheet.flatten([styles.label, !isProfile && styles.activeLabel])}>EVENTS</Text>
        </Pressable>
      </Link>
      <Link href="/profile" asChild>
        <Pressable style={StyleSheet.flatten([styles.button, isProfile && styles.activeButton])}>
          <Text style={StyleSheet.flatten([styles.label, isProfile && styles.activeLabel])}>PROFILE</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginBottom: 17 },
  underBanner: { marginTop: -10 },
  button: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D8CCAC', borderRadius: 5 },
  activeButton: { backgroundColor: '#C6A24A', borderColor: '#C6A24A' },
  label: { fontSize: 9, fontWeight: '900', letterSpacing: 1, color: '#151515' },
  activeLabel: { color: '#151515' },
});
