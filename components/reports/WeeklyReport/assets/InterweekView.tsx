import { useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { useLanguage } from '@/libs/i18n'
import { buildMatrix, changeBetween, sortRows, type LocalWeeks, type Sort } from '../hook/interweekMatrix'
import { combine, formatMetric, isoWeekOf, METRICS, trendOf, type MetricId, type Summary } from '../hook/weekData'

/*  VISTA «INTERSEMANAL» (las 4 semanas que terminan en la elegida)
 *
 *  Dos modos, igual que en insights365:
 *  - «Todos mis locales» (matriz de 4 semanas con buildMatrix): 6 fichas de indicador, ordenable por indicador y
 *    mini-barras de las 4 semanas por local.
 *  - «Un local»: evolución detallada de las 4 semanas con cambio contra la anterior, tendencia (al alza / a la baja /
 *    estable) y total combinado.
 */

const METRIC_LABEL: Record<'es' | 'en', Record<MetricId, string>> = {
  es: {
    rotaciones: 'Rotaciones',
    pct1ra: '1.ª atención',
    pctLimpieza: 'Limpieza',
    procesos: 'Procesos',
    pctPrep: 'Preparación',
    devoluciones: 'Devoluciones',
  },
  en: {
    rotaciones: 'Rotations',
    pct1ra: '1st attention',
    pctLimpieza: 'Cleaning',
    procesos: 'Processes',
    pctPrep: 'Preparation',
    devoluciones: 'Returns',
  },
}

const TREND_LABEL = {
  es: { up: 'al alza', down: 'a la baja', flat: 'estable' },
  en: { up: 'trending up', down: 'trending down', flat: 'steady' },
} as const

function MiniBars({ values, min, max }: { values: (number | null)[]; min: number; max: number }) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const span = Math.max(1, max - min)

  return (
    <View style={styles.miniBars}>
      {values.map((val, index) => {
        const isLast = index === values.length - 1
        const ratio = val === null ? 0 : max === min ? 0.6 : 0.2 + ((val - min) / span) * 0.8
        return (
          <View
            key={index}
            style={[
              styles.miniBar,
              {
                height: val === null ? 3 : Math.max(4, Math.round(ratio * 22)),
                backgroundColor: val === null ? palette.line : isLast ? '#29c50c' : palette.muted,
                opacity: val === null ? 0.5 : isLast ? 1 : 0.55,
              },
            ]}
          />
        )
      })}
    </View>
  )
}

export default function InterweekView({
  mondays,
  scope,
  onChangeScope,
  canShowAll,
  singleName,
  singleSummaries,
  allLocals,
}: {
  mondays: string[]
  scope: 'all' | 'one'
  onChangeScope: (next: 'all' | 'one') => void
  canShowAll: boolean
  singleName: string
  singleSummaries: (Summary | null)[]
  allLocals: LocalWeeks[]
}) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const lang = useLanguage()
  const isEn = lang === 'en'
  const [metricId, setMetricId] = useState<MetricId>('rotaciones')
  const weekNums = useMemo(() => mondays.map(monday => isoWeekOf(monday).week), [mondays])

  const matrix = useMemo(() => buildMatrix(allLocals), [allLocals])
  const selectedIndex = METRICS.findIndex(metric => metric.id === metricId)
  const sort: Sort = { by: metricId, bestFirst: true }
  const sortedRows = useMemo(() => sortRows(matrix.rows, sort, lang), [matrix.rows, metricId, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  const presentSingle = singleSummaries.filter((summary): summary is Summary => summary !== null)
  const combinedSingle = presentSingle.length > 0 ? combine(presentSingle) : null

  return (
    <View style={styles.wrap}>
      {canShowAll ? (
        <View style={[styles.scopeRow, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
          <Pressable
            onPress={() => onChangeScope('all')}
            style={[
              styles.scopeBtn,
              scope === 'all' && { backgroundColor: palette.surface, borderColor: palette.ring, borderWidth: 1 },
            ]}
          >
            <Text style={[styles.scopeText, { color: scope === 'all' ? palette.text : palette.muted }]}>
              {isEn ? 'All my locations' : 'Todos mis locales'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => onChangeScope('one')}
            style={[
              styles.scopeBtn,
              scope === 'one' && { backgroundColor: palette.surface, borderColor: palette.ring, borderWidth: 1 },
            ]}
          >
            <Text style={[styles.scopeText, { color: scope === 'one' ? palette.text : palette.muted }]}>
              {isEn ? 'Single location' : 'Un local'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {scope === 'all' && canShowAll ? (
        <>
          <Text style={[styles.caption, { color: palette.muted }]}>
            {isEn
              ? `Weeks ${weekNums[0]} to ${weekNums[weekNums.length - 1]} · pick a metric to rank your locations.`
              : `Semanas ${weekNums[0]} a ${weekNums[weekNums.length - 1]} · elige un indicador para ordenar tus locales.`}
          </Text>

          {/* 6 fichas resumen del conjunto */}
          <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tilesRow}>
            {matrix.tiles.map(tile => {
              const active = tile.metric.id === metricId
              const deltaColor =
                tile.change?.good === true ? palette.liveText : tile.change?.good === false ? palette.danger : palette.muted
              return (
                <Pressable
                  key={tile.metric.id}
                  onPress={() => setMetricId(tile.metric.id)}
                  style={[
                    styles.tileCard,
                    {
                      backgroundColor: active ? palette.soft : palette.surface,
                      borderColor: active ? '#29c50c' : palette.line,
                      borderWidth: active ? 1.5 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.tileLabel, { color: palette.muted }]}>{METRIC_LABEL[lang][tile.metric.id]}</Text>
                  <Text style={[styles.tileVal, { color: palette.text }]}>
                    {formatMetric(tile.last, tile.metric.kind, lang)}
                  </Text>
                  <Text style={[styles.tileSub, { color: deltaColor }]}>
                    {isEn ? `${tile.better} better · ${tile.worse} worse` : `${tile.better} mejor · ${tile.worse} peor`}
                  </Text>
                </Pressable>
              )
            })}
          </ScrollView>

          {/* Lista ordenada de locales con sus 4 semanas */}
          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>
              {METRIC_LABEL[lang][metricId]} · {isEn ? 'wk.' : 'sem.'} {weekNums[0]}–{weekNums[weekNums.length - 1]}
            </Text>
            <View style={styles.rowsList}>
              {sortedRows.map(row => {
                const cell = row.cells[selectedIndex]
                const range = matrix.range[selectedIndex]
                const deltaColor =
                  cell.change?.good === true ? palette.liveText : cell.change?.good === false ? palette.danger : palette.muted
                return (
                  <View key={row.id} style={[styles.matrixRow, { borderBottomColor: palette.line }]}>
                    <View style={styles.matrixLeft}>
                      <Text style={[styles.matrixName, { color: palette.text }]} numberOfLines={1}>
                        {row.name}
                      </Text>
                      <Text style={[styles.matrixTally, { color: palette.muted }]}>
                        {row.compared > 0
                          ? isEn
                            ? `${row.better} better · ${row.worse} worse`
                            : `${row.better} mejor · ${row.worse} peor`
                          : isEn
                            ? 'no previous week'
                            : 'sin semana anterior'}
                      </Text>
                    </View>
                    <MiniBars values={cell.values} min={range.min} max={range.max} />
                    <View style={styles.matrixRight}>
                      <Text style={[styles.matrixVal, { color: cell.best ? palette.liveText : palette.text }]}>
                        {formatMetric(cell.last, cell.metric.kind, lang)}
                      </Text>
                      {cell.change && cell.change.direction !== 'flat' ? (
                        <Text style={[styles.matrixDiff, { color: deltaColor }]}>
                          {cell.change.diff > 0 ? '+' : ''}
                          {new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(cell.change.diff)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                )
              })}
            </View>
          </View>
        </>
      ) : (
        /* Modo Un local */
        <View style={styles.singleWrap}>
          <Text style={[styles.caption, { color: palette.muted }]}>
            {isEn
              ? `${singleName} · weeks ${weekNums[0]} to ${weekNums[weekNums.length - 1]} (counts are summed; % recalculated).`
              : `${singleName} · semanas ${weekNums[0]} a ${weekNums[weekNums.length - 1]} (las cuentas se suman; los % se recalculan).`}
          </Text>

          {METRICS.map(metric => {
            const values = singleSummaries.map(summary => (summary ? metric.value(summary) : null))
            const last = values[values.length - 1]
            const prev = values[values.length - 2]
            const change = changeBetween(metric, prev, last)
            const trend = trendOf(values)
            const totalVal = combinedSingle ? metric.value(combinedSingle) : null
            const deltaColor =
              change?.good === true ? palette.liveText : change?.good === false ? palette.danger : palette.muted

            return (
              <View key={metric.id} style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
                <View style={styles.singleHead}>
                  <Text style={[styles.cardTitle, { color: palette.text }]}>{METRIC_LABEL[lang][metric.id]}</Text>
                  <Text style={[styles.singleVal, { color: palette.text }]}>{formatMetric(last, metric.kind, lang)}</Text>
                </View>

                <View style={styles.singleMeta}>
                  {change ? (
                    <Text style={[styles.metaChipText, { color: deltaColor }]}>
                      {change.direction === 'flat'
                        ? isEn
                          ? 'No change vs previous'
                          : 'Sin cambio vs anterior'
                        : `${change.diff > 0 ? '+' : ''}${new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(change.diff)}${metric.kind === 'percent' ? ' pts' : ''} ${isEn ? 'vs wk.' : 'vs sem.'} ${weekNums[weekNums.length - 2]}`}
                    </Text>
                  ) : (
                    <Text style={[styles.metaChipText, { color: palette.muted }]}>
                      {isEn ? 'No previous week' : 'Sin semana anterior'}
                    </Text>
                  )}
                  {trend ? (
                    <Text style={[styles.metaChipText, { color: palette.muted }]}>
                      · {isEn ? TREND_LABEL.en[trend] : `Tendencia ${TREND_LABEL.es[trend]}`}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.weekCells}>
                  {weekNums.map((num, idx) => (
                    <View
                      key={num}
                      style={[
                        styles.weekCell,
                        {
                          backgroundColor: idx === weekNums.length - 1 ? palette.soft : palette.ctl,
                          borderColor: idx === weekNums.length - 1 ? '#29c50c' : palette.line,
                        },
                      ]}
                    >
                      <Text style={[styles.weekCellHead, { color: palette.muted }]}>
                        {isEn ? `Wk. ${num}` : `Sem. ${num}`}
                      </Text>
                      <Text style={[styles.weekCellVal, { color: palette.text }]}>
                        {formatMetric(values[idx], metric.kind, lang)}
                      </Text>
                    </View>
                  ))}
                  <View style={[styles.weekCell, { backgroundColor: palette.ctl, borderColor: palette.ring }]}>
                    <Text style={[styles.weekCellHead, { color: palette.muted }]}>Total</Text>
                    <Text style={[styles.weekCellVal, { color: palette.text }]}>
                      {formatMetric(totalVal, metric.kind, lang)}
                    </Text>
                  </View>
                </View>
              </View>
            )
          })}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 14,
    gap: 10,
  },
  scopeRow: {
    flexDirection: 'row',
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    padding: 2,
  },
  scopeBtn: {
    flex: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  caption: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  tilesRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  tileCard: {
    width: 134,
    borderRadius: 12,
    padding: 10,
    gap: 2,
  },
  tileLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  tileVal: {
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  tileSub: {
    fontSize: 11,
    fontWeight: '600',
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
  rowsList: {
    gap: 2,
  },
  matrixRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  matrixLeft: {
    flex: 1,
    gap: 1,
  },
  matrixName: {
    fontSize: 14,
    fontWeight: '700',
  },
  matrixTally: {
    fontSize: 11.5,
  },
  miniBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 24,
  },
  miniBar: {
    width: 7,
    borderRadius: 2,
  },
  matrixRight: {
    minWidth: 64,
    alignItems: 'flex-end',
  },
  matrixVal: {
    fontSize: 14.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  matrixDiff: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  singleWrap: {
    gap: 10,
  },
  singleHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  singleVal: {
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  singleMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  weekCells: {
    flexDirection: 'row',
    gap: 5,
  },
  weekCell: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 2,
  },
  weekCellHead: {
    fontSize: 10,
    fontWeight: '700',
  },
  weekCellVal: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
})
