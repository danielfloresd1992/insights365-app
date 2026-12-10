import { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native'
import { SymbolView } from 'expo-symbols'
import type { FloorPlan } from '@/ajax/tables.ajax'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { chooseBestLayout, layoutOf, packedLayouts, turnPlan } from '../hook/planLayout'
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

type FloorPlanStageProps = {
  plan: FloorPlan
  byTable: Map<string, TableDay>
  cycles: Map<string, TableCycle>
  zone: string | null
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
  selected,
  onSelect,
  lastTouch,
}: FloorPlanStageProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const [size, setSize] = useState({ width: 0, height: 0 })

  // Ciclo compartido de titileo (1,2 s, igual que .table-blink en insights365) y respiración de toques
  const blink = useRef(new Animated.Value(0)).current
  const aura = useRef(new Animated.Value(0)).current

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
    blinkLoop.start()
    auraLoop.start()
    return () => {
      blinkLoop.stop()
      auraLoop.stop()
    }
  }, [blink, aura])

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

  const { plan: drawn, plates, bounds, width, height } = chosen
  const originX = pad + (innerWidth - width * scale) / 2 - (bounds.x0 - 8) * scale
  const originY = pad + (innerHeight - height * scale) / 2 - (bounds.y0 - 8) * scale

  const freeBg = scheme === 'dark' ? '#efe7d4' : '#ffffff'
  const freeInk = scheme === 'dark' ? '#3a342a' : palette.text

  const greenBlinkBg = blink.interpolate({ inputRange: [0, 1], outputRange: [GREEN_BG, freeBg] })
  const yellowBlinkBg = blink.interpolate({ inputRange: [0, 1], outputRange: [YELLOW_BG, freeBg] })
  const auraOpacity = aura.interpolate({ inputRange: [0, 1], outputRange: [0.32, 0.85] })
  const auraScale = aura.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] })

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
        <View style={StyleSheet.absoluteFill}>
          {/* Placas de zona y sus nombres */}
          {plates.map(plate => {
            const active = zone === plate.id
            const plateLeft = originX + plate.x0 * scale
            const plateTop = originY + plate.y0 * scale
            const plateWidth = (plate.x1 - plate.x0) * scale
            const plateHeight = (plate.y1 - plate.y0) * scale
            const labelSize = Math.max(9, Math.min(13, Math.round(28 * scale)))
            return (
              <View key={plate.id} pointerEvents='none'>
                <View
                  style={[
                    styles.plate,
                    {
                      left: plateLeft,
                      top: plateTop,
                      width: plateWidth,
                      height: plateHeight,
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
                      left: plateLeft + 2,
                      top: plateTop - labelSize - 5,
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

          {/* Aurora verde detrás de las mesas ocupadas que ya tienen toque de gerente */}
          {drawn.piezas.map(piece => {
            if (!isTable(piece)) return null
            const key = tableKey(piece.label)
            const cycle = cycles.get(key)
            const touched = Boolean(cycle?.current && phaseOf(cycle.rotation) !== 'libre' && (cycle.rotation.touch?.length ?? 0) > 0)
            if (!touched || (zone !== null && piece.zona !== zone)) return null
            const boxWidth = piece.w * scale
            const boxHeight = piece.h * scale
            const padAura = Math.max(3, Math.round(5 * scale))
            const radius = piece.kind === 'redonda' ? 999 : Math.max(6, Math.round(12 * scale))
            return (
              <Animated.View
                key={`aura-${piece.id}`}
                pointerEvents='none'
                style={[
                  styles.aura,
                  {
                    left: originX + piece.x * scale - padAura,
                    top: originY + piece.y * scale - padAura,
                    width: boxWidth + padAura * 2,
                    height: boxHeight + padAura * 2,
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
            const boxLeft = originX + (piece.x + 3) * scale
            const boxTop = originY + (piece.y + 3) * scale
            const boxWidth = Math.max(12, (piece.w - 6) * scale)
            const boxHeight = Math.max(12, (piece.h - 6) * scale)
            const radius = piece.kind === 'redonda' ? 999 : Math.max(4, Math.round(6 * scale))

            if (!isTable(piece)) {
              return (
                <View
                  key={piece.id}
                  pointerEvents='none'
                  style={[
                    styles.furniture,
                    {
                      left: boxLeft,
                      top: boxTop,
                      width: boxWidth,
                      height: boxHeight,
                      borderRadius: radius,
                      backgroundColor: palette.line,
                    },
                  ]}
                >
                  {Math.min(piece.w, piece.h) >= 80 ? (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.furnitureLabel,
                        { color: palette.muted, fontSize: Math.max(8, Math.min(12, Math.round(24 * scale))) },
                      ]}
                    >
                      {piece.label.toUpperCase()}
                    </Text>
                  ) : null}
                </View>
              )
            }

            const key = tableKey(piece.label)
            const day = byTable.get(key) ?? EMPTY_DAY
            const cycle = cycles.get(key) ?? null
            const phase = phaseOf(cycle?.current ? cycle.rotation : null)
            const inZone = zone === null || piece.zona === zone
            const isSelected = selected === key
            const isLastTouched = Boolean(lastTouch?.occupied && lastTouch.key === key && inZone)
            const fontSize = Math.max(
              9,
              Math.min(14, Math.round((piece.label.length > 3 ? 16 : 21) * scale)),
            )
            const badgeSize = Math.max(14, Math.min(18, Math.round(24 * scale)))

            return (
              <Pressable
                key={piece.id}
                accessibilityRole='button'
                accessibilityLabel={`Mesa ${piece.label}, rotaciones hoy: ${day.rotations}`}
                onPress={() => onSelect(key)}
                style={[
                  styles.tablePress,
                  {
                    left: boxLeft,
                    top: boxTop,
                    width: boxWidth,
                    height: boxHeight,
                    opacity: inZone ? 1 : 0.28,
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
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tableLabel, { color: phaseInk(phase), fontSize }]}>
                    {piece.label}
                  </Text>
                </Animated.View>

                {/* Escoba (por limpiar) o plato (por irse) */}
                {(phase === 'limpieza' || phase === 'servida') && inZone ? (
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
                {day.rotations > 0 && inZone ? (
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
        </View>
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
    paddingHorizontal: 2,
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
