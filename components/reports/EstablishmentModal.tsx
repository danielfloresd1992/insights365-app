import { useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SymbolView } from 'expo-symbols'
import type { FullEstablishment } from '@/ajax/establishments.ajax'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { useLanguage } from '@/libs/i18n'

/*  SELECTOR DE LOCAL CON BUSCADOR Y AGRUPADO POR FRANQUICIA
 *
 *  Compartido por «Por turno» y «Semanal» en Reportes (el equivalente móvil de EstablishmentPicker.tsx de insights365).
 */

type EstablishmentModalProps = {
  visible: boolean
  establishments: FullEstablishment[]
  selectedId: string | null
  onSelect: (id: string) => void
  onClose: () => void
}

export default function EstablishmentModal({
  visible,
  establishments,
  selectedId,
  onSelect,
  onClose,
}: EstablishmentModalProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const insets = useSafeAreaInsets()
  const lang = useLanguage()
  const isEn = lang === 'en'
  const [query, setQuery] = useState('')

  const groups = useMemo(() => {
    const clean = query.trim().toLowerCase()
    const filtered = clean
      ? establishments.filter(
          item =>
            item.name.toLowerCase().includes(clean) ||
            (item.franchiseName ?? '').toLowerCase().includes(clean),
        )
      : establishments

    const map = new Map<string, FullEstablishment[]>()
    for (const item of filtered) {
      const group = item.franchiseName?.trim() || (isEn ? 'No franchise' : 'Sin franquicia')
      const list = map.get(group) ?? []
      list.push(item)
      map.set(group, list)
    }
    return [...map.entries()].sort((first, second) => first[0].localeCompare(second[0], lang))
  }, [establishments, query, isEn, lang])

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
            <Text style={[styles.title, { color: palette.text }]}>{isEn ? 'Select location' : 'Elegir local'}</Text>
            <Pressable accessibilityRole='button' accessibilityLabel={isEn ? 'Close' : 'Cerrar'} onPress={onClose} style={styles.closeBtn}>
              <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={palette.muted} size={18} />
            </Pressable>
          </View>

          {establishments.length > 5 ? (
            <View style={[styles.searchBox, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
              <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} tintColor={palette.muted} size={16} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={isEn ? 'Search location or franchise' : 'Buscar local o franquicia'}
                placeholderTextColor={palette.muted}
                style={[styles.searchInput, { color: palette.text }]}
              />
            </View>
          ) : null}

          <ScrollView style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps='handled'>
            {groups.length === 0 ? (
              <Text style={[styles.noMatch, { color: palette.muted }]}>
                {isEn ? `No locations matching "${query}".` : `Ningún local con «${query}».`}
              </Text>
            ) : (
              groups.map(([franchise, items]) => (
                <View key={franchise} style={styles.group}>
                  <Text style={[styles.groupLabel, { color: palette.muted }]}>{franchise.toUpperCase()}</Text>
                  {items.map(item => {
                    const active = item._id === selectedId
                    return (
                      <Pressable
                        key={item._id}
                        accessibilityRole='button'
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          onSelect(item._id)
                          setQuery('')
                        }}
                        style={[
                          styles.option,
                          active && { backgroundColor: palette.soft, borderColor: '#29c50c', borderWidth: 1.5 },
                        ]}
                      >
                        <Text style={[styles.optionName, { color: palette.text }]} numberOfLines={1}>
                          {item.name}
                        </Text>
                        {!item.isActive ? (
                          <Text style={[styles.inactiveTag, { color: palette.muted }]}>{isEn ? 'Inactive' : 'Inactivo'}</Text>
                        ) : active ? (
                          <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} tintColor={palette.tint} size={16} />
                        ) : null}
                      </Pressable>
                    )
                  })}
                </View>
              ))
            )}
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
    maxHeight: '78%',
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
    marginBottom: 10,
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
  searchBox: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
  },
  list: {
    maxHeight: 420,
  },
  listContent: {
    gap: 10,
    paddingBottom: 12,
  },
  group: {
    gap: 4,
  },
  groupLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  option: {
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  optionName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  inactiveTag: {
    fontSize: 12,
    fontWeight: '600',
  },
  noMatch: {
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 14,
  },
})
