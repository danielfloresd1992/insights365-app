import { StyleSheet, Text, View } from 'react-native'
import type { ByShift, WeeklyReport } from '@/libs/weekly/weeklyMetrics.js'
import { FadeSlideIn } from '@/components/motion/AnimatedPrimitives'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { changeBetween } from '../hook/interweekMatrix'
import { formatMetric, METRICS, summarize, type MetricId, type Summary } from '../hook/weekData'
import BarChartRN from './BarChartRN'

/*  VISTA «SEMANAL» (una semana de un local, con las mismas cifras del PDF semanal)
 *
 *  Muestra:
 *  - Cobertura (si faltaron turnos).
 *  - Las 6 tarjetas KPI con comparación frente a la semana anterior (bueno en verde, peor en rojo).
 *  - Cuadro general por turno (Salón, Barra, Total, Clientes sin ubicar, 1.ª atención, Limpieza).
 *  - Gráficas de barras por día: Rotaciones, Demoras de preparación y Devoluciones.
 *  - Preparación por plato y Toques de gerente.
 */

const METRIC_LABEL: Record<MetricId, string> = {
  rotaciones: 'Rotaciones',
  pct1ra: 'Demora 1.ª atención',
  pctLimpieza: 'Demora limpieza',
  procesos: 'Procesos evaluados',
  pctPrep: 'Demora preparación',
  devoluciones: 'Devoluciones',
}

const WEEKDAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

function fmtCount(value: number) {
  return new Intl.NumberFormat('es', { maximumFractionDigits: 0 }).format(value)
}

function fmtPct(value: number | null) {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${new Intl.NumberFormat('es', { maximumFractionDigits: 1 }).format(value)} %`
}

function GeneralRow({
  label,
  values,
  dual,
  isPct = false,
  bold = false,
}: {
  label: string
  values: ByShift<number | null> | ByShift<number>
  dual: boolean
  isPct?: boolean
  bold?: boolean
}) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const fmt = (val: number | null) => (isPct ? fmtPct(val) : val === null ? '—' : fmtCount(val))

  return (
    <View style={[styles.tRow, { borderBottomColor: palette.line }]}>
      <Text style={[styles.tCell, { flex: 1.9, color: palette.text, fontWeight: bold ? '700' : '500' }]} numberOfLines={2}>
        {label}
      </Text>
      {dual ? (
        <>
          <Text style={[styles.tCell, styles.tNum, { color: palette.text, fontWeight: bold ? '700' : '500' }]}>
            {fmt(values.day)}
          </Text>
          <Text style={[styles.tCell, styles.tNum, { color: palette.text, fontWeight: bold ? '700' : '500' }]}>
            {fmt(values.night)}
          </Text>
        </>
      ) : null}
      <Text style={[styles.tCell, styles.tNum, { color: palette.text, fontWeight: '700' }]}>{fmt(values.total)}</Text>
    </View>
  )
}

export default function WeeklyView({
  report,
  previous,
  previousWeekNumber,
}: {
  report: WeeklyReport
  previous: Summary | null
  previousWeekNumber: number | null
}) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const summary = summarize(report)
  const dual = report.meta.dualShift
  const { aplica, cuadroGeneral: cuadro, metrica, devoluciones, toques, cobertura } = report

  const visibleReturns = devoluciones.porTipo.filter(item => item.visible && item.total > 0)

  return (
    <View style={styles.wrap}>
      {/* Aviso de cobertura si faltaron turnos */}
      {!cobertura.completa ? (
        <View style={[styles.warnBox, { backgroundColor: palette.ctl, borderColor: '#d9a441' }]}>
          <Text style={[styles.warnTitle, { color: palette.text }]}>
            Cobertura parcial: llegaron {cobertura.encontrados} de {cobertura.esperados} turnos.
          </Text>
          {cobertura.faltantes.length > 0 ? (
            <Text style={[styles.warnText, { color: palette.muted }]}>
              Faltan:{' '}
              {cobertura.faltantes
                .slice(0, 6)
                .map(item => `${item.weekday} (${item.shift === 'day' ? 'Diurno' : item.shift === 'night' ? 'Nocturno' : 'Único'})`)
                .join(', ')}
              {cobertura.faltantes.length > 6 ? ` y ${cobertura.faltantes.length - 6} más` : ''}.
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* 6 KPIs con cambio vs semana anterior */}
      <View style={styles.kpiGrid}>
        {METRICS.map((metric, idx) => {
          const val = metric.value(summary)
          const prevVal = previous ? metric.value(previous) : null
          const change = changeBetween(metric, prevVal, val)
          const deltaColor =
            change?.good === true ? palette.liveText : change?.good === false ? palette.danger : palette.muted
          const deltaText =
            change && change.direction !== 'flat'
              ? `${change.diff > 0 ? '+' : ''}${new Intl.NumberFormat('es', { maximumFractionDigits: 1 }).format(change.diff)}${metric.kind === 'percent' ? ' pts' : ''}`
              : change
                ? 'sin cambio'
                : null

          return (
            <FadeSlideIn key={metric.id} index={idx} style={styles.kpiCardWrap}>
              <View style={[styles.kpiCard, { backgroundColor: palette.surface, borderColor: palette.line }]}>
                <Text style={[styles.kpiLabel, { color: palette.muted }]} numberOfLines={2}>
                  {METRIC_LABEL[metric.id]}
                </Text>
                <Text style={[styles.kpiVal, { color: palette.text }]}>{formatMetric(val, metric.kind, 'es')}</Text>
                {deltaText && previousWeekNumber !== null ? (
                  <Text style={[styles.kpiDelta, { color: deltaColor }]} numberOfLines={1}>
                    {deltaText} vs sem. {previousWeekNumber}
                  </Text>
                ) : null}
              </View>
            </FadeSlideIn>
          )
        })}
      </View>

      {/* Cuadro general */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
        <Text style={[styles.cardTitle, { color: palette.text }]}>Cuadro general</Text>
        <View style={[styles.table, { borderColor: palette.line }]}>
          <View style={[styles.tRow, styles.tHead, { backgroundColor: palette.ctl, borderBottomColor: palette.line }]}>
            <Text style={[styles.tCell, styles.tHeadText, { flex: 1.9, color: palette.muted }]}>Indicador</Text>
            {dual ? (
              <>
                <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>Diurno</Text>
                <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>Nocturno</Text>
              </>
            ) : null}
            <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>Total</Text>
          </View>
          <GeneralRow label='Rotaciones de salón' values={cuadro.rotacionesSalon} dual={dual} />
          {aplica.barra ? <GeneralRow label='Rotaciones de barra' values={cuadro.rotacionesBarra} dual={dual} /> : null}
          <GeneralRow label='Total rotaciones' values={cuadro.rotaciones} dual={dual} bold />
          {aplica.clientesSinUbicar ? (
            <GeneralRow label='Clientes sin ubicar' values={cuadro.clientesSinUbicar} dual={dual} />
          ) : null}
          {aplica.demora1ra ? (
            <>
              <GeneralRow label='Demoras 1.ª atención' values={cuadro.demora1ra} dual={dual} />
              <GeneralRow label='% 1.ª atención' values={cuadro.porcentaje1ra} dual={dual} isPct bold />
            </>
          ) : null}
          {aplica.demoraLimpieza ? (
            <>
              <GeneralRow label='Demoras limpieza' values={cuadro.demoraLimpieza} dual={dual} />
              <GeneralRow label='% limpieza' values={cuadro.porcentajeLimpieza} dual={dual} isPct bold />
            </>
          ) : null}
        </View>
      </View>

      {/* Rotaciones por día */}
      <BarChartRN
        title='Rotaciones por día'
        dualShift={dual}
        items={report.porDia.map((day, index) => ({
          label: WEEKDAY_SHORT[index] ?? day.weekday.slice(0, 2),
          day: day.day.rotaciones,
          night: day.night.rotaciones,
          single: day.all.rotaciones,
        }))}
      />

      {/* Demoras de preparación por día y por plato */}
      {aplica.metrica ? (
        <>
          <BarChartRN
            title='Demoras de preparación por día'
            note='Cuántos platos pasaron de su límite, por turno.'
            dualShift={dual}
            items={report.demorasPorDia.map((day, index) => ({
              label: WEEKDAY_SHORT[index] ?? day.weekday.slice(0, 2),
              day: day.day,
              night: day.night,
              single: day.all,
            }))}
          />

          {metrica.porPlato.length > 0 ? (
            <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>Preparación por plato</Text>
              <View style={[styles.table, { borderColor: palette.line }]}>
                <View style={[styles.tRow, styles.tHead, { backgroundColor: palette.ctl, borderBottomColor: palette.line }]}>
                  <Text style={[styles.tCell, styles.tHeadText, { flex: 1.7, color: palette.muted }]}>Plato</Text>
                  <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>Proc.</Text>
                  <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>Dem.</Text>
                  <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>% dem.</Text>
                  <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>Prom.</Text>
                </View>
                {metrica.porPlato.map(row => (
                  <View key={row.dish} style={[styles.tRow, { borderBottomColor: palette.line }]}>
                    <Text style={[styles.tCell, { flex: 1.7, color: palette.text, fontWeight: '600' }]} numberOfLines={2}>
                      {row.dish}
                    </Text>
                    <Text style={[styles.tCell, styles.tNum, { color: palette.text }]}>{fmtCount(row.total.procesos)}</Text>
                    <Text style={[styles.tCell, styles.tNum, { color: row.total.demoras > 0 ? palette.danger : palette.text, fontWeight: '700' }]}>
                      {fmtCount(row.total.demoras)}
                    </Text>
                    <Text style={[styles.tCell, styles.tNum, { color: palette.text }]}>{fmtPct(row.total.porcentaje)}</Text>
                    <Text style={[styles.tCell, styles.tNum, { color: palette.muted }]}>{row.total.promedio ?? '—'}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </>
      ) : null}

      {/* Devoluciones */}
      {aplica.devoluciones ? (
        <View style={styles.sectionStack}>
          <BarChartRN
            title='Devoluciones por día'
            note={
              devoluciones.porcentaje !== null
                ? `${fmtCount(devoluciones.total.total)} devoluciones (${fmtPct(devoluciones.porcentaje)} de los procesos).`
                : undefined
            }
            dualShift={dual}
            items={devoluciones.porDia.map((day, index) => ({
              label: WEEKDAY_SHORT[index] ?? day.weekday.slice(0, 2),
              day: day.day,
              night: day.night,
              single: day.all,
            }))}
          />
          {visibleReturns.length > 0 ? (
            <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>Devoluciones por tipo</Text>
              <View style={styles.returnsList}>
                {visibleReturns.map(item => (
                  <View key={item.tipo} style={[styles.returnRow, { borderBottomColor: palette.line }]}>
                    <Text style={[styles.returnLabel, { color: palette.text }]}>{item.etiqueta}</Text>
                    <Text style={[styles.returnVal, { color: palette.danger }]}>{fmtCount(item.total)}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Toques de gerente */}
      {aplica.toques && toques.length > 0 ? (
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
          <Text style={[styles.cardTitle, { color: palette.text }]}>Toques de gerente</Text>
          <Text style={[styles.cardNote, { color: palette.muted }]}>
            Primeros toques sobre las rotaciones; otros sobre los primeros (pueden pasar del 100 %).
          </Text>
          <View style={[styles.table, { borderColor: palette.line }]}>
            <View style={[styles.tRow, styles.tHead, { backgroundColor: palette.ctl, borderBottomColor: palette.line }]}>
              <Text style={[styles.tCell, styles.tHeadText, { flex: 1.6, color: palette.muted }]}>Persona</Text>
              <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>1.os</Text>
              <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>% 1.os</Text>
              <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>Otros</Text>
              <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>% otros</Text>
            </View>
            {toques.map(block => (
              <View key={block.name} style={[styles.tRow, { borderBottomColor: palette.line }]}>
                <Text style={[styles.tCell, { flex: 1.6, color: palette.text, fontWeight: '600' }]} numberOfLines={2}>
                  {block.persona || block.name}
                </Text>
                <Text style={[styles.tCell, styles.tNum, { color: palette.text }]}>{fmtCount(block.totales.primeros)}</Text>
                <Text style={[styles.tCell, styles.tNum, { color: palette.text, fontWeight: '700' }]}>
                  {fmtPct(block.promedioSemanal.pctPrimeros)}
                </Text>
                <Text style={[styles.tCell, styles.tNum, { color: palette.text }]}>
                  {block.soloTotal ? '—' : fmtCount(block.totales.otros)}
                </Text>
                <Text style={[styles.tCell, styles.tNum, { color: palette.muted }]}>
                  {block.soloTotal ? '—' : fmtPct(block.promedioSemanal.pctOtros)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 14,
    gap: 12,
  },
  sectionStack: {
    gap: 10,
  },
  warnBox: {
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 12,
    gap: 4,
  },
  warnTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  warnText: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpiCardWrap: {
    width: '48.6%',
  },
  kpiCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 3,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  kpiVal: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  kpiDelta: {
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  cardNote: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  table: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
    paddingHorizontal: 8,
    gap: 4,
  },
  tHead: {
    paddingVertical: 8,
  },
  tHeadText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tCell: {
    flex: 1,
    fontSize: 12.5,
  },
  tNum: {
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  returnsList: {
    gap: 2,
  },
  returnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  returnLabel: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  returnVal: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
})
