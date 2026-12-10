import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { FullEstablishment } from '@/ajax/establishments.ajax'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'

/*  LOS ESTABLECIMIENTOS DEL MURO
 *
 *  Una sola fila horizontal que se desliza de lado: «Todos» y uno por establecimiento del store. Se pueden marcar
 *  varios, y sin ninguno marcado se ven todos. Los inactivos lo dicen.
 */

type WallFiltersProps = {
  establishments: FullEstablishment[]
  selected: string[]
  onToggle: (id: string) => void
  onClear: () => void
}

export default function WallFilters({ establishments, selected, onToggle, onClear }: WallFiltersProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const allActive = selected.length === 0

  return (
    <ScrollView
      horizontal
      nestedScrollEnabled
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      <Pressable
        accessibilityRole='button'
        accessibilityState={{ selected: allActive }}
        onPress={onClear}
        style={[
          styles.chip,
          allActive
            ? { backgroundColor: '#29c50c', borderColor: '#29c50c' }
            : { backgroundColor: palette.surface, borderColor: palette.ring },
        ]}
      >
        <Text style={[styles.chipText, { color: allActive ? '#2f2a1e' : palette.text }]}>Todos</Text>
      </Pressable>

      {establishments.map(establishment => {
        const active = selected.includes(establishment._id)
        return (
          <Pressable
            key={establishment._id}
            accessibilityRole='button'
            accessibilityState={{ selected: active }}
            onPress={() => onToggle(establishment._id)}
            style={[
              styles.chip,
              active
                ? { backgroundColor: '#29c50c', borderColor: '#29c50c' }
                : { backgroundColor: palette.surface, borderColor: palette.ring },
            ]}
          >
            <Text style={[styles.chipText, { color: active ? '#2f2a1e' : palette.text }]} numberOfLines={1}>
              {establishment.name}
              {!establishment.isActive ? ' · inactivo' : ''}
            </Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  chip: {
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
})
