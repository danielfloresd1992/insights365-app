import { useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { combine, formatMetric, METRICS, type MetricId, type Summary } from '../hook/weekData'

/*  VISTA «GLOBAL» (todos los locales activos en una semana, en ranking por indicador) */

const METRIC_LABEL: Record<MetricId, string> = {
  rotaciones: 'Rotaciones',
  pct1ra: '1.ª atención',
  pctLimpieza: 'Limpieza',
  procesos: 'Procesos',
  pctPrep: 'Preparación',
  devoluciones: 'Devoluciones',
}

export type GlobalRow = {
  id: string
  name: string
  franchise: string
  summary: Summary | null
}

export default function GlobalView({ rows }: { rows: GlobalRow[] }) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const [metricId, setMetricId] = useState<MetricId>('rotaciones')

  const metric = METRICS.find(entry => entry.id === metricId) ?? METRICS[0]
  const validSummaries = useMemo(
    () => rows.map(row => row.summary).filter((summary): summary is Summary => summary !== null),
    [rows],
  )
  const totalSummary = useMemo(() => (validSummaries.length > 0 ? combine(validSummaries) : null), [validSummaries])

  const ranked = useMemo(() => {
    return [...rows].sort((first, second) => {
      const valA = first.summary ? metric.value(first.summary) : null
      const valB = second.summary ? metric.value(second.summary) : null
      if (valA === null || valB === null) return valA === valB ? first.name.localeCompare(second.name, 'es') : valA === null ? 1 : -1
      return metric.better === 'higher' ? valB - valA : valA - valB
    })
  }, [rows, metric])

  const maxVal = useMemo(() => {
    const nums = ranked
      .map(row => (row.summary ? metric.value(row.summary) : null))
      .filter((val): val is number => val !== null && Number.isFinite(val))
    return Math.max(1, ...nums)
  }, [ranked, metric])

  return (
    <View style={styles.wrap}>
      <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {METRICS.map(entry => {
          const active = entry.id === metricId
          return (
            <Pressable
              key={entry.id}
              onPress={() => setMetricId(entry.id)}
              style={[
                styles.chip,
                active
                  ? { backgroundColor: '#29c50c', borderColor: '#29c50c' }
                  : { backgroundColor: palette.surface, borderColor: palette.ring },
              ]}
            >
              <Text style={[styles.chipText, { color: active ? '#2f2a1e' : palette.text }]}>{METRIC_LABEL[entry.id]}</Text>
            </Pressable>
          )
        })}
      </ScrollView>

      {totalSummary ? (
        <View style={[styles.totalCard, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
          <Text style={[styles.totalLabel, { color: palette.muted }]}>TODOS JUNTOS · {METRIC_LABEL[metricId].toUpperCase()}</Text>
          <Text style={[styles.totalValue, { color: palette.text }]}>
            {formatMetric(metric.value(totalSummary), metric.kind, 'es')}
          </Text>
          <Text style={[styles.totalHint, { color: palette.muted }]}>
            {metric.better === 'lower' ? 'Del mejor al peor: aquí menos es mejor.' : 'Del mayor al menor.'}
          </Text>
        </View>
      ) : null}

      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
        <Text style={[styles.cardTitle, { color: palette.text }]}>Locales · {METRIC_LABEL[metricId]}</Text>
        <View style={styles.list}>
          {ranked.map((row, index) => {
            const val = row.summary ? metric.value(row.summary) : null
            const widthPct = val !== null && maxVal > 0 ? Math.max(4, Math.round((val / maxVal) * 100)) : 0
            return (
              <View key={row.id} style={[styles.rankRow, { borderBottomColor: palette.line }]}>
                <View style={styles.rankTop}>
                  <Text style={[styles.rankPos, { color: index === 0 && val !== null ? palette.liveText : palette.muted }]}>
                    #{index + 1}
                  </Text>
                  <View style={styles.rankInfo}>
                    <Text style={[styles.rankName, { color: palette.text }]} numberOfLines={1}>
                      {row.name}
                    </Text>
                    {row.franchise ? (
                      <Text style={[styles.rankFranchise, { color: palette.muted }]} numberOfLines={1}>
                        {row.franchise}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[styles.rankVal, { color: palette.text }]}>
                    {formatMetric(val, metric.kind, 'es')}
                  </Text>
                </View>
                <View style={[styles.barTrack, { backgroundColor: palette.ctl }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${widthPct}%`,
                        backgroundColor: index === 0 && val !== null ? '#29c50c' : palette.muted,
                      },
                    ]}
                  />
                </View>
              </View>
            )
          })}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 14,
    gap: 10,
  },
  chips: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 2,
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
  totalCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 3,
  },
  totalLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  totalValue: {
    fontSize: 26,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  totalHint: {
    fontSize: 12.5,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  list: {
    gap: 8,
  },
  rankRow: {
    gap: 6,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rankTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rankPos: {
    width: 26,
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  rankInfo: {
    flex: 1,
  },
  rankName: {
    fontSize: 14,
    fontWeight: '700',
  },
  rankFranchise: {
    fontSize: 11.5,
  },
  rankVal: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
})
