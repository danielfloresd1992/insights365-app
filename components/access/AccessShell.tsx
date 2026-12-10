import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ACCESS } from './accessTheme'
import { BrandMark } from './accessUi'

/*  EL MARCO DE LAS PANTALLAS DE ACCESO (AccessShell.tsx del portal, en su versión de móvil). Solo pinta.
 *
 *  La tinta de Amazonas a pantalla completa: arriba la marca y, si la hay, la vuelta (`top`); en medio el formulario,
 *  que sube con el teclado y se puede desplazar; abajo el ©. Es lo que la web enseña por debajo de 1024 px.
 */
export default function AccessShell({ children, top }: { children: ReactNode; top?: ReactNode }) {
  return (
    <SafeAreaView style={styles.page} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps='handled'>
          <View style={styles.header}>
            <View style={styles.brand}>
              <BrandMark />
              <Text style={styles.brandText}>insights365</Text>
            </View>
            {top}
          </View>
          <View style={styles.body}>
            <View style={styles.column}>{children}</View>
          </View>
          <Text style={styles.copyright}>© 2026 Amazonas365</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ACCESS.ink },
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingVertical: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandText: { color: ACCESS.ivory, fontSize: 17, fontWeight: '600' },
  body: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 32 },
  column: { width: '100%', maxWidth: 400 },
  copyright: { color: ACCESS.faint, fontSize: 12, textAlign: 'center' },
})
