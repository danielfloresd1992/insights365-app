import { useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { Bell, CheckCheck } from 'lucide-react-native'
import { ALERT_TYPE, REPORT_TYPE, type InboxNotification } from '@/ajax/inbox.ajax'
import { PressScale } from '@/components/motion/AnimatedPrimitives'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { hapticLight, hapticSelection, hapticSuccess } from '@/libs/haptics'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { reportFocused } from '@/store/slices/reportFocus.slice'
import { signedOut } from '@/store/slices/session.slice'
import AlertDetailModal from './assets/AlertDetailModal'
import InboxItemCard from './assets/InboxItemCard'
import { useInbox } from './hook/useInbox'
import { openNotification, type NotificationActionContext, type NotificationPresentation } from './strategies'

/*  LA PANTALLA DE AVISOS (pestaña Avisos)
 *
 *  Muestra los reportes nuevos y las alertas de demora/incidencia de los locales asignados al usuario.
 *  Usa el patrón estrategia (`components/inbox/strategies/`) para decidir cómo se pinta cada aviso y qué ocurre al
 *  pulsarlo:
 *  - Reporte nuevo → abre el informe exacto en «Reportes → Por turno» (via reportFocus).
 *  - Alerta (demora / incidencia) → abre AlertDetailModal con la foto y la descripción formateada.
 */

type FilterMode = 'all' | 'unread' | 'reports' | 'alerts'

type ListEntry =
  | { kind: 'section'; key: string; title: string }
  | { kind: 'item'; key: string; item: InboxNotification }

function agoOf(createdAt: string, now: number): string {
  const time = Date.parse(createdAt)
  if (Number.isNaN(time)) return ''
  const minutes = Math.floor((now - time) / 60_000)
  if (minutes < 1) return 'ahora'
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  return new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' }).format(time)
}

export default function InboxScreen() {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const dispatch = useAppDispatch()
  const userId = useAppSelector(state => state.session.user?.id ?? '')

  const [filter, setFilter] = useState<FilterMode>('all')
  const [detail, setDetail] = useState<{ item: InboxNotification; presentation: NotificationPresentation } | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const onUnauthorized = useCallback(() => {
    dispatch(signedOut())
  }, [dispatch])

  const inbox = useInbox(userId, onUnauthorized)

  const actionContext = useMemo<NotificationActionContext>(
    () => ({
      openReport: target => {
        dispatch(reportFocused(target))
        router.navigate('/(tabs)/reportes')
      },
      openAlertDetail: (item, presentation) => {
        setDetail({ item, presentation })
      },
    }),
    [dispatch],
  )

  const handlePressItem = useCallback(
    (item: InboxNotification) => {
      hapticLight()
      inbox.markRead(item._id)
      openNotification(item, actionContext)
    },
    [inbox, actionContext],
  )

  const filteredItems = useMemo(() => {
    if (filter === 'unread') return inbox.items.filter(item => !item.read)
    if (filter === 'reports') return inbox.items.filter(item => item.type === REPORT_TYPE)
    if (filter === 'alerts') return inbox.items.filter(item => item.type === ALERT_TYPE)
    return inbox.items
  }, [inbox.items, filter])

  const rows = useMemo<ListEntry[]>(() => {
    const fresh = filteredItems.filter(item => !item.read)
    const older = filteredItems.filter(item => item.read)
    const list: ListEntry[] = []
    if (fresh.length > 0) {
      list.push({ kind: 'section', key: 'sec-new', title: 'NUEVAS' })
      for (const item of fresh) list.push({ kind: 'item', key: item._id, item })
    }
    if (older.length > 0) {
      list.push({ kind: 'section', key: 'sec-old', title: 'ANTES' })
      for (const item of older) list.push({ kind: 'item', key: item._id, item })
    }
    return list
  }, [filteredItems])

  const chips: { id: FilterMode; label: string }[] = [
    { id: 'all', label: 'Todas' },
    { id: 'unread', label: inbox.unreadCount > 0 ? `Sin leer (${inbox.unreadCount})` : 'Sin leer' },
    { id: 'reports', label: 'Reportes' },
    { id: 'alerts', label: 'Alertas' },
  ]

  const header = (
    <View style={styles.headerWrap}>
      <View style={styles.topBar}>
        <Text style={[styles.subtitle, { color: palette.muted }]}>
          Demoras, incidencias y reportes nuevos de tus locales.
        </Text>
        {inbox.unreadCount > 0 ? (
          <PressScale
            accessibilityRole='button'
            onPress={() => {
              hapticSuccess()
              inbox.markAllRead()
            }}
            style={[styles.markAllBtn, { backgroundColor: palette.surface, borderColor: palette.ring }]}
          >
            <CheckCheck size={14} color={palette.tint} strokeWidth={2.3} />
            <Text style={[styles.markAllText, { color: palette.text }]}>Marcar leídas</Text>
          </PressScale>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {chips.map(chip => {
          const active = filter === chip.id
          return (
            <PressScale
              key={chip.id}
              accessibilityRole='button'
              accessibilityState={{ selected: active }}
              onPress={() => {
                if (chip.id !== filter) hapticSelection()
                setFilter(chip.id)
              }}
              style={[
                styles.chip,
                active
                  ? { backgroundColor: '#29c50c', borderColor: '#29c50c' }
                  : { backgroundColor: palette.surface, borderColor: palette.ring },
              ]}
            >
              <Text style={[styles.chipText, { color: active ? '#2f2a1e' : palette.text }]}>{chip.label}</Text>
            </PressScale>
          )
        })}
      </ScrollView>
    </View>
  )

  return (
    <View style={[styles.container, { backgroundColor: palette.page }]}>
      {inbox.status === 'loading' ? (
        <>
          {header}
          <View style={styles.centerBox}>
            <ActivityIndicator color={palette.tint} />
            <Text style={[styles.mutedText, { color: palette.muted }]}>Trayendo los avisos…</Text>
          </View>
        </>
      ) : inbox.status === 'failed' ? (
        <>
          {header}
          <View style={[styles.errorCard, { backgroundColor: palette.dangerBg }]}>
            <Text style={[styles.errorTitle, { color: palette.danger }]}>No se pudieron traer los avisos.</Text>
            <Pressable
              onPress={inbox.retry}
              style={[styles.retryBtn, { backgroundColor: palette.surface, borderColor: palette.ring }]}
            >
              <Text style={[styles.retryText, { color: palette.text }]}>Intentar de nuevo</Text>
            </Pressable>
          </View>
        </>
      ) : rows.length === 0 ? (
        <>
          {header}
          <View style={[styles.emptyCard, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
            <Bell size={28} color={palette.muted} strokeWidth={1.8} />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              {filter === 'unread' ? 'Nada sin leer' : 'Sin avisos por ahora'}
            </Text>
            <Text style={[styles.emptyDesc, { color: palette.muted }]}>
              {filter === 'unread'
                ? 'Estás al día con todos los avisos de tus locales.'
                : 'Aquí llegan las demoras, las incidencias y los reportes nuevos de tus locales.'}
            </Text>
          </View>
        </>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={entry => entry.key}
          ListHeaderComponent={header}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={inbox.refreshing}
              onRefresh={inbox.refresh}
              tintColor={palette.tint}
              colors={['#29c50c']}
            />
          }
          renderItem={({ item: entry }) => {
            if (entry.kind === 'section') {
              return (
                <Text style={[styles.sectionTitle, { color: palette.muted }]}>{entry.title}</Text>
              )
            }
            return (
              <View style={styles.cardWrap}>
                <InboxItemCard
                  item={entry.item}
                  whenLabel={agoOf(entry.item.createdAt, now)}
                  onPress={handlePressItem}
                />
              </View>
            )
          }}
        />
      )}

      {detail ? (
        <AlertDetailModal
          item={detail.item}
          presentation={detail.presentation}
          whenRelative={agoOf(detail.item.createdAt, now)}
          onGoToWall={() => {
            setDetail(null)
            router.navigate('/(tabs)')
          }}
          onClose={() => setDetail(null)}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerWrap: {
    paddingTop: 8,
    paddingBottom: 8,
    gap: 10,
  },
  topBar: {
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  subtitle: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  markAllBtn: {
    height: 32,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  markAllText: {
    fontSize: 12,
    fontWeight: '700',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: 14,
  },
  chip: {
    height: 34,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  listContent: {
    paddingBottom: 24,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  cardWrap: {
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  centerBox: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 10,
  },
  mutedText: {
    fontSize: 13.5,
  },
  errorCard: {
    marginHorizontal: 14,
    marginTop: 12,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  errorTitle: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  retryBtn: {
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  emptyCard: {
    marginHorizontal: 14,
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: 'center',
  },
})
