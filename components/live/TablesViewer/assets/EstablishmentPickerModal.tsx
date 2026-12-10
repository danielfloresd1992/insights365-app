import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SymbolView } from 'expo-symbols'
import type { FullEstablishment } from '@/ajax/establishments.ajax'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'

/*  SELECTOR DE ESTABLECIMIENTO DEL VISOR DE MESAS
 *
 *  Separa los establecimientos en dos grupos («Con croquis» y «Sin croquis»), exactamente igual que el menú de
 *  TablesViewer.tsx en insights365.
 */

type EstablishmentPickerModalProps = {
  visible: boolean
  withPlan: FullEstablishment[]
  withoutPlan: FullEstablishment[]
  selectedId: string | null
  onSelect: (id: string) => void
  onClose: () => void
}

export default function EstablishmentPickerModal({
  visible,
  withPlan,
  withoutPlan,
  selectedId,
  onSelect,
  onClose,
}: EstablishmentPickerModalProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const insets = useSafeAreaInsets()

  const renderOption = (item: FullEstablishment, hasPlan: boolean) => {
    const active = selectedId === item._id
    return (
      <Pressable
        key={item._id}
        accessibilityRole='button'
        accessibilityState={{ selected: active }}
        onPress={() => onSelect(item._id)}
        style={[
          styles.option,
          active && { backgroundColor: palette.soft, borderColor: '#29c50c', borderWidth: 1.5 },
        ]}
      >
        <View style={styles.optionLeft}>
          <Text style={[styles.optionName, { color: hasPlan ? palette.text : palette.muted }]} numberOfLines={1}>
            {item.name}
          </Text>
          {item.franchiseName ? (
            <Text style={[styles.optionFranchise, { color: palette.muted }]} numberOfLines={1}>
              {item.franchiseName}
            </Text>
          ) : null}
        </View>
        <Text style={[styles.optionTag, { color: hasPlan ? palette.liveText : palette.muted }]}>
          {hasPlan ? 'Con croquis' : item.isActive ? 'Sin croquis' : 'Inactivo'}
        </Text>
      </Pressable>
    )
  }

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
              paddingBottom: Math.max(20, insets.bottom + 12),
            },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: palette.ring }]} />
          <View style={styles.header}>
            <Text style={[styles.title, { color: palette.text }]}>Elegir local</Text>
            <Pressable accessibilityRole='button' accessibilityLabel='Cerrar' onPress={onClose} style={styles.closeBtn}>
              <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={palette.muted} size={18} />
            </Pressable>
          </View>

          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {withPlan.length > 0 ? (
              <>
                <Text style={[styles.groupLabel, { color: palette.muted }]}>CON CROQUIS</Text>
                {withPlan.map(item => renderOption(item, true))}
              </>
            ) : null}
            {withoutPlan.length > 0 ? (
              <>
                <Text style={[styles.groupLabel, { color: palette.muted, marginTop: withPlan.length > 0 ? 12 : 0 }]}>
                  SIN CROQUIS
                </Text>
                {withoutPlan.map(item => renderOption(item, false))}
              </>
            ) : null}
          </ScrollView>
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
    maxHeight: '75%',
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
    marginBottom: 8,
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
  list: {
    maxHeight: 420,
  },
  listContent: {
    gap: 4,
    paddingBottom: 8,
  },
  groupLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  option: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  optionLeft: {
    flex: 1,
    gap: 1,
  },
  optionName: {
    fontSize: 15,
    fontWeight: '600',
  },
  optionFranchise: {
    fontSize: 12,
  },
  optionTag: {
    fontSize: 12,
    fontWeight: '600',
  },
})
