import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SymbolView } from 'expo-symbols'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { minutesBetween, shortHour, type TableCycle, type TableDay, type TablePhase } from '../hook/tableActivity'

/*  LA TARJETA DE UNA MESA (hoja modal al pulsar una mesa del croquis)
 *
 *  Replica RotationCard.tsx de insights365 adaptado al móvil:
 *  Ocupa, Primera atención (+ min), Toques de gerente, Toma de orden y entrega, Desocupa, Limpieza (+ min), y abajo el
 *  resumen del día de la mesa.
 */

type RotationCardModalProps = {
  visible: boolean
  label: string
  zone: string
  phase: TablePhase
  cycle: TableCycle | null
  day: TableDay
  onClose: () => void
}

const PHASE_LABEL: Record<TablePhase, string> = {
  espera: 'Espera 1.ª atención',
  ocupada: 'Ocupada',
  servida: 'Por irse',
  limpieza: 'Por limpiar',
  libre: 'Libre',
}

function StepRow({
  title,
  hour,
  after,
  pending,
  isLast,
  children,
}: {
  title: string
  hour?: string
  after?: string | null
  pending: boolean
  isLast?: boolean
  children?: React.ReactNode
}) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]

  return (
    <View style={[styles.stepRow, !isLast && styles.stepGap]}>
      <View style={styles.stepRail}>
        {!isLast ? <View style={[styles.stepLine, { backgroundColor: palette.line }]} /> : null}
        <View
          style={[
            styles.stepDot,
            pending
              ? { backgroundColor: palette.surface, borderColor: palette.ring, borderWidth: 2 }
              : { backgroundColor: palette.text },
          ]}
        />
      </View>
      <View style={styles.stepBody}>
        <View style={styles.stepHeader}>
          <Text style={[styles.stepTitle, { color: pending ? palette.muted : palette.text }]}>{title}</Text>
          {hour !== undefined ? (
            <View style={styles.hourGroup}>
              <Text style={[styles.stepHour, { color: pending ? palette.muted : palette.text, fontWeight: pending ? '400' : '700' }]}>
                {hour}
              </Text>
              {after ? <Text style={[styles.stepAfter, { color: palette.muted }]}>{after}</Text> : null}
            </View>
          ) : null}
        </View>
        {children}
      </View>
    </View>
  )
}

export default function RotationCardModal({ visible, label, zone, phase, cycle, day, onClose }: RotationCardModalProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const insets = useSafeAreaInsets()
  const rotation = cycle?.rotation ?? null
  const hourOr = (value: string | undefined) => shortHour(value) || 'pendiente'
  const after = (from?: string, to?: string) => {
    const minutes = minutesBetween(from, to)
    return minutes === null ? null : `+${minutes} min`
  }
  const orders = (rotation?.process ?? []).filter(process => process.orderTaking)
  const touches = rotation?.touch ?? []

  const isGreen = phase === 'espera' || phase === 'ocupada'
  const isYellow = phase === 'servida' || phase === 'limpieza'
  const chipBg = isGreen
    ? 'rgba(41, 197, 12, 0.16)'
    : isYellow
      ? 'rgba(233, 185, 73, 0.22)'
      : palette.ctl
  const chipInk = isGreen
    ? scheme === 'dark'
      ? '#a8e598'
      : '#177406'
    : isYellow
      ? scheme === 'dark'
        ? '#f0c95c'
        : '#7a5a00'
      : palette.muted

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
            <View style={styles.headerTitle}>
              <Text style={[styles.title, { color: palette.text }]}>
                Mesa {label}
                {zone ? <Text style={{ color: palette.muted, fontWeight: '500' }}> · {zone}</Text> : null}
              </Text>
              <View style={[styles.phaseChip, { backgroundColor: chipBg }]}>
                <Text style={[styles.phaseChipText, { color: chipInk }]}>{PHASE_LABEL[phase]}</Text>
              </View>
            </View>
            <Pressable accessibilityRole='button' accessibilityLabel='Cerrar' onPress={onClose} style={styles.closeBtn}>
              <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={palette.muted} size={18} />
            </Pressable>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            {rotation ? (
              <>
                <Text style={[styles.subtitle, { color: palette.muted }]}>
                  {cycle?.current ? 'Rotación en curso' : 'Última rotación de hoy (guardada)'}
                </Text>

                <View style={styles.timeline}>
                  <StepRow title='Ocupa' hour={hourOr(rotation.hourOccupies)} pending={!rotation.hourOccupies} />
                  <StepRow
                    title='Primera atención'
                    hour={hourOr(rotation.hourFirstAttention)}
                    after={after(rotation.hourOccupies, rotation.hourFirstAttention)}
                    pending={!rotation.hourFirstAttention}
                  />
                  <StepRow title='Toques de gerente' pending={touches.length === 0}>
                    {touches.length > 0 ? (
                      <View style={styles.touchesWrap}>
                        {touches.map((touch, index) => (
                          <View
                            key={touch._id ?? `${index}-${touch.hourTouch}`}
                            style={[styles.touchPill, { backgroundColor: palette.ctl, borderColor: palette.line }]}
                          >
                            <Text style={[styles.touchText, { color: palette.text }]}>
                              <Text style={styles.touchName}>{touch.name || '—'}</Text> {shortHour(touch.hourTouch)}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : (
                      <Text style={[styles.mutedSmall, { color: palette.muted }]}>Sin toques</Text>
                    )}
                  </StepRow>
                  <StepRow title='Toma de orden y entrega' pending={orders.length === 0}>
                    {orders.length > 0 ? (
                      <View style={styles.ordersList}>
                        {orders.map((process, index) => (
                          <View key={process._id ?? `${index}-${process.orderTaking}`} style={styles.orderRow}>
                            <Text style={[styles.orderDish, { color: palette.text }]} numberOfLines={1}>
                              {process.dishType || 'Pedido'}
                            </Text>
                            <Text style={[styles.orderTimes, { color: palette.text }]}>
                              {shortHour(process.orderTaking)}{' '}
                              <Text style={{ color: palette.muted }}>→</Text>{' '}
                              {process.dishDelivery ? (
                                shortHour(process.dishDelivery)
                              ) : (
                                <Text style={{ color: palette.muted }}>pendiente</Text>
                              )}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : (
                      <Text style={[styles.mutedSmall, { color: palette.muted }]}>Sin pedidos</Text>
                    )}
                  </StepRow>
                  <StepRow title='Desocupa' hour={hourOr(rotation.breakUp)} pending={!rotation.breakUp} />
                  <StepRow
                    title='Limpieza'
                    hour={hourOr(rotation.tableCleaning)}
                    after={after(rotation.breakUp, rotation.tableCleaning)}
                    pending={!rotation.tableCleaning}
                    isLast
                  />
                </View>
              </>
            ) : (
              <Text style={[styles.noneToday, { color: palette.muted }]}>Hoy todavía no tuvo rotaciones.</Text>
            )}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: palette.line }]}>
            <Text style={[styles.footerText, { color: palette.muted }]}>
              Hoy · rotaciones: {day.rotations} · primeros toques: {day.firsts} · otros: {day.others}
            </Text>
          </View>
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
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: '80%',
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTitle: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  phaseChip: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  phaseChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    marginTop: 10,
  },
  scrollContent: {
    paddingBottom: 12,
  },
  subtitle: {
    fontSize: 12.5,
    marginBottom: 12,
  },
  timeline: {
    paddingLeft: 2,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  stepGap: {
    paddingBottom: 12,
  },
  stepRail: {
    width: 18,
    alignItems: 'center',
  },
  stepLine: {
    position: 'absolute',
    top: 10,
    bottom: 0,
    width: 2,
  },
  stepDot: {
    marginTop: 4,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  stepBody: {
    flex: 1,
    paddingLeft: 8,
    gap: 4,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  stepTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  hourGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  stepHour: {
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  stepAfter: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  touchesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  touchPill: {
    borderRadius: 7,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  touchText: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  touchName: {
    fontWeight: '700',
  },
  ordersList: {
    gap: 4,
    marginTop: 2,
  },
  orderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  orderDish: {
    flex: 1,
    fontSize: 12.5,
  },
  orderTimes: {
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  mutedSmall: {
    fontSize: 12.5,
  },
  noneToday: {
    fontSize: 14,
    paddingVertical: 14,
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: 10,
  },
  footerText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
})
