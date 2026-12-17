import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { SymbolView } from 'expo-symbols'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { hapticSelection } from '@/libs/haptics'
import { useLanguage } from '@/libs/i18n'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { loadEstablishments } from '@/store/slices/establishments.slice'
import { signedOut } from '@/store/slices/session.slice'
import EstablishmentModal from '../EstablishmentModal'
import GlobalView from './assets/GlobalView'
import InterweekView from './assets/InterweekView'
import WeeklyView from './assets/WeeklyView'
import WeekPickerModal from './assets/WeekPickerModal'
import type { LocalWeeks } from './hook/interweekMatrix'
import { useWeekLoads, type WeekRequest } from './hook/useWeekLoads'
import { addWeeks, isoWeekOf, mondayOf, summarize, weekRangeLabel } from './hook/weekData'

/*  SECCIÓN «SEMANAL» DE REPORTES (con vistas Semanal, Intersemanal y Global)
 *
 *  Replica weeklyReport.controller.tsx de insights365:
 *  - Selector de vista: Semanal · Intersemanal · Global.
 *  - Selector de local (en Semanal y en Intersemanal de un local) y de semana ISO (< Sem. N · rango >).
 *  - Usa el mismo cálculo exacto buildWeeklyReport de reportes365 (libs/weekly/weeklyMetrics.js) y el caché de
 *    weekData.ts.
 */

type WeeklySubView = 'semanal' | 'intersemanal' | 'global'

const VIEWS: Record<'es' | 'en', { id: WeeklySubView; label: string }[]> = {
  es: [
    { id: 'semanal', label: 'Semanal' },
    { id: 'intersemanal', label: 'Intersemanal' },
    { id: 'global', label: 'Global' },
  ],
  en: [
    { id: 'semanal', label: 'Weekly' },
    { id: 'intersemanal', label: 'Interweek' },
    { id: 'global', label: 'Global' },
  ],
}

export default function WeeklyReportSection({ enabled }: { enabled: boolean }) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const lang = useLanguage()
  const isEn = lang === 'en'
  const dispatch = useAppDispatch()
  const establishments = useAppSelector(state => state.establishments)
  const items = establishments.items
  const available = establishments.userId !== null
  const activeItems = useMemo(() => items.filter(item => item.isActive), [items])

  const currentMonday = useMemo(() => mondayOf(new Date()), [])
  const [subView, setSubView] = useState<WeeklySubView>('semanal')
  const [monday, setMonday] = useState(() => addWeeks(currentMonday, -1))
  const [chosenLocalId, setChosenLocalId] = useState<string | null>(null)
  const [interScope, setInterScope] = useState<'all' | 'one'>('all')
  const [localModalOpen, setLocalModalOpen] = useState(false)
  const [weekModalOpen, setWeekModalOpen] = useState(false)

  const establishment = items.find(item => item._id === chosenLocalId) ?? activeItems[0] ?? items[0] ?? null
  const canShowAllInter = activeItems.length > 1
  const effectiveInterScope: 'all' | 'one' = canShowAllInter ? interScope : 'one'

  // Las 4 semanas que terminan en `monday` (para Intersemanal) y la semana anterior (para comparar en Semanal)
  const fourMondays = useMemo(() => [-3, -2, -1, 0].map(offset => addWeeks(monday, offset)), [monday])
  const prevMonday = useMemo(() => addWeeks(monday, -1), [monday])

  const requests = useMemo<WeekRequest[]>(() => {
    if (!enabled || !available || items.length === 0) return []
    if (subView === 'semanal') {
      if (!establishment) return []
      return [
        { key: `${establishment._id}|${monday}`, establishment, monday },
        { key: `${establishment._id}|${prevMonday}`, establishment, monday: prevMonday },
      ]
    }
    if (subView === 'intersemanal') {
      if (effectiveInterScope === 'all') {
        return activeItems.flatMap(local =>
          fourMondays.map(week => ({ key: `${local._id}|${week}`, establishment: local, monday: week })),
        )
      }
      if (!establishment) return []
      return fourMondays.map(week => ({ key: `${establishment._id}|${week}`, establishment, monday: week }))
    }
    // Global: todos los locales activos en esa semana
    return activeItems.map(local => ({ key: `${local._id}|${monday}`, establishment: local, monday }))
  }, [enabled, available, items.length, subView, establishment, monday, prevMonday, effectiveInterScope, activeItems, fourMondays])

  const { loads, done, total } = useWeekLoads(requests)

  // Si cualquier petición recibió 401, se cierra sesión
  const sessionExpired = Object.values(loads).some(load => load.error === 'session')
  useEffect(() => {
    if (sessionExpired) dispatch(signedOut())
  }, [sessionExpired, dispatch])

  const weekInfo = isoWeekOf(monday)
  const rangeText = weekRangeLabel(monday, lang)
  const canNextWeek = monday < currentMonday
  const isCurrentWeek = monday === currentMonday

  const showLocalPicker = subView === 'semanal' || (subView === 'intersemanal' && effectiveInterScope === 'one')

  const mainKey = establishment ? `${establishment._id}|${monday}` : ''
  const prevKey = establishment ? `${establishment._id}|${prevMonday}` : ''
  const mainLoad = loads[mainKey]
  const prevLoad = loads[prevKey]

  const interAllLocals = useMemo<LocalWeeks[]>(() => {
    return activeItems.map(local => ({
      id: local._id,
      name: local.name,
      summaries: fourMondays.map(week => {
        const report = loads[`${local._id}|${week}`]?.report
        return report && report.cobertura.encontrados > 0 ? summarize(report) : null
      }),
    }))
  }, [activeItems, fourMondays, loads])

  const interSingleSummaries = useMemo(() => {
    if (!establishment) return []
    return fourMondays.map(week => {
      const report = loads[`${establishment._id}|${week}`]?.report
      return report && report.cobertura.encontrados > 0 ? summarize(report) : null
    })
  }, [establishment, fourMondays, loads])

  const globalRows = useMemo(() => {
    return activeItems.map(local => {
      const report = loads[`${local._id}|${monday}`]?.report
      return {
        id: local._id,
        name: local.name,
        franchise: local.franchiseName ?? '',
        summary: report && report.cobertura.encontrados > 0 ? summarize(report) : null,
      }
    })
  }, [activeItems, monday, loads])

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.page }]} contentContainerStyle={styles.content}>
      {!available ? (
        establishments.status === 'failed' ? (
          <View style={[styles.errorCard, { backgroundColor: palette.dangerBg }]}>
            <Text style={[styles.errorText, { color: palette.danger }]}>
              {isEn ? 'Could not load your locations.' : 'No se pudieron traer tus establecimientos.'}
            </Text>
            <Pressable
              onPress={() => void dispatch(loadEstablishments({ force: true }))}
              style={[styles.retryBtn, { backgroundColor: palette.surface, borderColor: palette.ring }]}
            >
              <Text style={[styles.retryText, { color: palette.text }]}>{isEn ? 'Retry' : 'Reintentar'}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.centerBox}>
            <ActivityIndicator color={palette.tint} />
            <Text style={[styles.mutedText, { color: palette.muted }]}>
              {isEn ? 'Loading locations…' : 'Cargando establecimientos…'}
            </Text>
          </View>
        )
      ) : items.length === 0 ? (
        <View style={[styles.emptyCard, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
          <Text style={[styles.emptyTitle, { color: palette.text }]}>
            {isEn ? 'Your account has no locations yet' : 'Tu cuenta aún no tiene establecimientos'}
          </Text>
          <Text style={[styles.emptyDesc, { color: palette.muted }]}>
            {isEn
              ? 'Once your Jarvis365 contact links them, weekly reports will appear here.'
              : 'Cuando tu contacto de Jarvis365 los asocie a la cuenta, aquí verás sus reportes semanales.'}
          </Text>
        </View>
      ) : (
        <>
          {/* Barra de mando: vistas + local + semana */}
          <View style={styles.controls}>
            <View style={[styles.subViewBar, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
              {VIEWS[lang].map(view => {
                const active = subView === view.id
                return (
                  <Pressable
                    key={view.id}
                    onPress={() => {
                      if (view.id !== subView) hapticSelection()
                      setSubView(view.id)
                    }}
                    style={[
                      styles.subViewBtn,
                      active && { backgroundColor: '#29c50c' },
                    ]}
                  >
                    <Text style={[styles.subViewText, { color: active ? '#2f2a1e' : palette.muted }]}>
                      {view.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>

            {showLocalPicker && establishment ? (
              <Pressable
                accessibilityRole='button'
                onPress={() => setLocalModalOpen(true)}
                style={[styles.localBtn, { backgroundColor: palette.surface, borderColor: palette.line }]}
              >
                <SymbolView name={{ ios: 'storefront', android: 'storefront', web: 'storefront' }} tintColor={palette.tint} size={17} />
                <View style={styles.localText}>
                  <Text style={[styles.localName, { color: palette.text }]} numberOfLines={1}>
                    {establishment.name}
                  </Text>
                  {establishment.franchiseName ? (
                    <Text style={[styles.localSub, { color: palette.muted }]} numberOfLines={1}>
                      {establishment.franchiseName}
                    </Text>
                  ) : null}
                </View>
                <SymbolView name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} tintColor={palette.muted} size={16} />
              </Pressable>
            ) : null}

            <View
              style={[
                styles.weekBar,
                {
                  backgroundColor: palette.surface,
                  borderColor: isCurrentWeek ? '#d9a441' : palette.line,
                  borderWidth: isCurrentWeek ? 1.5 : 1,
                },
              ]}
            >
              <Pressable
                accessibilityRole='button'
                accessibilityLabel='Semana anterior'
                onPress={() => {
                  hapticSelection()
                  setMonday(value => addWeeks(value, -1))
                }}
                style={styles.weekArrow}
              >
                <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} tintColor={palette.text} size={17} />
              </Pressable>
              <Pressable onPress={() => { hapticSelection(); setWeekModalOpen(true) }} style={styles.weekCenter}>
                <Text style={[styles.weekTitle, { color: palette.text }]}>
                  {isEn ? `Week ${weekInfo.week}` : `Semana ${weekInfo.week}`}
                  {isCurrentWeek ? (isEn ? ' · in progress' : ' · en curso') : ''}
                </Text>
                <Text style={[styles.weekRange, { color: palette.muted }]}>{rangeText}</Text>
              </Pressable>
              <Pressable
                accessibilityRole='button'
                accessibilityLabel='Semana siguiente'
                disabled={!canNextWeek}
                onPress={() => {
                  hapticSelection()
                  setMonday(value => addWeeks(value, 1))
                }}
                style={[styles.weekArrow, !canNextWeek && styles.disabled]}
              >
                <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={palette.text} size={17} />
              </Pressable>
            </View>
          </View>

          {/* Indicador de progreso cuando aún llegan informes */}
          {enabled && done < total ? (
            <View style={[styles.progressCard, { backgroundColor: palette.surface, borderColor: palette.line }]}>
              <ActivityIndicator size='small' color={palette.tint} />
              <View style={styles.progressBody}>
                <Text style={[styles.progressText, { color: palette.text }]}>
                  {subView === 'semanal'
                    ? isEn
                      ? `Loading reports for ${establishment?.name ?? 'your location'}…`
                      : `Trayendo los informes de ${establishment?.name ?? 'tu local'}…`
                    : isEn
                      ? `Loading weeks: ${done} of ${total}…`
                      : `Trayendo semanas: ${done} de ${total}…`}
                </Text>
                <View style={[styles.progressTrack, { backgroundColor: palette.line }]}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.max(8, Math.round((done / Math.max(1, total)) * 100))}%` },
                    ]}
                  />
                </View>
              </View>
            </View>
          ) : null}

          {/* Contenido de cada sub-vista */}
          {!enabled ? null : (
            <Animated.View key={`${subView}-${monday}`} entering={FadeIn.duration(200)}>
              {subView === 'semanal' ? (
                mainLoad?.status === 'failed' ? (
                  <View style={[styles.errorCard, { backgroundColor: palette.dangerBg }]}>
                    <Text style={[styles.errorText, { color: palette.danger }]}>
                      {isEn ? 'Could not load reports for this week.' : 'No se pudieron traer los informes de esta semana.'}
                    </Text>
                  </View>
                ) : mainLoad?.report ? (
                  mainLoad.report.cobertura.encontrados === 0 ? (
                    <View style={[styles.emptyCard, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
                      <Text style={[styles.emptyTitle, { color: palette.text }]}>
                        {isEn
                          ? `${establishment?.name} has no reports delivered in week ${weekInfo.week}.`
                          : `${establishment?.name} no tiene informes entregados en la semana ${weekInfo.week}.`}
                      </Text>
                      <Text style={[styles.emptyDesc, { color: palette.muted }]}>
                        {isEn
                          ? 'Try another week above or check "By shift" to see which days were delivered.'
                          : 'Prueba otra semana arriba o revisa en «Por turno» qué días llegaron.'}
                      </Text>
                    </View>
                  ) : (
                    <WeeklyView
                      report={mainLoad.report}
                      previous={
                        prevLoad?.report && prevLoad.report.cobertura.encontrados > 0 ? summarize(prevLoad.report) : null
                      }
                      previousWeekNumber={isoWeekOf(prevMonday).week}
                    />
                  )
                ) : null
              ) : subView === 'intersemanal' ? (
                done > 0 ? (
                  <InterweekView
                    mondays={fourMondays}
                    scope={effectiveInterScope}
                    onChangeScope={next => {
                      hapticSelection()
                      setInterScope(next)
                    }}
                    canShowAll={canShowAllInter}
                    singleName={establishment?.name ?? ''}
                    singleSummaries={interSingleSummaries}
                    allLocals={interAllLocals}
                  />
                ) : null
              ) : done > 0 ? (
                <GlobalView rows={globalRows} />
              ) : null}
            </Animated.View>
          )}

          {establishment ? (
            <EstablishmentModal
              visible={localModalOpen}
              establishments={items}
              selectedId={establishment._id}
              onSelect={id => {
                setChosenLocalId(id)
                setLocalModalOpen(false)
              }}
              onClose={() => setLocalModalOpen(false)}
            />
          ) : null}

          <WeekPickerModal
            visible={weekModalOpen}
            selectedMonday={monday}
            onSelect={next => {
              setMonday(next)
              setWeekModalOpen(false)
            }}
            onClose={() => setWeekModalOpen(false)}
          />
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingTop: 10,
    paddingBottom: 28,
    gap: 10,
  },
  controls: {
    paddingHorizontal: 14,
    gap: 8,
  },
  subViewBar: {
    flexDirection: 'row',
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    padding: 2,
  },
  subViewBtn: {
    flex: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subViewText: {
    fontSize: 13,
    fontWeight: '700',
  },
  localBtn: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  localText: {
    flex: 1,
  },
  localName: {
    fontSize: 15,
    fontWeight: '700',
  },
  localSub: {
    fontSize: 11.5,
  },
  weekBar: {
    minHeight: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  weekArrow: {
    width: 36,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.3,
  },
  weekCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
  },
  weekTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  weekRange: {
    fontSize: 12,
  },
  progressCard: {
    marginHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  progressBody: {
    flex: 1,
    gap: 6,
  },
  progressText: {
    fontSize: 13,
    fontWeight: '600',
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#29c50c',
  },
  centerBox: {
    paddingVertical: 42,
    alignItems: 'center',
    gap: 10,
  },
  mutedText: {
    fontSize: 13.5,
  },
  errorCard: {
    marginHorizontal: 14,
    borderRadius: 14,
    padding: 18,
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
  emptyCard: {
    marginHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
  },
})
