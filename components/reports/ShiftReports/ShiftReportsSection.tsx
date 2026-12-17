import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Animated, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Reanimated, { FadeIn, FadeInLeft, FadeInRight } from 'react-native-reanimated'
import { SymbolView } from 'expo-symbols'
import type { ShiftName } from '@/ajax/documents.ajax'
import { PressScale } from '@/components/motion/AnimatedPrimitives'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { hapticLight, hapticSelection } from '@/libs/haptics'
import { useLanguage } from '@/libs/i18n'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { loadEstablishments } from '@/store/slices/establishments.slice'
import { reportFocusCleared } from '@/store/slices/reportFocus.slice'
import EstablishmentModal from '../EstablishmentModal'
import DateShiftToast, { type DateShiftNotice } from './assets/DateShiftToast'
import DayStrip from './assets/DayStrip'
import MonthPickerModal from './assets/MonthPickerModal'
import SectionsSheetModal, { SECTION_LABELS_I18N } from './assets/SectionsSheetModal'
import ShiftReportReader from './assets/ShiftReportReader'
import { buildSheets, SECTION_ORDER, type SheetSection } from './hook/sheetModel'
import { dayLabel, dayRows, daysDescending, expectedShifts, monthOf, monthRange, todayOf } from './hook/shiftData'
import { failureMessage, useShiftDocument, useShiftDocuments } from './hook/useShiftReports'

/*  SECCIÓN «POR TURNO» DE REPORTES — Propuesta B con swipe lateral
 *
 *  - Fila 1 (40 px): selector de local + píldora compacta de mes («Dic 2026 ▾») en una sola línea.
 *  - Fila 2 (54 px): tira compacta de días del mes + toggle «☀ Día / ☾ Noche» fijo a la derecha.
 *  - Gesto horizontal (deslizar de lado sobre el informe): pasa al día anterior o siguiente del mes con informe,
 *    mostrando un aviso breve en el centro de la pantalla con la fecha y el turno activos (DateShiftToast).
 *  - Botón flotante «☰ Secciones» abajo a la derecha que abre la hoja de secciones sin ocupar espacio arriba.
 */

const SHIFT_FULL_LABEL: Record<'es' | 'en', Record<ShiftName, string>> = {
  es: {
    day: 'Turno diurno',
    night: 'Turno nocturno',
    all: 'Turno único',
  },
  en: {
    day: 'Day shift',
    night: 'Night shift',
    all: 'Single shift',
  },
}

const SHORT_MONTHS = {
  es: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
} as const

function shortMonthLabel(month: string, lang: 'es' | 'en'): string {
  const [year, num] = month.split('-').map(Number)
  return `${SHORT_MONTHS[lang][(num || 1) - 1] ?? ''} ${year}`
}

function toastDateLabel(date: string, lang: 'es' | 'en'): string {
  const formatted = dayLabel(date, lang, true)
  return lang === 'en' ? formatted.replace(/,\s*\d{4}$/, '') : formatted.replace(/\s+de\s+\d{4}$/, '')
}

export default function ShiftReportsSection() {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const lang = useLanguage()
  const isEn = lang === 'en'
  const sectionLabels = SECTION_LABELS_I18N[lang]
  const shiftLabels = SHIFT_FULL_LABEL[lang]
  const dispatch = useAppDispatch()
  const establishments = useAppSelector(state => state.establishments)
  const items = establishments.items
  const available = establishments.userId !== null

  const today = useMemo(() => todayOf(new Date()), [])
  const currentMonth = useMemo(() => monthOf(new Date()), [])

  const [chosenLocalId, setChosenLocalId] = useState<string | null>(null)
  const [month, setMonth] = useState(currentMonth)
  const [chosenDate, setChosenDate] = useState<string | null>(null)
  const [preferredShift, setPreferredShift] = useState<ShiftName | null>(null)
  const [directDocId, setDirectDocId] = useState<string | null>(null)
  const [activeSection, setActiveSection] = useState<SheetSection | null>(null)
  const [noveltyLimit, setNoveltyLimit] = useState(3)
  const [localModalOpen, setLocalModalOpen] = useState(false)
  const [monthModalOpen, setMonthModalOpen] = useState(false)
  const [sectionsOpen, setSectionsOpen] = useState(false)
  const [swipeDir, setSwipeDir] = useState<'older' | 'newer' | 'none'>('none')
  const [toast, setToast] = useState<DateShiftNotice | null>(null)
  const toastSeq = useRef(0)
  const reportFocus = useAppSelector(state => state.reportFocus.target)

  // Abre el reporte exacto cuando se llega desde una notificación en Avisos
  useEffect(() => {
    if (!reportFocus) return
    if (reportFocus.establishmentId) setChosenLocalId(reportFocus.establishmentId)
    if (reportFocus.date) {
      setMonth(reportFocus.date.slice(0, 7))
      setChosenDate(reportFocus.date)
    }
    if (reportFocus.shift) setPreferredShift(reportFocus.shift)
    if (reportFocus.documentId) setDirectDocId(reportFocus.documentId)
    setActiveSection(null)
    if (reportFocus.date) {
      toastSeq.current += 1
      setToast({
        id: toastSeq.current,
        dateLabel: toastDateLabel(reportFocus.date, lang),
        shiftLabel: reportFocus.shift ? shiftLabels[reportFocus.shift] : isEn ? 'Report opened' : 'Reporte abierto',
        shift: reportFocus.shift,
      })
    }
    dispatch(reportFocusCleared())
  }, [reportFocus, dispatch, lang, isEn, shiftLabels])

  const establishment =
    items.find(item => item._id === chosenLocalId) ?? items.find(item => item.isActive) ?? items[0] ?? null
  const range = useMemo(() => monthRange(month, today), [month, today])
  const listLoad = useShiftDocuments(establishment?._id ?? null, range)

  const expected = useMemo(() => expectedShifts(establishment?.config_report ?? null), [establishment])
  const rows = useMemo(() => {
    if (!range) return []
    return dayRows(daysDescending(range.from, range.to), listLoad.data ?? [], expected)
  }, [range, listLoad.data, expected])

  const effectiveDate = useMemo(() => {
    if (chosenDate && rows.some(row => row.date === chosenDate)) return chosenDate
    const withReport = rows.find(row => row.shifts.some(slot => slot.document !== null))
    return withReport?.date ?? rows[0]?.date ?? null
  }, [chosenDate, rows])

  const activeDay = useMemo(() => rows.find(row => row.date === effectiveDate) ?? null, [rows, effectiveDate])

  // Resuelve el turno activo: respeta el turno preferido si ese día tiene informe; si no, el primero disponible
  const activeSlot = useMemo(() => {
    if (!activeDay) return null
    if (preferredShift) {
      const exact = activeDay.shifts.find(slot => slot.shift === preferredShift)
      if (exact?.document) return exact
    }
    return activeDay.shifts.find(slot => slot.document !== null) ?? activeDay.shifts[0] ?? null
  }, [activeDay, preferredShift])

  const activeDocId = activeSlot?.document?._id ?? directDocId
  const activeShift: ShiftName | null = activeSlot?.shift ?? preferredShift

  const docLoad = useShiftDocument(activeDocId)

  // Al cambiar de informe, vuelve a «Todo» en el filtro de secciones y reinicia el lote progresivo de novedades
  useEffect(() => {
    setActiveSection(null)
    setNoveltyLimit(3)
  }, [activeDocId])

  const sheets = useMemo(
    () => (docLoad.data && establishment ? buildSheets(docLoad.data, establishment, lang) : []),
    [docLoad.data, establishment, lang],
  )
  const totalNovelties = useMemo(
    () => sheets.filter(sheet => sheet.section === 'novelties').length,
    [sheets],
  )
  const sectionCounts = useMemo(
    () =>
      SECTION_ORDER.map(section => ({
        section,
        count: sheets.filter(sheet => sheet.section === section).length,
      })).filter(entry => entry.count > 0),
    [sheets],
  )

  const showToast = useCallback(
    (date: string, shift: ShiftName | null, hasDoc: boolean) => {
      toastSeq.current += 1
      setToast({
        id: toastSeq.current,
        dateLabel: toastDateLabel(date, lang),
        shiftLabel: hasDoc && shift ? shiftLabels[shift] : isEn ? 'No report delivered' : 'Sin informe entregado',
        shift: hasDoc ? shift : null,
      })
    },
    [lang, isEn, shiftLabels],
  )

  const pickDate = useCallback(
    (date: string, fromSwipe: 'older' | 'newer' | 'none' = 'none') => {
      if (fromSwipe === 'none') hapticSelection()
      else hapticLight()
      setSwipeDir(fromSwipe)
      const row = rows.find(entry => entry.date === date)
      setDirectDocId(null)
      setChosenDate(date)
      if (!row) return
      const matching = preferredShift ? row.shifts.find(slot => slot.shift === preferredShift && slot.document) : null
      const chosen = matching ?? row.shifts.find(slot => slot.document !== null) ?? null
      if (chosen) setPreferredShift(chosen.shift)
      showToast(date, chosen?.shift ?? null, Boolean(chosen?.document))
    },
    [rows, preferredShift, showToast],
  )

  const pickShift = useCallback(
    (shift: ShiftName) => {
      hapticSelection()
      setSwipeDir('none')
      setDirectDocId(null)
      setPreferredShift(shift)
      if (!activeDay) return
      const slot = activeDay.shifts.find(entry => entry.shift === shift)
      showToast(activeDay.date, shift, Boolean(slot?.document))
    },
    [activeDay, showToast],
  )

  // Deslizar de lado cambia al día anterior/siguiente que tenga informe en el mes
  const stepDayBySwipe = useCallback(
    (direction: 'older' | 'newer') => {
      const withReports = rows.filter(row => row.shifts.some(slot => slot.document !== null))
      if (withReports.length === 0 || !effectiveDate) return
      const currentIdx = withReports.findIndex(row => row.date === effectiveDate)
      // `rows` va del más nuevo (índice 0) al más viejo (último índice)
      const delta = direction === 'older' ? 1 : -1
      const targetIdx =
        currentIdx < 0
          ? 0
          : Math.max(0, Math.min(withReports.length - 1, currentIdx + delta))
      const target = withReports[targetIdx]
      if (!target) return
      if (target.date === effectiveDate) {
        hapticSelection()
        const edge =
          direction === 'older'
            ? isEn
              ? 'First report of the month'
              : 'Primer informe del mes'
            : isEn
              ? 'Latest report of the month'
              : 'Último informe del mes'
        toastSeq.current += 1
        setToast({ id: toastSeq.current, dateLabel: toastDateLabel(target.date, lang), shiftLabel: edge, shift: activeShift })
        return
      }
      pickDate(target.date, direction)
    },
    [rows, effectiveDate, activeShift, pickDate, isEn, lang],
  )

  const stepRef = useRef(stepDayBySwipe)
  useEffect(() => {
    stepRef.current = stepDayBySwipe
  }, [stepDayBySwipe])

  // Gesto horizontal suave sobre el cuerpo del informe sin interferir con el scroll vertical
  const dragX = useRef(new Animated.Value(0)).current
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          Math.abs(gesture.dx) > 22 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
        onPanResponderMove: (_event, gesture) => {
          const clamped = Math.max(-36, Math.min(36, gesture.dx * 0.35))
          dragX.setValue(clamped)
        },
        onPanResponderRelease: (_event, gesture) => {
          Animated.spring(dragX, { toValue: 0, useNativeDriver: true, speed: 24, bounciness: 6 }).start()
          if (gesture.dx < -52) stepRef.current('older')
          else if (gesture.dx > 52) stepRef.current('newer')
        },
        onPanResponderTerminate: () => {
          Animated.spring(dragX, { toValue: 0, useNativeDriver: true, speed: 24, bounciness: 6 }).start()
        },
      }),
    [dragX],
  )

  const selectLocal = (id: string) => {
    setChosenLocalId(id)
    setChosenDate(null)
    setPreferredShift(null)
    setDirectDocId(null)
    setActiveSection(null)
    setLocalModalOpen(false)
  }

  const selectMonth = (next: string) => {
    setMonth(next)
    setChosenDate(null)
    setDirectDocId(null)
    setActiveSection(null)
    setMonthModalOpen(false)
  }

  const hasDualToggle = useMemo(() => {
    if (!activeDay) return expected.includes('day') && expected.includes('night')
    return activeDay.shifts.some(slot => slot.shift === 'day') || activeDay.shifts.some(slot => slot.shift === 'night')
  }, [activeDay, expected])

  const dayAvailable = Boolean(activeDay?.shifts.find(slot => slot.shift === 'day')?.document)
  const nightAvailable = Boolean(activeDay?.shifts.find(slot => slot.shift === 'night')?.document)

  if (!available) {
    return (
      <View style={[styles.container, { backgroundColor: palette.page }]}>
        {establishments.status === 'failed' ? (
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
        )}
      </View>
    )
  }

  if (items.length === 0 || !establishment) {
    return (
      <View style={[styles.container, { backgroundColor: palette.page }]}>
        <View style={[styles.emptyCard, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
          <Text style={[styles.emptyTitle, { color: palette.text }]}>
            {isEn ? 'Your account has no locations yet' : 'Tu cuenta aún no tiene establecimientos'}
          </Text>
          <Text style={[styles.emptyDesc, { color: palette.muted }]}>
            {isEn
              ? 'Once your Jarvis365 contact links them, shift reports will appear here.'
              : 'Cuando tu contacto de Jarvis365 los asocie a la cuenta, aquí verás los reportes de cada turno.'}
          </Text>
        </View>
      </View>
    )
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.page }]}>
      {/* Fila 1: Local + Mes en una sola línea compacta */}
      <View style={styles.topControls}>
        <Pressable
          accessibilityRole='button'
          onPress={() => setLocalModalOpen(true)}
          style={[styles.localPill, { backgroundColor: palette.surface, borderColor: palette.line }]}
        >
          <SymbolView name={{ ios: 'storefront', android: 'storefront', web: 'storefront' }} tintColor={palette.tint} size={15} />
          <Text style={[styles.localName, { color: palette.text }]} numberOfLines={1}>
            {establishment.name}
          </Text>
          <SymbolView name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} tintColor={palette.muted} size={15} />
        </Pressable>

        <Pressable
          accessibilityRole='button'
          onPress={() => setMonthModalOpen(true)}
          style={[styles.monthPill, { backgroundColor: palette.surface, borderColor: palette.line }]}
        >
          <Text style={[styles.monthPillText, { color: palette.text }]}>{shortMonthLabel(month, lang)}</Text>
          <SymbolView name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} tintColor={palette.muted} size={14} />
        </Pressable>
      </View>

      {/* Fila 2: Tira compacta de días + Toggle ☀ Día / ☾ Noche fijo a la derecha */}
      {listLoad.status === 'ready' && rows.length > 0 ? (
        <View style={[styles.stripBar, { borderBottomColor: palette.line }]}>
          <DayStrip rows={rows} selectedDate={effectiveDate} onSelect={pickDate} />

          {hasDualToggle ? (
            <View style={[styles.shiftToggleCol, { borderLeftColor: palette.line }]}>
              <Pressable
                accessibilityRole='button'
                disabled={!dayAvailable}
                onPress={() => pickShift('day')}
                style={[
                  styles.shiftMiniBtn,
                  activeShift === 'day' && dayAvailable
                    ? { backgroundColor: '#29c50c' }
                    : { backgroundColor: palette.ctl, opacity: dayAvailable ? 1 : 0.35 },
                ]}
              >
                <SymbolView
                  name={{ ios: 'sun.max.fill', android: 'light_mode', web: 'light_mode' }}
                  tintColor={activeShift === 'day' && dayAvailable ? '#2f2a1e' : palette.muted}
                  size={11}
                />
                <Text
                  style={[
                    styles.shiftMiniText,
                    { color: activeShift === 'day' && dayAvailable ? '#2f2a1e' : palette.muted },
                  ]}
                >
                  {isEn ? 'Day' : 'Día'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole='button'
                disabled={!nightAvailable}
                onPress={() => pickShift('night')}
                style={[
                  styles.shiftMiniBtn,
                  activeShift === 'night' && nightAvailable
                    ? { backgroundColor: '#29c50c' }
                    : { backgroundColor: palette.ctl, opacity: nightAvailable ? 1 : 0.35 },
                ]}
              >
                <SymbolView
                  name={{ ios: 'moon.fill', android: 'dark_mode', web: 'dark_mode' }}
                  tintColor={activeShift === 'night' && nightAvailable ? '#2f2a1e' : palette.muted}
                  size={11}
                />
                <Text
                  style={[
                    styles.shiftMiniText,
                    { color: activeShift === 'night' && nightAvailable ? '#2f2a1e' : palette.muted },
                  ]}
                >
                  {isEn ? 'Night' : 'Noche'}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Cuerpo del informe con gesto de deslizamiento lateral para cambiar de fecha */}
      <Animated.View style={[styles.swipeBody, { transform: [{ translateX: dragX }] }]} {...panResponder.panHandlers}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          scrollEventThrottle={100}
          onScroll={event => {
            if (activeSection !== null || noveltyLimit >= totalNovelties) return
            const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent
            if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 260) {
              setNoveltyLimit(prev => Math.min(totalNovelties, prev + 3))
            }
          }}
        >
          {listLoad.status === 'loading' ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={palette.tint} />
              <Text style={[styles.mutedText, { color: palette.muted }]}>
                {isEn
                  ? `Loading reports for ${shortMonthLabel(month, lang)}…`
                  : `Buscando reportes de ${shortMonthLabel(month, lang)}…`}
              </Text>
            </View>
          ) : listLoad.status === 'failed' ? (
            <View style={[styles.errorCard, { backgroundColor: palette.dangerBg }]}>
              <Text style={[styles.errorText, { color: palette.danger }]}>{failureMessage(listLoad.failure)}</Text>
              <Pressable onPress={listLoad.retry} style={[styles.retryBtn, { backgroundColor: palette.surface, borderColor: palette.ring }]}>
                <Text style={[styles.retryText, { color: palette.text }]}>{isEn ? 'Retry' : 'Reintentar'}</Text>
              </Pressable>
            </View>
          ) : !activeDocId ? (
            <View style={[styles.emptyCard, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
              <Text style={[styles.emptyTitle, { color: palette.text }]}>
                {isEn ? 'No report delivered for this day' : 'No hay informe entregado ese día'}
              </Text>
              <Text style={[styles.emptyDesc, { color: palette.muted }]}>
                {isEn
                  ? 'Swipe sideways or pick a day with a green dot above.'
                  : 'Desliza de lado o elige un día con punto verde arriba.'}
              </Text>
            </View>
          ) : docLoad.status === 'loading' ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={palette.tint} />
              <Text style={[styles.mutedText, { color: palette.muted }]}>
                {isEn ? 'Loading report sheets…' : 'Cargando las hojas del informe…'}
              </Text>
            </View>
          ) : docLoad.status === 'failed' || !docLoad.data ? (
            <View style={[styles.errorCard, { backgroundColor: palette.dangerBg }]}>
              <Text style={[styles.errorText, { color: palette.danger }]}>{failureMessage(docLoad.failure)}</Text>
              <Pressable onPress={docLoad.retry} style={[styles.retryBtn, { backgroundColor: palette.surface, borderColor: palette.ring }]}>
                <Text style={[styles.retryText, { color: palette.text }]}>{isEn ? 'Retry' : 'Reintentar'}</Text>
              </Pressable>
            </View>
          ) : (
            <Reanimated.View
              key={activeDocId}
              entering={
                swipeDir === 'older'
                  ? FadeInRight.duration(220)
                  : swipeDir === 'newer'
                    ? FadeInLeft.duration(220)
                    : FadeIn.duration(180)
              }
            >
              <ShiftReportReader
                sheets={sheets}
                establishmentName={establishment.name}
                activeSection={activeSection}
                noveltyLimit={noveltyLimit}
              />
            </Reanimated.View>
          )}
        </ScrollView>
      </Animated.View>

      {/* Botón flotante de secciones (reemplaza la fila fija de chips de arriba) */}
      {sectionCounts.length > 1 ? (
        <View style={styles.fabWrap}>
          <PressScale
            accessibilityRole='button'
            onPress={() => {
              hapticLight()
              setSectionsOpen(true)
            }}
            style={[
              styles.fab,
              {
                backgroundColor: palette.surface,
                borderColor: activeSection ? '#29c50c' : palette.ring,
              },
            ]}
          >
            <SymbolView
              name={{ ios: 'line.3.horizontal', android: 'menu', web: 'menu' }}
              tintColor={activeSection ? palette.tint : palette.text}
              size={15}
            />
            <Text style={[styles.fabText, { color: palette.text }]}>
              {activeSection ? sectionLabels[activeSection] : isEn ? 'Sections' : 'Secciones'}
            </Text>
          </PressScale>
        </View>
      ) : null}

      {/* Aviso centrado en pantalla al cambiar de fecha o turno */}
      <DateShiftToast notice={toast} />

      <EstablishmentModal
        visible={localModalOpen}
        establishments={items}
        selectedId={establishment._id}
        onSelect={selectLocal}
        onClose={() => setLocalModalOpen(false)}
      />

      <MonthPickerModal
        visible={monthModalOpen}
        selectedMonth={month}
        maxMonth={currentMonth}
        onSelect={selectMonth}
        onClose={() => setMonthModalOpen(false)}
      />

      <SectionsSheetModal
        visible={sectionsOpen}
        totalCount={sheets.length}
        sections={sectionCounts}
        activeSection={activeSection}
        onSelect={section => {
          setActiveSection(section)
          setSectionsOpen(false)
        }}
        onClose={() => setSectionsOpen(false)}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  topControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  localPill: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  localName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  monthPill: {
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  monthPillText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  stripBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  shiftToggleCol: {
    borderLeftWidth: 1,
    paddingLeft: 8,
    gap: 4,
  },
  shiftMiniBtn: {
    height: 24,
    minWidth: 66,
    borderRadius: 7,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  shiftMiniText: {
    fontSize: 11,
    fontWeight: '800',
  },
  swipeBody: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 10,
    paddingBottom: 76,
  },
  fabWrap: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    zIndex: 20,
  },
  fab: {
    height: 40,
    borderRadius: 999,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  fabText: {
    fontSize: 13,
    fontWeight: '700',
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
    marginTop: 10,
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
    marginTop: 10,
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
