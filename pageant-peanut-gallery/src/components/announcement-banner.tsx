import { StyleSheet, Text, View } from 'react-native';

export default function AnnouncementBanner() {
  return (
    <View style={s.announcement}>
      <View style={s.inner}>
        <Text style={s.kicker}>SOMEONE WHO DOESN'T CARE ABOUT PAGEANTS PRESENTS</Text>
        <View style={s.rule} />
        <Text adjustsFontSizeToFit numberOfLines={1} minimumFontScale={0.72} style={s.title}>Pageant Peanut Gallery</Text>
        <Text style={s.subtitle}>a very offical and proffesonal pagent scoring thing</Text>
        <View style={s.bottomRule} />
        <Text style={s.footer}>Get your peanuts ready...</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  announcement: { backgroundColor: '#151515', borderWidth: 1, borderColor: '#C6A24A', borderRadius: 7, padding: 6, marginTop: 5, marginBottom: 23 },
  inner: { minHeight: 228, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1B1A17', borderWidth: 1, borderColor: '#C6A24A', paddingHorizontal: 16, paddingVertical: 20 },
  kicker: { fontSize: 8, fontWeight: '900', letterSpacing: 2, color: '#C6A24A', textAlign: 'center' },
  rule: { width: 54, height: 1, backgroundColor: '#C6A24A', marginVertical: 12 },
  title: { fontFamily: 'Georgia', fontSize: 37, lineHeight: 42, fontWeight: '700', color: '#FFFFFF', marginTop: 0, textAlign: 'center', width: '100%' },
  label: { fontSize: 9, fontWeight: '900', letterSpacing: 1.6, color: '#C6A24A', marginTop: 11, textAlign: 'center' },
  subtitle: { fontSize: 12, lineHeight: 18, color: '#EEEAE0', marginTop: 10, marginBottom: 0, textAlign: 'center', maxWidth: 380 },
  bottomRule: { width: 54, height: 1, backgroundColor: '#C6A24A', marginTop: 16, marginBottom: 9 },
  footer: { fontSize: 7, fontWeight: '900', letterSpacing: 1.2, color: '#D9CCA7', textAlign: 'center' },
});
