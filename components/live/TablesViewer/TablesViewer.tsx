import { useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import Svg, { Circle } from 'react-native-svg'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { PressScale } from '@/components/motion/AnimatedPrimitives'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { hapticLight, hapticSelection } from '@/libs/haptics'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { loadEstablishments } from '@/store/slices/establishments.slice'
import EstablishmentPickerModal from './assets/EstablishmentPickerModal'
import FloorPlanStage, { type PhaseFilter } from './assets/FloorPlanStage'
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
  type TablePhase,
} from './hook/tableActivity'
import { useFloorPlans } from './hook/useFloorPlans'
import { useTableActivity } from './hook/useTableActivity'

/*  EL VISOR DE MESAS / CROQUIS — Propuesta B (Control de Sala)
 *
 *  - Cabecera compacta con Gauge circular SVG (% de 1.os toques), selector de local y flechas anterior/siguiente.
 *  - Chips de fase interactivos con contador real (Todas, Espera 1.ª, Ocupadas, Por irse, Limpiar, Toque) que activan
 *    el efecto Spotlight sobre el plano real por coordenadas.
 *  - El croquis ocupa todo el alto libre y se auto-ajusta a vertical u horizontal según las proporciones de la pantalla.
 *  - Panel inferior contextual: muestra las 4 cifras clave y, al tocar cualquier mesa, se transforma con animación
 *    suave en su ficha rápida con mini-línea de tiempo (Llegada → 1.ª at. → Servicio → Limpieza) + botón «Ver detalle».
 *  - Los filtros de zona solo aparecen cuando el local tiene más de una zona.
 */

const PHASE_LABEL: Record<TablePhase, string> = {
  espera: 'Espera 1.ª atención',
  ocupada: 'Ocupada',
  servida: 'Por irse',
  limpieza: 'Por limpiar',
  libre: 'Libre',
}

const TIMELINE_STEPS = ['Llegada', '1.ª at.', 'Servicio', 'Limpieza']

function phaseStepIndex(phase: TablePhase): number {
  if (phase === 'espera') return 1
  if (phase === 'ocupada') return 2
  if (phase === 'servida') return 3
  if (phase === 'limpieza') return 4
  return 0
}

function CoverageGauge({ pct, trackColor, textColor }: { pct: number | null; trackColor: string; textColor: string }) {
  const size = 38
  const radius = 15
  const circumference = 2 * Math.PI * radius
  const clamped = pct === null ? 0 : Math.max(0, Math.min(100, pct))
  const strokeDashoffset = circumference - (circumference * clamped) / 100

  return (
    <View style={styles.gaugeWrap}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={trackColor} strokeWidth={3.5} fill='none' />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke='#29c50c'
          strokeWidth={3.5}
          strokeLinecap='round'
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          fill='none'
        />
      </Svg>
      <Text style={[styles.gaugeText, { color: pct === null ? textColor : '#29c50c' }]}>
        {pct === null ? '—' : `${pct}%`}
      </Text>
    </View>
  )
}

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
        <SymbolView name={icon} tintColor={tone} size={12} />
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
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>('all')
  const [selectedTable, setSelectedTable] = useState<string | null>(null)
  const [detailModalOpen, setDetailModalOpen] = useState(false)

  const activity = useTableActivity(plan && current ? { _id: current._id, name: current.name } : null)
  const byTable = useMemo(() => activityByTable(activity.rotations), [activity.rotations])
  const cycles = useMemo(() => cyclesByTable(activity.rotations), [activity.rotations])
  const lastTouch = useMemo(() => lastTouchOf(activity.rotations, activity.day), [activity.rotations, activity.day])

  const choose = (id: string) => {
    hapticSelection()
    setChosenId(id)
    setZone(null)
    setPhaseFilter('all')
    setSelectedTable(null)
    setDetailModalOpen(false)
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
  const scopedTables = useMemo(() => (plan ? tablesOf(plan, zone) : []), [plan, zone])
  const zoneName = useMemo(() => new Map((plan?.zonas ?? []).map(zona => [zona.id, zona.label])), [plan])

  // Contadores reales por fase para los chips interactivos (Spotlight)
  const phaseCounts = useMemo(() => {
    const counts = { all: scopedTables.length, espera: 0, ocupada: 0, servida: 0, limpieza: 0, toque: 0 }
    for (const piece of scopedTables) {
      const key = tableKey(piece.label)
      const cycle = cycles.get(key)
      const phase = phaseOf(cycle?.current ? cycle.rotation : null)
      if (phase === 'espera') counts.espera += 1
      else if (phase === 'ocupada') counts.ocupada += 1
      else if (phase === 'servida') counts.servida += 1
      else if (phase === 'limpieza') counts.limpieza += 1
      if (cycle?.current && phase !== 'libre' && (cycle.rotation.touch?.length ?? 0) > 0) {
        counts.toque += 1
      }
    }
    return counts
  }, [scopedTables, cycles])

  const selectedPiece = useMemo(
    () => (plan && selectedTable ? tables.find(piece => tableKey(piece.label) === selectedTable) ?? null : null),
    [plan, selectedTable, tables],
  )
  const selectedCycle = selectedTable ? cycles.get(selectedTable) ?? null : null
  const selectedPhase: TablePhase = phaseOf(selectedCycle?.current ? selectedCycle.rotation : null)
  const selectedDay = selectedTable ? byTable.get(selectedTable) ?? EMPTY_DAY : EMPTY_DAY
  const selectedTouches = selectedCycle?.current ? selectedCycle.rotation.touch?.length ?? 0 : 0

  const firstsPct = percent(totals.firsts, totals.rotations)
  const othersPct = percent(totals.others, totals.firsts)

  const metaSubtitle = plan
    ? `${totals.live} activas · ${totals.rotations} rot.${position >= 0 && withPlan.length > 1 ? ` · ${position + 1}/${withPlan.length}` : ''}`
    : 'Sin croquis'

  const phaseChips: { id: PhaseFilter; label: string; count: number; dot?: string; ring?: boolean }[] = [
    { id: 'all', label: 'Todas', count: phaseCounts.all },
    { id: 'espera', label: 'Espera 1.ª', count: phaseCounts.espera, dot: '#29c50c' },
    { id: 'ocupada', label: 'Ocupadas', count: phaseCounts.ocupada, dot: '#1f9a08' },
    { id: 'servida', label: 'Por irse', count: phaseCounts.servida, dot: '#e9b949' },
    { id: 'limpieza', label: 'Limpiar', count: phaseCounts.limpieza, dot: '#d9a441' },
    { id: 'toque', label: 'Toque', count: phaseCounts.toque, ring: true },
  ]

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
            {/* Cabecera con Gauge circular de toques + selector de local + flechas */}
            <View style={styles.selectorRow}>
              {canStep ? (
                <PressScale
                  accessibilityRole='button'
                  accessibilityLabel={`Croquis anterior: ${neighbor(-1)?.name ?? ''}`}
                  onPress={() => step(-1)}
                  style={[styles.arrowBtn, { backgroundColor: palette.ctl, borderColor: palette.line }]}
                >
                  <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} tintColor={palette.text} size={17} />
                </PressScale>
              ) : null}

              <Pressable
                accessibilityRole='button'
                onPress={() => {
                  hapticSelection()
                  setPickerOpen(true)
                }}
                style={[styles.pickerBtn, { backgroundColor: palette.ctl, borderColor: palette.line }]}
              >
                {plan ? (
                  <CoverageGauge pct={firstsPct} trackColor={palette.line} textColor={palette.muted} />
                ) : (
                  <View style={[styles.pickerIcon, { borderWidth: 1.5, borderStyle: 'dashed', borderColor: palette.ring }]}>
                    <SymbolView
                      name={{ ios: 'square.stack.3d.up', android: 'layers', web: 'layers' }}
                      tintColor={palette.muted}
                      size={16}
                    />
                  </View>
                )}
                <View style={styles.pickerText}>
                  <Text style={[styles.pickerName, { color: palette.text }]} numberOfLines={1}>
                    {current.name}
                  </Text>
                  <Text style={[styles.pickerMeta, { color: palette.muted }]} numberOfLines={1}>
                    {metaSubtitle}
                  </Text>
                </View>
                <SymbolView name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} tintColor={palette.muted} size={15} />
              </Pressable>

              {canStep ? (
                <PressScale
                  accessibilityRole='button'
                  accessibilityLabel={`Croquis siguiente: ${neighbor(1)?.name ?? ''}`}
                  onPress={() => step(1)}
                  style={[styles.arrowBtn, { backgroundColor: palette.ctl, borderColor: palette.line }]}
                >
                  <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={palette.text} size={17} />
                </PressScale>
              ) : null}
            </View>

            {plan ? (
              <>
                {/* Filtros vivos por fase (reemplazan la leyenda pasiva y activan Spotlight) */}
                <ScrollView
                  horizontal
                  nestedScrollEnabled
                  showsHorizontalScrollIndicator={false}
                  style={styles.chipsScroll}
                  contentContainerStyle={styles.chipsRow}
                >
                  {phaseChips.map(chip => {
                    const active = phaseFilter === chip.id
                    return (
                      <PressScale
                        key={chip.id}
                        accessibilityRole='button'
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          hapticSelection()
                          setPhaseFilter(currentFilter => (currentFilter === chip.id && chip.id !== 'all' ? 'all' : chip.id))
                        }}
                        style={[
                          styles.phaseChip,
                          active
                            ? { backgroundColor: '#29c50c', borderColor: '#29c50c' }
                            : { backgroundColor: palette.ctl, borderColor: palette.line },
                        ]}
                      >
                        {chip.dot ? (
                          <View style={[styles.phaseDot, { backgroundColor: active ? '#0d2a06' : chip.dot }]} />
                        ) : chip.ring ? (
                          <View
                            style={[
                              styles.phaseRing,
                              { borderColor: active ? '#0d2a06' : '#29c50c' },
                            ]}
                          />
                        ) : null}
                        <Text style={[styles.phaseText, { color: active ? '#2f2a1e' : palette.text }]}>
                          {chip.label}{' '}
                          <Text style={{ color: active ? '#1b3610' : palette.muted, fontWeight: '700' }}>
                            {chip.count}
                          </Text>
                        </Text>
                      </PressScale>
                    )
                  })}
                </ScrollView>

                {/* El croquis por coordenadas ocupando todo el alto restante */}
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
                    phaseFilter={phaseFilter}
                    selected={selectedTable}
                    onSelect={table => {
                      hapticLight()
                      setSelectedTable(prev => (prev === table ? null : table))
                    }}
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

                {/* Panel inferior contextual: tarjeta con mini-timeline si hay mesa tocada, o las 4 cifras clave */}
                {selectedPiece && selectedTable ? (
                  <Animated.View
                    key={`card-${selectedTable}`}
                    entering={FadeInDown.duration(200)}
                    style={[styles.quickCard, { backgroundColor: palette.ctl, borderColor: palette.ring }]}
                  >
                    <View style={styles.quickTop}>
                      <View style={styles.quickTitleWrap}>
                        <Text style={[styles.quickTitle, { color: palette.text }]} numberOfLines={1}>
                          Mesa {selectedPiece.label} ·{' '}
                          <Text style={{ color: selectedPhase === 'libre' ? palette.muted : palette.liveText }}>
                            {PHASE_LABEL[selectedPhase]}
                          </Text>
                        </Text>
                        <Text style={[styles.quickMeta, { color: palette.muted }]} numberOfLines={1}>
                          {selectedDay.rotations} rot. hoy · {selectedTouches > 0 ? `${selectedTouches} toque${selectedTouches > 1 ? 's' : ''} ✓` : 'Sin toque'}
                        </Text>
                      </View>
                      <PressScale
                        accessibilityRole='button'
                        onPress={() => {
                          hapticLight()
                          setDetailModalOpen(true)
                        }}
                        style={styles.detailBtn}
                      >
                        <Text style={styles.detailBtnText}>Ver ciclo</Text>
                      </PressScale>
                      <Pressable
                        accessibilityRole='button'
                        accessibilityLabel='Cerrar resumen de mesa'
                        onPress={() => {
                          hapticSelection()
                          setSelectedTable(null)
                        }}
                        style={[styles.closeQuickBtn, { backgroundColor: palette.surface, borderColor: palette.line }]}
                      >
                        <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={palette.muted} size={13} />
                      </Pressable>
                    </View>

                    <View style={styles.timelineRow}>
                      {TIMELINE_STEPS.map((label, idx) => {
                        const done = idx < phaseStepIndex(selectedPhase)
                        return (
                          <View
                            key={label}
                            style={[
                              styles.timelineStep,
                              done
                                ? { backgroundColor: palette.liveBg, borderColor: palette.liveBorder }
                                : { backgroundColor: palette.surface, borderColor: palette.line },
                            ]}
                          >
                            <Text
                              style={[
                                styles.timelineText,
                                { color: done ? palette.liveText : palette.muted, fontWeight: done ? '700' : '500' },
                              ]}
                              numberOfLines={1}
                            >
                              {label}
                            </Text>
                          </View>
                        )
                      })}
                    </View>
                  </Animated.View>
                ) : (
                  <Animated.View key='stats-row' entering={FadeInDown.duration(180)} style={styles.statsGrid}>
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
                  </Animated.View>
                )}

                {/* Filtros por zona: solo se muestran cuando el local tiene 2 o más zonas */}
                {plan.zonas.length > 1 ? (
                  <ScrollView
                    horizontal
                    nestedScrollEnabled
                    showsHorizontalScrollIndicator={false}
                    style={styles.chipsScroll}
                    contentContainerStyle={styles.zonesRow}
                  >
                    {[{ id: null as string | null, label: 'Todas' }, ...plan.zonas].map(zona => {
                      const active = zone === zona.id
                      const count = tablesOf(plan, zona.id).length
                      return (
                        <PressScale
                          key={zona.id ?? 'todas'}
                          accessibilityRole='button'
                          accessibilityState={{ selected: active }}
                          onPress={() => {
                            hapticSelection()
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
                        </PressScale>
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

            {detailModalOpen && selectedPiece && selectedTable ? (
              <RotationCardModal
                visible
                label={selectedPiece.label}
                zone={zoneName.get(selectedPiece.zona) ?? ''}
                phase={selectedPhase}
                cycle={selectedCycle}
                day={selectedDay}
                onClose={() => setDetailModalOpen(false)}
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
    paddingTop: 6,
    paddingBottom: 8,
  },
  shell: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 9,
    gap: 7,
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
    width: 38,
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
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  pickerIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeWrap: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  gaugeText: {
    position: 'absolute',
    fontSize: 9.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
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
    fontVariant: ['tabular-nums'],
  },
  chipsScroll: {
    flexGrow: 0,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 1,
  },
  phaseChip: {
    height: 30,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  phaseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  phaseRing: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 2,
  },
  phaseText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  stageBox: {
    flex: 1,
    minHeight: 220,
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
    paddingVertical: 6,
    gap: 1,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  statSub: {
    fontSize: 9.5,
    fontVariant: ['tabular-nums'],
  },
  quickCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 9,
    gap: 7,
  },
  quickTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  quickTitleWrap: {
    flex: 1,
    gap: 1,
  },
  quickTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  quickMeta: {
    fontSize: 11,
  },
  detailBtn: {
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 8,
    backgroundColor: '#29c50c',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailBtnText: {
    color: '#2f2a1e',
    fontSize: 11.5,
    fontWeight: '800',
  },
  closeQuickBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineRow: {
    flexDirection: 'row',
    gap: 5,
  },
  timelineStep: {
    flex: 1,
    height: 24,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  timelineText: {
    fontSize: 10.5,
  },
  zonesRow: {
    flexDirection: 'row',
    gap: 6,
    paddingBottom: 1,
  },
  zoneChip: {
    height: 30,
    borderRadius: 999,
    paddingHorizontal: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoneText: {
    fontSize: 12,
    fontWeight: '600',
  },
})
