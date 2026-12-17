import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SymbolView } from 'expo-symbols'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { useLanguage } from '@/libs/i18n'
import type { SheetSection } from '../hook/sheetModel'

/*  HOJA INFERIOR DE SECCIONES DEL INFORME
 *
 *  Reemplaza la fila fija de chips de sección arriba: se abre desde el botón flotante «☰ Secciones» abajo a la
 *  derecha, liberando espacio vertical permanente para leer el reporte.
 */

export const SECTION_LABELS_I18N: Record<'es' | 'en', Record<SheetSection, string>> = {
  es: {
    cover: 'Portada',
    summary: 'Resumen',
    firstAttention: '1.ª atención',
    prep: 'Preparación',
    cleaning: 'Limpieza',
    touches: 'Toques',
    novelties: 'Novedades',
  },
  en: {
    cover: 'Cover',
    summary: 'Summary',
    firstAttention: '1st attention',
    prep: 'Preparation',
    cleaning: 'Cleaning',
    touches: 'Touches',
    novelties: 'Novelties',
  },
}

export const SECTION_LABELS = SECTION_LABELS_I18N.es

type SectionsSheetModalProps = {
  visible: boolean
  totalCount: number
  sections: { section: SheetSection; count: number }[]
  activeSection: SheetSection | null
  onSelect: (section: SheetSection | null) => void
  onClose: () => void
}

export default function SectionsSheetModal({
  visible,
  totalCount,
  sections,
  activeSection,
  onSelect,
  onClose,
}: SectionsSheetModalProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const insets = useSafeAreaInsets()
  const lang = useLanguage()
  const isEn = lang === 'en'
  const labels = SECTION_LABELS_I18N[lang]

  return (
    <Modal visible={visible} animationType='slide' transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={() => undefined}
          style={[
            styles.sheet,
            {
              backgroundColor: palette.surface,
              borderColor: palette.ring,
              paddingBottom: Math.max(22, insets.bottom + 14),
            },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: palette.ring }]} />
          <View style={styles.header}>
            <Text style={[styles.title, { color: palette.text }]}>{isEn ? 'Report sections' : 'Secciones del informe'}</Text>
            <Pressable accessibilityRole='button' accessibilityLabel={isEn ? 'Close' : 'Cerrar'} onPress={onClose} style={styles.closeBtn}>
              <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={palette.muted} size={18} />
            </Pressable>
          </View>

          <View style={styles.grid}>
            <Pressable
              onPress={() => onSelect(null)}
              style={[
                styles.chip,
                activeSection === null
                  ? { backgroundColor: '#29c50c', borderColor: '#29c50c' }
                  : { backgroundColor: palette.ctl, borderColor: palette.line },
              ]}
            >
              <Text style={[styles.chipLabel, { color: activeSection === null ? '#2f2a1e' : palette.text }]}>
                {isEn ? 'All' : 'Todo'}
              </Text>
              <Text style={[styles.chipCount, { color: activeSection === null ? '#0d2a06' : palette.muted }]}>{totalCount}</Text>
            </Pressable>

            {sections.map(entry => {
              const on = activeSection === entry.section
              return (
                <Pressable
                  key={entry.section}
                  onPress={() => onSelect(entry.section)}
                  style={[
                    styles.chip,
                    on
                      ? { backgroundColor: '#29c50c', borderColor: '#29c50c' }
                      : { backgroundColor: palette.ctl, borderColor: palette.line },
                  ]}
                >
                  <Text style={[styles.chipLabel, { color: on ? '#2f2a1e' : palette.text }]} numberOfLines={1}>
                    {labels[entry.section]}
                  </Text>
                  <Text style={[styles.chipCount, { color: on ? '#0d2a06' : palette.muted }]}>{entry.count}</Text>
                </Pressable>
              )
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 16, 12, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    width: '48.5%',
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chipLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  chipCount: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
})
