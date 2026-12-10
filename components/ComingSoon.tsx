import { StyleSheet } from 'react-native';

import { Text, View, useThemeColor } from '@/components/Themed';

/*  UNA PANTALLA QUE TODAVÍA NO EXISTE
 *
 *  Lo que enseña cada pestaña mientras se construye: qué va a ir ahí y de qué pantalla de la web sale. Se quita
 *  pestaña a pestaña, según se hace cada una.
 */
export default function ComingSoon({ title, text, from }: { title: string; text: string; from: string }) {
  const muted = useThemeColor({}, 'muted');
  const tint = useThemeColor({}, 'tint');
  const surface = useThemeColor({}, 'surface');
  const line = useThemeColor({}, 'line');

  return (
    <View style={styles.page}>
      <View style={[styles.card, { backgroundColor: surface, borderColor: line }]}>
        <Text style={[styles.kicker, { color: tint }]}>EN CONSTRUCCIÓN</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={[styles.text, { color: muted }]}>{text}</Text>
        <Text style={[styles.from, { color: muted }]}>En la web: {from}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 16, justifyContent: 'center' },
  card: { borderRadius: 20, borderWidth: 1, padding: 20, gap: 8 },
  kicker: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { fontSize: 24, fontWeight: '600' },
  text: { fontSize: 15, lineHeight: 22 },
  from: { fontSize: 13, marginTop: 4 },
});
