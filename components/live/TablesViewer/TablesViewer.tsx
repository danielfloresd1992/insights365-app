import { useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { loadEstablishments } from '@/store/slices/establishments.slice'
import EstablishmentPickerModal from './assets/EstablishmentPickerModal'
import FloorPlanStage from './assets/FloorPlanStage'
import RotationCardModal from './assets/RotationCardModal'
import {
  activityByTable,
  cyclesByTable,
  EMPTY_DAY,
  lastTouchOf,
  percent,
  phaseOf,
  sumDays,
  tableKey,
  tablesOf,
  unplacedRotations,
} from './hook/tableActivity'
import { useFloorPlans } from './hook/useFloorPlans'
import { useTableActivity } from './hook/useTableActivity'

/*  EL VISOR DE MESAS / CROQUIS (segunda sección de la pantalla En vivo)
 *
 *  Replica el diseño móvil de TablesViewer.tsx de insights365:
 *  - Arriba, selector de establecimiento con flechas anterior/siguiente a los lados (fuera del plano, sin tapar mesas).
 *  - Leyenda compacta de las fases del ciclo y rotaciones.
 *  - En medio, el croquis ocupando todo el alto disponible (FloorPlanStage), girado o repartido automáticamente para
 *    aprovechar el formato vertical del teléfono. Pulsar cualquier mesa abre su ciclo completo (RotationCardModal).
 *  - Debajo, las cuatro cifras del día en una fila (En vivo, Rotaciones, 1.os toques, Otros toques) y los filtros de
 *    zona horizontales.
 */

function StatTile({
  icon,
  label,
  value,
  sub,
  live = false,
}: {
  icon: SymbolViewProps['name']
  label: string
  value: number
  sub?: string
  live?: boolean
}) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const tone = live ? palette.liveText : palette.muted

  return (
    <View
      style={[
        styles.statCard,
        {
          backgroundColor: live ? palette.liveBg : palette.ctl,
          borderColor: live ? palette.liveBorder : palette.line,
        },
      ]}
    >
      <View style={styles.statTop}>
        <SymbolView name={icon} tintColor={tone} size={13} />
        <Text style={[styles.statValue, { color: palette.text }]}>{value}</Text>
      </View>
      <Text style={[styles.statLabel, { color: tone }]} numberOfLines={1}>
        {label}
      </Text>
      {sub ? (
        <Text style={[styles.statSub, { color: palette.muted }]} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </View>
  )
}

export default function TablesViewer() {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const dispatch = useAppDispatch()
  const establishments = useAppSelector(state => state.establishments)
  const items = establishments.items
  const available = establishments.userId !== null
  const ids = useMemo(() => items.map(item => item._id), [items])
  const floor = useFloorPlans(ids)

  const withPlan = useMemo(() => items.filter(item => floor.plans[item._id]), [items, floor.plans])
  const withoutPlan = useMemo(() => items.filter(item => !floor.plans[item._id]), [items, floor.plans])
  const [chosenId, setChosenId] = useState<string | null>(null)
  const current = items.find(item => item._id === chosenId) ?? withPlan[0] ?? items[0] ?? null
  const plan = current ? floor.plans[current._id] ?? null : null

  const [pickerOpen, setPickerOpen] = useState(false)
  const [zone, setZone] = useState<string | null>(null)
  const [selectedTable, setSelectedTable] = useState<string | null>(null)

  const activity = useTableActivity(plan && current ? { _id: current._id, name: current.name } : null)
  const byTable = useMemo(() => activityByTable(activity.rotations), [activity.rotations])
  const cycles = useMemo(() => cyclesByTable(activity.rotations), [activity.rotations])
  const lastTouch = useMemo(() => lastTouchOf(activity.rotations, activity.day), [activity.rotations, activity.day])

  const choose = (id: string) => {
    setChosenId(id)
    setZone(null)
    setSelectedTable(null)
    setPickerOpen(false)
  }

  const position = withPlan.findIndex(item => item._id === current?._id)
  const neighbor = (delta: 1 | -1) => {
    if (!withPlan.length) return null
    const from = position >= 0 ? position : delta > 0 ? -1 : withPlan.length
    return withPlan[(from + delta + withPlan.length) % withPlan.length]
  }
  const canStep = withPlan.length > 1 || (withPlan.length === 1 && position < 0)
  const step = (delta: 1 | -1) => {
    const next = neighbor(delta)
    if (next && canStep) choose(next._id)
  }

  const totals = useMemo(
    () =>
      plan && zone
        ? sumDays(tablesOf(plan, zone).map(piece => byTable.get(tableKey(piece.label)) ?? EMPTY_DAY))
        : sumDays(byTable.values()),
    [plan, zone, byTable],
  )
  const unplaced = useMemo(() => (plan && !zone ? unplacedRotations(plan, byTable) : 0), [plan, zone, byTable])
  const tables = useMemo(() => (plan ? tablesOf(plan, null) : []), [plan])
  const zoneName = useMemo(() => new Map((plan?.zonas ?? []).map(zona => [zona.id, zona.label])), [plan])

  const selectedPiece = useMemo(
    () => (plan && selectedTable ? tables.find(piece => tableKey(piece.label) === selectedTable) ?? null : null),
    [plan, selectedTable, tables],
  )

  const firstsPct = percent(totals.firsts, totals.rotations)
  const othersPct = percent(totals.others, totals.firsts)

  const metaSubtitle = plan
    ? position >= 0 && withPlan.length > 1
      ? `${tables.length} mesas · croquis ${position + 1} de ${withPlan.length}`
      : `${tables.length} mesas · ${plan.zonas.length} zonas`
    : 'Sin croquis'

  return (
    <View style={[styles.container, { backgroundColor: palette.page }]}>
      <View style={[styles.shell, { backgroundColor: palette.surface, borderColor: palette.line }]}>
        {(!available && establishments.status !== 'failed') || (available && floor.status === 'loading') ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={palette.tint} />
            <Text style={[styles.centerMuted, { color: palette.muted }]}>Cargando los croquis…</Text>
          </View>
        ) : !available && establishments.status === 'failed' ? (
          <View style={[styles.errorCard, { backgroundColor: palette.dangerBg }]}>
            <Text style={[styles.errorText, { color: palette.danger }]}>
              {establishments.error ?? 'No se pudieron traer tus establecimientos.'}
            </Text>
            <Pressable
              onPress={() => void dispatch(loadEstablishments({ force: true }))}
              style={[styles.retryBtn, { backgroundColor: palette.surface, borderColor: palette.ring }]}
            >
              <Text style={[styles.retryText, { color: palette.text }]}>Reintentar</Text>
            </Pressable>
          </View>
        ) : available && floor.status === 'failed' ? (
          <View style={[styles.errorCard, { backgroundColor: palette.dangerBg }]}>
            <Text style={[styles.errorText, { color: palette.danger }]}>
              No se pudieron traer los croquis. Revisa la conexión e inténtalo de nuevo.
            </Text>
            <Pressable
              onPress={floor.retry}
              style={[styles.retryBtn, { backgroundColor: palette.surface, borderColor: palette.ring }]}
            >
              <Text style={[styles.retryText, { color: palette.text }]}>Reintentar</Text>
            </Pressable>
          </View>
        ) : available && items.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: palette.ctl }]}>
            <Text style={[styles.emptyTitle, { color: palette.text }]}>Tu cuenta aún no tiene establecimientos</Text>
            <Text style={[styles.emptyText, { color: palette.muted }]}>
              Cuando tu contacto de Jarvis365 los asocie a la cuenta, aquí verás sus croquis y sus mesas en vivo.
            </Text>
          </View>
        ) : current ? (
          <>
            {/* Selector del establecimiento + flechas anterior/siguiente fuera del plano */}
            <View style={styles.selectorRow}>
              {canStep ? (
                <Pressable
                  accessibilityRole='button'
                  accessibilityLabel={`Croquis anterior: ${neighbor(-1)?.name ?? ''}`}
                  onPress={() => step(-1)}
                  style={[styles.arrowBtn, { backgroundColor: palette.ctl, borderColor: palette.line }]}
                >
                  <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} tintColor={palette.text} size={18} />
                </Pressable>
              ) : null}

              <Pressable
                accessibilityRole='button'
                onPress={() => setPickerOpen(true)}
                style={[styles.pickerBtn, { backgroundColor: palette.ctl, borderColor: palette.line }]}
              >
                <View
                  style={[
                    styles.pickerIcon,
                    plan
                      ? { backgroundColor: palette.liveBg }
                      : { borderWidth: 1.5, borderStyle: 'dashed', borderColor: palette.ring },
                  ]}
                >
                  <SymbolView
                    name={{ ios: 'square.stack.3d.up', android: 'layers', web: 'layers' }}
                    tintColor={plan ? palette.liveText : palette.muted}
                    size={16}
                  />
                </View>
                <View style={styles.pickerText}>
                  <Text style={[styles.pickerName, { color: palette.text }]} numberOfLines={1}>
                    {current.name}
                  </Text>
                  <Text style={[styles.pickerMeta, { color: palette.muted }]} numberOfLines={1}>
                    {metaSubtitle}
                  </Text>
                </View>
                <SymbolView name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} tintColor={palette.muted} size={16} />
              </Pressable>

              {canStep ? (
                <Pressable
                  accessibilityRole='button'
                  accessibilityLabel={`Croquis siguiente: ${neighbor(1)?.name ?? ''}`}
                  onPress={() => step(1)}
                  style={[styles.arrowBtn, { backgroundColor: palette.ctl, borderColor: palette.line }]}
                >
                  <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={palette.text} size={18} />
                </Pressable>
              ) : null}
            </View>

            {plan ? (
              <>
                {/* Leyenda compacta fuera de las mesas */}
                <ScrollView
                  horizontal
                  nestedScrollEnabled
                  showsHorizontalScrollIndicator={false}
                  style={styles.legendScroll}
                  contentContainerStyle={styles.legendRow}
                >
                  <View style={styles.legendItem}>
                    <View style={[styles.legendSwatch, { backgroundColor: '#29c50c', borderWidth: 1.5, borderColor: '#ffffff' }]} />
                    <Text style={[styles.legendText, { color: palette.muted }]}>Espera 1.ª</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendSwatch, { backgroundColor: '#29c50c' }]} />
                    <Text style={[styles.legendText, { color: palette.muted }]}>Ocupada</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendSwatch, { backgroundColor: '#e9b949' }]} />
                    <Text style={[styles.legendText, { color: palette.muted }]}>Por irse</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendSwatch, { backgroundColor: '#e9b949', borderWidth: 1.5, borderColor: '#ffffff' }]} />
                    <Text style={[styles.legendText, { color: palette.muted }]}>Por limpiar</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendRing]} />
                    <Text style={[styles.legendText, { color: palette.muted }]}>Con toque</Text>
                  </View>
                </ScrollView>

                {/* El croquis ocupando todo el alto restante */}
                <View
                  style={[
                    styles.stageBox,
                    {
                      backgroundColor: palette.stageBg,
                      borderColor: scheme === 'dark' ? 'transparent' : palette.line,
                      borderWidth: scheme === 'dark' ? 0 : 1,
                    },
                  ]}
                >
                  <FloorPlanStage
                    plan={plan}
                    byTable={byTable}
                    cycles={cycles}
                    zone={zone}
                    selected={selectedTable}
                    onSelect={setSelectedTable}
                    lastTouch={lastTouch}
                  />
                  {activity.status === 'loading' ? (
                    <View pointerEvents='none' style={[styles.syncBadge, { backgroundColor: palette.surface, borderColor: palette.line }]}>
                      <ActivityIndicator size='small' color={palette.tint} />
                    </View>
                  ) : null}
                </View>

                {/* Aviso si fallaron rotaciones o hay mesas fuera del croquis */}
                {activity.status === 'failed' || unplaced > 0 ? (
                  <Text style={[styles.warningLine, { color: activity.status === 'failed' ? palette.danger : palette.muted }]}>
                    {activity.status === 'failed'
                      ? 'No se pudieron traer las rotaciones de hoy.'
                      : unplaced === 1
                        ? '1 rotación es de una mesa que no está en el croquis.'
                        : `${unplaced} rotaciones son de mesas que no están en el croquis.`}
                  </Text>
                ) : null}

                {/* Cuatro cifras de hoy en una sola fila */}
                <View style={styles.statsGrid}>
                  <StatTile
                    live
                    icon={{ ios: 'circle.fill', android: 'sensors', web: 'sensors' }}
                    label='En vivo'
                    value={totals.live}
                    sub={`${totals.occupied} oc · ${totals.cleaning} limp`}
                  />
                  <StatTile
                    icon={{ ios: 'arrow.triangle.2.circlepath', android: 'sync', web: 'sync' }}
                    label='Rotaciones'
                    value={totals.rotations}
                    sub={`${totals.live} + ${totals.saved}`}
                  />
                  <StatTile
                    icon={{ ios: 'hand.tap', android: 'touch_app', web: 'touch_app' }}
                    label='1.os toques'
                    value={totals.firsts}
                    sub={firstsPct === null ? '—' : `${firstsPct} %`}
                  />
                  <StatTile
                    icon={{ ios: 'plus.circle', android: 'add_circle_outline', web: 'add_circle_outline' }}
                    label='Otros'
                    value={totals.others}
                    sub={othersPct === null ? '—' : `${othersPct} %`}
                  />
                </View>

                {/* Filtros por zona */}
                {plan.zonas.length > 0 ? (
                  <ScrollView
                    horizontal
                    nestedScrollEnabled
                    showsHorizontalScrollIndicator={false}
                    style={styles.zonesScroll}
                    contentContainerStyle={styles.zonesRow}
                  >
                    {[{ id: null as string | null, label: 'Todas' }, ...plan.zonas].map(zona => {
                      const active = zone === zona.id
                      const count = tablesOf(plan, zona.id).length
                      return (
                        <Pressable
                          key={zona.id ?? 'todas'}
                          accessibilityRole='button'
                          accessibilityState={{ selected: active }}
                          onPress={() => {
                            setZone(zona.id)
                            setSelectedTable(null)
                          }}
                          style={[
                            styles.zoneChip,
                            active
                              ? { backgroundColor: palette.soft, borderColor: '#29c50c', borderWidth: 1.5 }
                              : { backgroundColor: palette.ctl, borderColor: palette.line, borderWidth: 1 },
                          ]}
                        >
                          <Text style={[styles.zoneText, { color: palette.text }]}>
                            {zona.label} <Text style={{ color: palette.muted, fontWeight: '500' }}>{count}</Text>
                          </Text>
                        </Pressable>
                      )
                    })}
                  </ScrollView>
                ) : null}
              </>
            ) : (
              <View style={[styles.noPlanBox, { borderColor: palette.ring }]}>
                <Text style={[styles.emptyTitle, { color: palette.text }]}>
                  {withPlan.length ? `${current.name} todavía no tiene croquis` : 'Ningún local tiene croquis todavía'}
                </Text>
                <Text style={[styles.emptyText, { color: palette.muted }]}>
                  Cuando el equipo dibuje el plano de sus mesas, aparecerá aquí.
                </Text>
              </View>
            )}

            <EstablishmentPickerModal
              visible={pickerOpen}
              withPlan={withPlan}
              withoutPlan={withoutPlan}
              selectedId={current._id}
              onSelect={choose}
              onClose={() => setPickerOpen(false)}
            />

            {selectedPiece && selectedTable ? (
              <RotationCardModal
                visible
                label={selectedPiece.label}
                zone={zoneName.get(selectedPiece.zona) ?? ''}
                phase={phaseOf(cycles.get(selectedTable)?.current ? cycles.get(selectedTable)?.rotation : null)}
                cycle={cycles.get(selectedTable) ?? null}
                day={byTable.get(selectedTable) ?? EMPTY_DAY}
                onClose={() => setSelectedTable(null)}
              />
            ) : null}
          </>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 10,
  },
  shell: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  centerMuted: {
    fontSize: 14,
  },
  errorCard: {
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  retryBtn: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  emptyBox: {
    flex: 1,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  noPlanBox: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
  },
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  arrowBtn: {
    width: 40,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pickerIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerText: {
    flex: 1,
  },
  pickerName: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  pickerMeta: {
    fontSize: 11.5,
  },
  legendScroll: {
    flexGrow: 0,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendRing: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#29c50c',
    backgroundColor: 'rgba(41, 197, 12, 0.25)',
  },
  legendText: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  stageBox: {
    flex: 1,
    minHeight: 200,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  syncBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningLine: {
    fontSize: 11.5,
    paddingHorizontal: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  statCard: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 7,
    gap: 1,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  statSub: {
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  zonesScroll: {
    flexGrow: 0,
  },
  zonesRow: {
    flexDirection: 'row',
    gap: 6,
    paddingBottom: 2,
  },
  zoneChip: {
    height: 34,
    borderRadius: 999,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoneText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
})
