import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native'
import type { Novelty } from '@/ajax/novelty.ajax'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { loadEstablishments } from '@/store/slices/establishments.slice'
import { signedOut } from '@/store/slices/session.slice'
import WallAlertCard from './assets/WallAlertCard'
import WallFilters from './assets/WallFilters'
import { WallEmpty, WallEnd, WallError, WallLoading, WallMoreFailed, WallMoreLoading, WallNoEstablishments } from './assets/WallStates'
import { groupByDay, oldestDayLabel } from './hook/timeline'
import { POLL_MS, useWallFeed } from './hook/useWallFeed'

/*  EL MURO DE ALERTAS EN VIVO (primera sección de la pantalla En vivo)
 *
 *  Replica AlertWall.tsx de insights365 adaptado a React Native:
 *  - Cabecera compacta con «Muro de alertas», píldora «En vivo · cada 30 s» con punto pulsante y ámbito del usuario.
 *  - Fila horizontal de chips para filtrar por uno o varios establecimientos del store (o «Todos»).
 *  - Línea de tiempo vertical agrupada por día («Hoy», «Ayer», fecha), con refresco automático cada 30 s,
 *    pull-to-refresh y carga infinita al llegar al final.
 */

type ListRow =
  | { kind: 'day'; key: string; label: string; count: number }
  | { kind: 'alert'; key: string; novelty: Novelty; fromYesterday: boolean }

export default function AlertWall() {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const dispatch = useAppDispatch()
  const establishments = useAppSelector(state => state.establishments)
  const [selected, setSelected] = useState<string[]>([])
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), POLL_MS)
    return () => clearInterval(timer)
  }, [])

  // Pulso suave en el punto verde «En vivo»
  const pulse = useRef(new Animated.Value(1)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.35, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [pulse])

  const onUnauthorized = useCallback(() => {
    dispatch(signedOut())
  }, [dispatch])

  const available = establishments.userId !== null
  const all = establishments.items
  const chosen = useMemo(() => selected.filter(id => all.some(item => item._id === id)), [selected, all])
  const scopeIds = useMemo(
    () => (available ? (chosen.length > 0 ? chosen : all.map(item => item._id)) : null),
    [available, chosen, all],
  )

  const nameById = useMemo(() => new Map(all.map(item => [item._id, item.name])), [all])
  const franchises = useMemo(
    () => [...new Set(all.map(item => item.franchiseName).filter((name): name is string => Boolean(name)))],
    [all],
  )
  const placeOf = useCallback(
    (novelty: Novelty) => (novelty.establishment ? nameById.get(novelty.establishment) : null) ?? novelty.place ?? 'Local sin nombre',
    [nameById],
  )

  const feed = useWallFeed(scopeIds, onUnauthorized)

  const rows = useMemo<ListRow[]>(() => {
    const days = groupByDay(feed.items, now)
    const list: ListRow[] = []
    for (const day of days) {
      list.push({ kind: 'day', key: `day-${day.key}`, label: day.label, count: day.items.length })
      for (const novelty of day.items) {
        list.push({ kind: 'alert', key: novelty._id, novelty, fromYesterday: day.when === 'yesterday' })
      }
    }
    return list
  }, [feed.items, now])

  const oldestDay = useMemo(() => oldestDayLabel(feed.items), [feed.items])

  const toggleEstablishment = useCallback((id: string) => {
    setSelected(current => (current.includes(id) ? current.filter(entry => entry !== id) : [...current, id]))
  }, [])

  const scopeText = useMemo(() => {
    if (!available || all.length === 0) return ''
    const countText = all.length === 1 ? '1 establecimiento' : `${all.length} establecimientos`
    if (establishments.scope === 'staff') return `Cuenta del equipo de Jarvis365 · ${countText}`
    if (franchises.length > 0) return `${franchises.join(', ')} · ${countText}`
    return countText
  }, [available, all.length, establishments.scope, franchises])

  const header = (
    <View style={styles.headerWrap}>
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: palette.text }]}>Muro de alertas</Text>
        <View style={[styles.livePill, { backgroundColor: palette.liveBg }]}>
          <Animated.View style={[styles.liveDot, { opacity: pulse }]} />
          <Text style={[styles.liveText, { color: palette.liveText }]}>En vivo · cada 30 s</Text>
        </View>
      </View>
      {scopeText ? (
        <Text style={[styles.scopeText, { color: palette.muted }]} numberOfLines={2}>
          {scopeText}
        </Text>
      ) : null}

      {available && all.length > 0 ? (
        <View style={styles.filtersWrap}>
          <WallFilters
            establishments={all}
            selected={chosen}
            onToggle={toggleEstablishment}
            onClear={() => setSelected([])}
          />
        </View>
      ) : null}
    </View>
  )

  // Estados sin lista (cargando locales, sin locales, error o vacío)
  if (!available) {
    return (
      <View style={[styles.container, { backgroundColor: palette.page }]}>
        {header}
        {establishments.status === 'failed' ? (
          <WallError
            title='No se pudieron traer tus establecimientos.'
            onRetry={() => void dispatch(loadEstablishments({ force: true }))}
          />
        ) : (
          <WallLoading />
        )}
      </View>
    )
  }

  if (all.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: palette.page }]}>
        {header}
        <WallNoEstablishments />
      </View>
    )
  }

  if (feed.failed) {
    return (
      <View style={[styles.container, { backgroundColor: palette.page }]}>
        {header}
        <WallError onRetry={feed.retry} />
      </View>
    )
  }

  if (feed.loading) {
    return (
      <View style={[styles.container, { backgroundColor: palette.page }]}>
        {header}
        <WallLoading />
      </View>
    )
  }

  if (feed.items.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: palette.page }]}>
        {header}
        <WallEmpty several={(scopeIds?.length ?? 0) > 1} />
      </View>
    )
  }

  return (
    <FlatList
      data={rows}
      keyExtractor={row => row.key}
      style={[styles.container, { backgroundColor: palette.page }]}
      contentContainerStyle={styles.listContent}
      ListHeaderComponent={header}
      refreshControl={
        <RefreshControl
          refreshing={feed.refreshing}
          onRefresh={feed.refresh}
          tintColor={palette.tint}
          colors={['#29c50c']}
        />
      }
      renderItem={({ item }) => {
        if (item.kind === 'day') {
          return (
            <View style={styles.dayRow}>
              <View style={styles.dayRail}>
                <View style={[styles.dayRailLine, { backgroundColor: palette.line }]} />
              </View>
              <View style={styles.dayHeader}>
                <Text style={[styles.dayLabel, { color: palette.text }]}>{item.label}</Text>
                <Text style={[styles.dayCount, { color: palette.muted }]}>
                  {item.count === 1 ? '1 alerta' : `${item.count} alertas`}
                </Text>
              </View>
            </View>
          )
        }
        return <WallAlertCard novelty={item.novelty} place={placeOf(item.novelty)} fromYesterday={item.fromYesterday} />
      }}
      onEndReached={() => {
        if (feed.hasMore && !feed.loadingMore && !feed.moreFailed) feed.loadMore()
      }}
      onEndReachedThreshold={0.45}
      ListFooterComponent={
        feed.loadingMore ? (
          <WallMoreLoading day={oldestDay} />
        ) : feed.moreFailed ? (
          <WallMoreFailed onRetry={feed.loadMore} />
        ) : !feed.hasMore ? (
          <WallEnd day={oldestDay} />
        ) : undefined
      }
    />
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 24,
  },
  headerWrap: {
    paddingTop: 12,
    paddingBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 16,
  },
  title: {
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#29c50c',
  },
  liveText: {
    fontSize: 12,
    fontWeight: '700',
  },
  scopeText: {
    fontSize: 13,
    paddingHorizontal: 16,
    marginTop: 4,
  },
  filtersWrap: {
    marginTop: 10,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 12,
  },
  dayRail: {
    width: 30,
    alignItems: 'center',
  },
  dayRailLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
  },
  dayHeader: {
    flex: 1,
    marginLeft: 6,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    paddingBottom: 12,
  },
  dayLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  dayCount: {
    fontSize: 12.5,
    fontWeight: '500',
  },
})
