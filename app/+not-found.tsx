import { Link, Stack } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Text, View, useThemeColor } from '@/components/Themed';

// Una dirección que no existe (un enlace viejo, o uno de un aviso que ya no lleva a nada)
export default function NotFoundScreen() {
  const tint = useThemeColor({}, 'tint');

  return (
    <>
      <Stack.Screen options={{ title: 'No encontrada' }} />
      <View style={styles.container}>
        <Text style={styles.title}>Esta pantalla no existe.</Text>
        <Link href='/' style={styles.link}>
          <Text style={[styles.linkText, { color: tint }]}>Volver a En vivo</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  title: { fontSize: 20, fontWeight: '600' },
  link: { marginTop: 15, paddingVertical: 15 },
  linkText: { fontSize: 15, fontWeight: '600' },
});
