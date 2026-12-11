import { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native'
import Reanimated, { FadeIn } from 'react-native-reanimated'
import { SymbolView } from 'expo-symbols'
import type { FloorPlan } from '@/ajax/tables.ajax'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { chooseBestLayout, layoutOf, packedLayouts, resolveFlexibleStage, turnPlan } from '../hook/planLayout'
import { EMPTY_DAY, isTable, phaseOf, tableKey, type LastTouch, type TableCycle, type TableDay, type TablePhase } from '../hook/tableActivity'

/*  EL CROQUIS, VISTO DESDE ARRIBA (React Native)
 *
 *  Replica FloorPlanStage.tsx de insights365:
 *  - Encaja todo el croquis en el recuadro sin deformarlo; en vertical lo gira o reparte sus zonas (autoLayout) para
 *    que las mesas salgan lo más grandes posible.
 *  - Escala directamente las coordenadas de cada pieza (sin transform: scale) para que el texto sea nítido y las
 *    pulsaciones sobre cada mesa acierten con precisión en iOS, Android y web.
 *  - Colores por fase:
 *      espera   → titila verde ↔ blanco/crema
 *      ocupada  → verde (#29c50c)
 *      servida  → amarillo (#e9b949) con icono de plato servido
 *      limpieza → titila amarillo ↔ blanco/crema con icono de escoba
 *      libre    → blanco en claro / crema #efe7d4 en oscuro
 *  - Las mesas ocupadas que ya tienen toque de gerente llevan un aro verde que respira detrás; la esquina superior
 *    derecha muestra las rotaciones de hoy.
 */

export type PhaseFilter = 'all' | 'espera' | 'ocupada' | 'servida' | 'limpieza' | 'toque'

type FloorPlanStageProps = {
  plan: FloorPlan
  byTable: Map<string, TableDay>
  cycles: Map<string, TableCycle>
  zone: string | null
  phaseFilter?: PhaseFilter
  selected: string | null
  onSelect: (key: string) => void
  lastTouch: LastTouch | null
}

const GREEN_BG = '#29c50c'
const GREEN_INK = '#0d2a06'
const YELLOW_BG = '#e9b949'
const YELLOW_INK = '#2b2418'

export default function FloorPlanStage({
  plan,
  byTable,
  cycles,
  zone,
  phaseFilter = 'all',
  selected,
  onSelect,
  lastTouch,
}: FloorPlanStageProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const [size, setSize] = useState({ width: 0, height: 0 })

  // Ciclos compartidos: titileo (1,2 s), respiración de toques y onda radar en espera 1.ª atención
  const blink = useRef(new Animated.Value(0)).current
  const aura = useRef(new Animated.Value(0)).current
  const radar = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const blinkLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(450),
        Animated.timing(blink, { toValue: 1, duration: 150, useNativeDriver: false }),
        Animated.delay(450),
        Animated.timing(blink, { toValue: 0, duration: 150, useNativeDriver: false }),
      ]),
    )
    const auraLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(aura, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(aura, { toValue: 0, duration: 1100, useNativeDriver: true }),
      ]),
    )
    const radarLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(radar, { toValue: 1, duration: 1350, useNativeDriver: true }),
        Animated.timing(radar, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    )
    blinkLoop.start()
    auraLoop.start()
    radarLoop.start()
    return () => {
      blinkLoop.stop()
      auraLoop.stop()
      radarLoop.stop()
    }
  }, [blink, aura, radar])

  const upright = useMemo(() => layoutOf(plan), [plan])
  const turned = useMemo(() => layoutOf(turnPlan(plan)), [plan])
  const packed = useMemo(() => packedLayouts(plan), [plan])

  const pad = 10
  const innerWidth = Math.max(0, size.width - pad * 2)
  const innerHeight = Math.max(0, size.height - pad * 2)

  const { layout: chosen, scale } = useMemo(
    () => chooseBestLayout(upright, turned, packed, innerWidth, innerHeight),
    [upright, turned, packed, innerWidth, innerHeight],
  )

  const { plan: drawn, bounds, width, height } = chosen
  const originX = pad + (innerWidth - width * scale) / 2 - (bounds.x0 - 8) * scale
  const originY = pad + (innerHeight - height * scale) / 2 - (bounds.y0 - 8) * scale

  // Separa mesas amontonadas y reajusta las placas de zona dentro del escenario disponible
  const flexible = useMemo(
    () =>
      scale > 0
        ? resolveFlexibleStage(chosen, scale, originX, originY, size.width, size.height, isTable)
        : { rects: new Map(), plates: [] },
    [chosen, scale, originX, originY, size.width, size.height],
  )

  const freeBg = scheme === 'dark' ? '#efe7d4' : '#ffffff'
  const freeInk = scheme === 'dark' ? '#3a342a' : palette.text

  const greenBlinkBg = blink.interpolate({ inputRange: [0, 1], outputRange: [GREEN_BG, freeBg] })
  const yellowBlinkBg = blink.interpolate({ inputRange: [0, 1], outputRange: [YELLOW_BG, freeBg] })
  const auraOpacity = aura.interpolate({ inputRange: [0, 1], outputRange: [0.32, 0.85] })
  const auraScale = aura.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] })
  const radarScale = radar.interpolate({ inputRange: [0, 1], outputRange: [1, 1.48] })
  const radarOpacity = radar.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0.8, 0.1, 0] })

  const matchesPhaseFilter = (phase: TablePhase, touched: boolean) => {
    if (phaseFilter === 'all') return true
    if (phaseFilter === 'toque') return touched
    return phase === phaseFilter
  }

  const phaseBg = (phase: TablePhase) => {
    if (phase === 'espera') return greenBlinkBg
    if (phase === 'limpieza') return yellowBlinkBg
    if (phase === 'ocupada') return GREEN_BG
    if (phase === 'servida') return YELLOW_BG
    return freeBg
  }

  const phaseInk = (phase: TablePhase) => {
    if (phase === 'espera' || phase === 'ocupada') return GREEN_INK
    if (phase === 'servida' || phase === 'limpieza') return YELLOW_INK
    return freeInk
  }

  return (
    <View
      style={styles.stage}
      onLayout={event => {
        const next = event.nativeEvent.layout
        if (Math.abs(next.width - size.width) > 1 || Math.abs(next.height - size.height) > 1) {
          setSize({ width: next.width, height: next.height })
        }
      }}
    >
      {scale > 0 ? (
        <Reanimated.View key={plan.establishment} entering={FadeIn.duration(220)} style={StyleSheet.absoluteFill}>
          {/* Placas de zona y sus nombres */}
          {flexible.plates.map(plate => {
            const active = zone === plate.id
            const labelSize = Math.max(9, Math.min(13, Math.round(28 * scale)))
            return (
              <View key={plate.id} pointerEvents='none'>
                <View
                  style={[
                    styles.plate,
                    {
                      left: plate.left,
                      top: plate.top,
                      width: plate.width,
                      height: plate.height,
                      borderRadius: Math.max(6, Math.round(14 * scale)),
                      borderColor: active ? '#29c50c' : palette.line,
                      backgroundColor: active
                        ? 'rgba(41, 197, 12, 0.08)'
                        : scheme === 'dark'
                          ? 'rgba(245, 240, 227, 0.04)'
                          : 'rgba(47, 42, 30, 0.03)',
                    },
                  ]}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.plateLabel,
                    {
                      left: plate.left + 2,
                      top: plate.top - labelSize - 5,
                      fontSize: labelSize,
                      color: active ? palette.liveText : palette.muted,
                    },
                  ]}
                >
                  {plate.label.toUpperCase()}
                </Text>
              </View>
            )
          })}

          {/* Onda radar detrás de las mesas en espera de 1.ª atención */}
          {drawn.piezas.map(piece => {
            if (!isTable(piece)) return null
            const rect = flexible.rects.get(piece.id)
            if (!rect) return null
            const key = tableKey(piece.label)
            const cycle = cycles.get(key)
            const phase = phaseOf(cycle?.current ? cycle.rotation : null)
            const touched = Boolean(cycle?.current && phase !== 'libre' && (cycle.rotation.touch?.length ?? 0) > 0)
            if (phase !== 'espera' || (zone !== null && piece.zona !== zone) || !matchesPhaseFilter(phase, touched)) {
              return null
            }
            const padRadar = 2
            const radius = piece.kind === 'redonda' ? 999 : Math.max(6, Math.round(10 * scale))
            return (
              <Animated.View
                key={`radar-${piece.id}`}
                pointerEvents='none'
                style={[
                  styles.radarRing,
                  {
                    left: rect.left - padRadar,
                    top: rect.top - padRadar,
                    width: rect.width + padRadar * 2,
                    height: rect.height + padRadar * 2,
                    borderRadius: radius,
                    opacity: radarOpacity,
                    transform: [{ scale: radarScale }],
                  },
                ]}
              />
            )
          })}

          {/* Aurora verde detrás de las mesas ocupadas que ya tienen toque de gerente */}
          {drawn.piezas.map(piece => {
            if (!isTable(piece)) return null
            const rect = flexible.rects.get(piece.id)
            if (!rect) return null
            const key = tableKey(piece.label)
            const cycle = cycles.get(key)
            const phase = phaseOf(cycle?.current ? cycle.rotation : null)
            const touched = Boolean(cycle?.current && phase !== 'libre' && (cycle.rotation.touch?.length ?? 0) > 0)
            if (!touched || (zone !== null && piece.zona !== zone) || !matchesPhaseFilter(phase, touched)) return null
            const padAura = 3
            const radius = piece.kind === 'redonda' ? 999 : Math.max(6, Math.round(12 * scale))
            return (
              <Animated.View
                key={`aura-${piece.id}`}
                pointerEvents='none'
                style={[
                  styles.aura,
                  {
                    left: rect.left - padAura,
                    top: rect.top - padAura,
                    width: rect.width + padAura * 2,
                    height: rect.height + padAura * 2,
                    borderRadius: radius,
                    opacity: auraOpacity,
                    transform: [{ scale: auraScale }],
                  },
                ]}
              />
            )
          })}

          {/* Piezas: muebles y mesas */}
          {drawn.piezas.map(piece => {
            const rect = flexible.rects.get(piece.id)
            if (!rect) return null
            const radius = piece.kind === 'redonda' ? 999 : Math.max(4, Math.round(6 * scale))

            if (!isTable(piece)) {
              const furnLabel = String(piece.label ?? '').trim().toUpperCase()
              const isVertical = rect.height > rect.width * 1.4
              const span = Math.max(16, (isVertical ? rect.height : rect.width) - 4)
              const cross = Math.max(12, (isVertical ? rect.width : rect.height) - 2)
              const furnFontSize = Math.max(
                7.5,
                Math.min(11, Math.floor(Math.min(cross * 0.65, span / Math.max(1, furnLabel.length * 0.68)) * 2) / 2),
              )
              return (
                <View
                  key={piece.id}
                  pointerEvents='none'
                  style={[
                    styles.furniture,
                    {
                      left: rect.left,
                      top: rect.top,
                      width: rect.width,
                      height: rect.height,
                      borderRadius: radius,
                      backgroundColor: palette.line,
                    },
                  ]}
                >
                  {furnLabel.length > 0 ? (
                    <View
                      style={{
                        position: 'absolute',
                        left: (rect.width - span) / 2,
                        top: (rect.height - cross) / 2,
                        width: span,
                        height: cross,
                        alignItems: 'center',
                        justifyContent: 'center',
                        transform: isVertical ? [{ rotate: '-90deg' }] : undefined,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        ellipsizeMode='clip'
                        style={[
                          styles.furnitureLabel,
                          {
                            color: palette.muted,
                            fontSize: furnFontSize,
                            textAlign: 'center',
                          },
                        ]}
                      >
                        {furnLabel}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )
            }

            const key = tableKey(piece.label)
            const day = byTable.get(key) ?? EMPTY_DAY
            const cycle = cycles.get(key) ?? null
            const phase = phaseOf(cycle?.current ? cycle.rotation : null)
            const touched = Boolean(cycle?.current && phase !== 'libre' && (cycle.rotation.touch?.length ?? 0) > 0)
            const inZone = zone === null || piece.zona === zone
            const spotlight = inZone && matchesPhaseFilter(phase, touched)
            const isSelected = selected === key
            const isLastTouched = Boolean(lastTouch?.occupied && lastTouch.key === key && spotlight)
            const labelText = String(piece.label ?? '').trim()
            const maxByWidth = (rect.width - 4) / Math.max(1, labelText.length * 0.62)
            const maxByHeight = rect.height * 0.68
            const minFont = labelText.length > 5 ? 7 : 8
            const fontSize = Math.max(minFont, Math.min(13.5, Math.floor(Math.min(maxByWidth, maxByHeight) * 2) / 2))
            const badgeSize = Math.max(14, Math.min(18, Math.round(24 * scale)))

            return (
              <Pressable
                key={piece.id}
                accessibilityRole='button'
                accessibilityLabel={`Mesa ${labelText}, rotaciones hoy: ${day.rotations}`}
                onPress={() => onSelect(key)}
                style={[
                  styles.tablePress,
                  {
                    left: rect.left,
                    top: rect.top,
                    width: rect.width,
                    height: rect.height,
                    opacity: spotlight ? 1 : 0.16,
                    zIndex: isSelected ? 12 : 1,
                    transform: isSelected ? [{ scale: 1.07 }] : undefined,
                  },
                ]}
              >
                <Animated.View
                  style={[
                    styles.tableBox,
                    {
                      borderRadius: radius,
                      backgroundColor: phaseBg(phase),
                      borderColor: isSelected
                        ? palette.text
                        : phase === 'libre' && scheme === 'light'
                          ? palette.ring
                          : 'transparent',
                      borderWidth: isSelected ? 2.5 : phase === 'libre' && scheme === 'light' ? 1.5 : 0,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                    ellipsizeMode='clip'
                    style={[styles.tableLabel, { color: phaseInk(phase), fontSize }]}
                  >
                    {labelText}
                  </Text>
                </Animated.View>

                {/* Escoba (por limpiar) o plato (por irse) */}
                {(phase === 'limpieza' || phase === 'servida') && spotlight ? (
                  <View
                    pointerEvents='none'
                    style={[
                      styles.cornerLeftBadge,
                      { width: badgeSize, height: badgeSize, borderRadius: badgeSize / 2 },
                    ]}
                  >
                    <SymbolView
                      name={
                        phase === 'limpieza'
                          ? { ios: 'sparkles', android: 'cleaning_services', web: 'cleaning_services' }
                          : { ios: 'fork.knife', android: 'room_service', web: 'room_service' }
                      }
                      tintColor='#f0c95c'
                      size={Math.max(9, badgeSize - 6)}
                    />
                  </View>
                ) : null}

                {/* Indicador del gerente en la última mesa tocada */}
                {isLastTouched ? (
                  <View
                    pointerEvents='none'
                    style={[
                      styles.managerBadge,
                      { width: badgeSize, height: badgeSize, borderRadius: badgeSize / 2 },
                    ]}
                  >
                    <SymbolView
                      name={{ ios: 'person.fill', android: 'person', web: 'person' }}
                      tintColor='#ffffff'
                      size={Math.max(9, badgeSize - 6)}
                    />
                  </View>
                ) : null}

                {/* Rotaciones de hoy en la esquina superior derecha */}
                {day.rotations > 0 && spotlight ? (
                  <View
                    pointerEvents='none'
                    style={[
                      styles.countBadge,
                      {
                        minWidth: badgeSize,
                        height: badgeSize,
                        borderRadius: badgeSize / 2,
                        backgroundColor: palette.text,
                        borderColor: palette.stageBg,
                      },
                    ]}
                  >
                    <Text style={[styles.countText, { color: palette.page, fontSize: Math.max(9, badgeSize - 6) }]}>
                      {day.rotations}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            )
          })}
        </Reanimated.View>
      ) : null}

      {/* Pastilla discreta abajo si hay último toque de gerente activo en este croquis */}
      {lastTouch?.occupied ? (
        <View
          pointerEvents='none'
          style={[styles.lastTouchPill, { backgroundColor: palette.surface, borderColor: palette.line }]}
        >
          <SymbolView name={{ ios: 'person.fill', android: 'person', web: 'person' }} tintColor={palette.liveText} size={12} />
          <Text style={[styles.lastTouchText, { color: palette.text }]} numberOfLines={1}>
            Último toque: Mesa {lastTouch.table} · {lastTouch.name || 'Gerente'} · {lastTouch.hour}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  plate: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  plateLabel: {
    position: 'absolute',
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  aura: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#29c50c',
    backgroundColor: 'rgba(41, 197, 12, 0.22)',
  },
  radarRing: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#29c50c',
  },
  furniture: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  furnitureLabel: {
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  tablePress: {
    position: 'absolute',
  },
  tableBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 1,
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.24,
    shadowRadius: 1,
    elevation: 2,
  },
  tableLabel: {
    fontWeight: '800',
    textAlign: 'center',
  },
  cornerLeftBadge: {
    position: 'absolute',
    bottom: -5,
    left: -5,
    backgroundColor: '#2b2418',
    borderWidth: 1.5,
    borderColor: '#e9b949',
    alignItems: 'center',
    justifyContent: 'center',
  },
  managerBadge: {
    position: 'absolute',
    top: -5,
    left: -5,
    backgroundColor: '#177406',
    borderWidth: 1.5,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    borderWidth: 1.5,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  lastTouchPill: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: '92%',
  },
  lastTouchText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
})
