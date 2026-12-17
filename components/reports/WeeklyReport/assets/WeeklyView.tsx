import { StyleSheet, Text, View } from 'react-native'
import type { ByShift, WeeklyReport } from '@/libs/weekly/weeklyMetrics.js'
import { FadeSlideIn } from '@/components/motion/AnimatedPrimitives'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { useLanguage } from '@/libs/i18n'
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

const METRIC_LABEL: Record<'es' | 'en', Record<MetricId, string>> = {
  es: {
    rotaciones: 'Rotaciones',
    pct1ra: 'Demora 1.ª atención',
    pctLimpieza: 'Demora limpieza',
    procesos: 'Procesos evaluados',
    pctPrep: 'Demora preparación',
    devoluciones: 'Devoluciones',
  },
  en: {
    rotaciones: 'Rotations',
    pct1ra: '1st attention delay',
    pctLimpieza: 'Cleaning delay',
    procesos: 'Evaluated processes',
    pctPrep: 'Prep delay',
    devoluciones: 'Returns',
  },
}

const WEEKDAY_SHORT = {
  es: ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
  en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
} as const

function fmtCount(value: number, lang: 'es' | 'en') {
  return new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(value)
}

function fmtPct(value: number | null, lang: 'es' | 'en') {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(value)} %`
}

function GeneralRow({
  label,
  values,
  dual,
  lang,
  isPct = false,
  bold = false,
}: {
  label: string
  values: ByShift<number | null> | ByShift<number>
  dual: boolean
  lang: 'es' | 'en'
  isPct?: boolean
  bold?: boolean
}) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const fmt = (val: number | null) => (isPct ? fmtPct(val, lang) : val === null ? '—' : fmtCount(val, lang))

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
  const lang = useLanguage()
  const isEn = lang === 'en'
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
            {isEn
              ? `Partial coverage: ${cobertura.encontrados} of ${cobertura.esperados} shifts delivered.`
              : `Cobertura parcial: llegaron ${cobertura.encontrados} de ${cobertura.esperados} turnos.`}
          </Text>
          {cobertura.faltantes.length > 0 ? (
            <Text style={[styles.warnText, { color: palette.muted }]}>
              {isEn ? 'Missing: ' : 'Faltan: '}
              {cobertura.faltantes
                .slice(0, 6)
                .map(
                  item =>
                    `${item.weekday} (${
                      item.shift === 'day'
                        ? isEn
                          ? 'Day'
                          : 'Diurno'
                        : item.shift === 'night'
                          ? isEn
                            ? 'Night'
                            : 'Nocturno'
                          : isEn
                            ? 'Single'
                            : 'Único'
                    })`,
                )
                .join(', ')}
              {cobertura.faltantes.length > 6
                ? isEn
                  ? ` and ${cobertura.faltantes.length - 6} more`
                  : ` y ${cobertura.faltantes.length - 6} más`
                : ''}
              .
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
              ? `${change.diff > 0 ? '+' : ''}${new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(change.diff)}${metric.kind === 'percent' ? ' pts' : ''}`
              : change
                ? isEn
                  ? 'no change'
                  : 'sin cambio'
                : null

          return (
            <FadeSlideIn key={metric.id} index={idx} style={styles.kpiCardWrap}>
              <View style={[styles.kpiCard, { backgroundColor: palette.surface, borderColor: palette.line }]}>
                <Text style={[styles.kpiLabel, { color: palette.muted }]} numberOfLines={2}>
                  {METRIC_LABEL[lang][metric.id]}
                </Text>
                <Text style={[styles.kpiVal, { color: palette.text }]}>{formatMetric(val, metric.kind, lang)}</Text>
                {deltaText && previousWeekNumber !== null ? (
                  <Text style={[styles.kpiDelta, { color: deltaColor }]} numberOfLines={1}>
                    {deltaText} {isEn ? 'vs wk.' : 'vs sem.'} {previousWeekNumber}
                  </Text>
                ) : null}
              </View>
            </FadeSlideIn>
          )
        })}
      </View>

      {/* Cuadro general */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
        <Text style={[styles.cardTitle, { color: palette.text }]}>{isEn ? 'General overview' : 'Cuadro general'}</Text>
        <View style={[styles.table, { borderColor: palette.line }]}>
          <View style={[styles.tRow, styles.tHead, { backgroundColor: palette.ctl, borderBottomColor: palette.line }]}>
            <Text style={[styles.tCell, styles.tHeadText, { flex: 1.9, color: palette.muted }]}>
              {isEn ? 'Metric' : 'Indicador'}
            </Text>
            {dual ? (
              <>
                <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>
                  {isEn ? 'Day' : 'Diurno'}
                </Text>
                <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>
                  {isEn ? 'Night' : 'Nocturno'}
                </Text>
              </>
            ) : null}
            <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>Total</Text>
          </View>
          <GeneralRow label={isEn ? 'Floor rotations' : 'Rotaciones de salón'} values={cuadro.rotacionesSalon} dual={dual} lang={lang} />
          {aplica.barra ? (
            <GeneralRow label={isEn ? 'Bar rotations' : 'Rotaciones de barra'} values={cuadro.rotacionesBarra} dual={dual} lang={lang} />
          ) : null}
          <GeneralRow label={isEn ? 'Total rotations' : 'Total rotaciones'} values={cuadro.rotaciones} dual={dual} lang={lang} bold />
          {aplica.clientesSinUbicar ? (
            <GeneralRow label={isEn ? 'Unseated guests' : 'Clientes sin ubicar'} values={cuadro.clientesSinUbicar} dual={dual} lang={lang} />
          ) : null}
          {aplica.demora1ra ? (
            <>
              <GeneralRow label={isEn ? '1st attention delays' : 'Demoras 1.ª atención'} values={cuadro.demora1ra} dual={dual} lang={lang} />
              <GeneralRow label={isEn ? '% 1st attention' : '% 1.ª atención'} values={cuadro.porcentaje1ra} dual={dual} lang={lang} isPct bold />
            </>
          ) : null}
          {aplica.demoraLimpieza ? (
            <>
              <GeneralRow label={isEn ? 'Cleaning delays' : 'Demoras limpieza'} values={cuadro.demoraLimpieza} dual={dual} lang={lang} />
              <GeneralRow label={isEn ? '% cleaning' : '% limpieza'} values={cuadro.porcentajeLimpieza} dual={dual} lang={lang} isPct bold />
            </>
          ) : null}
        </View>
      </View>

      {/* Rotaciones por día */}
      <BarChartRN
        title={isEn ? 'Rotations by day' : 'Rotaciones por día'}
        dualShift={dual}
        items={report.porDia.map((day, index) => ({
          label: WEEKDAY_SHORT[lang][index] ?? day.weekday.slice(0, 2),
          day: day.day.rotaciones,
          night: day.night.rotaciones,
          single: day.all.rotaciones,
        }))}
      />

      {/* Demoras de preparación por día y por plato */}
      {aplica.metrica ? (
        <>
          <BarChartRN
            title={isEn ? 'Prep delays by day' : 'Demoras de preparación por día'}
            note={isEn ? 'Dishes that exceeded their time limit, per shift.' : 'Cuántos platos pasaron de su límite, por turno.'}
            dualShift={dual}
            items={report.demorasPorDia.map((day, index) => ({
              label: WEEKDAY_SHORT[lang][index] ?? day.weekday.slice(0, 2),
              day: day.day,
              night: day.night,
              single: day.all,
            }))}
          />

          {metrica.porPlato.length > 0 ? (
            <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>
                {isEn ? 'Preparation by dish' : 'Preparación por plato'}
              </Text>
              <View style={[styles.table, { borderColor: palette.line }]}>
                <View style={[styles.tRow, styles.tHead, { backgroundColor: palette.ctl, borderBottomColor: palette.line }]}>
                  <Text style={[styles.tCell, styles.tHeadText, { flex: 1.7, color: palette.muted }]}>
                    {isEn ? 'Dish' : 'Plato'}
                  </Text>
                  <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>Proc.</Text>
                  <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>
                    {isEn ? 'Del.' : 'Dem.'}
                  </Text>
                  <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>
                    {isEn ? '% del.' : '% dem.'}
                  </Text>
                  <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>
                    {isEn ? 'Avg.' : 'Prom.'}
                  </Text>
                </View>
                {metrica.porPlato.map(row => (
                  <View key={row.dish} style={[styles.tRow, { borderBottomColor: palette.line }]}>
                    <Text style={[styles.tCell, { flex: 1.7, color: palette.text, fontWeight: '600' }]} numberOfLines={2}>
                      {row.dish}
                    </Text>
                    <Text style={[styles.tCell, styles.tNum, { color: palette.text }]}>{fmtCount(row.total.procesos, lang)}</Text>
                    <Text style={[styles.tCell, styles.tNum, { color: row.total.demoras > 0 ? palette.danger : palette.text, fontWeight: '700' }]}>
                      {fmtCount(row.total.demoras, lang)}
                    </Text>
                    <Text style={[styles.tCell, styles.tNum, { color: palette.text }]}>{fmtPct(row.total.porcentaje, lang)}</Text>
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
            title={isEn ? 'Returns by day' : 'Devoluciones por día'}
            note={
              devoluciones.porcentaje !== null
                ? isEn
                  ? `${fmtCount(devoluciones.total.total, lang)} returns (${fmtPct(devoluciones.porcentaje, lang)} of processes).`
                  : `${fmtCount(devoluciones.total.total, lang)} devoluciones (${fmtPct(devoluciones.porcentaje, lang)} de los procesos).`
                : undefined
            }
            dualShift={dual}
            items={devoluciones.porDia.map((day, index) => ({
              label: WEEKDAY_SHORT[lang][index] ?? day.weekday.slice(0, 2),
              day: day.day,
              night: day.night,
              single: day.all,
            }))}
          />
          {visibleReturns.length > 0 ? (
            <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>
                {isEn ? 'Returns by type' : 'Devoluciones por tipo'}
              </Text>
              <View style={styles.returnsList}>
                {visibleReturns.map(item => (
                  <View key={item.tipo} style={[styles.returnRow, { borderBottomColor: palette.line }]}>
                    <Text style={[styles.returnLabel, { color: palette.text }]}>{item.etiqueta}</Text>
                    <Text style={[styles.returnVal, { color: palette.danger }]}>{fmtCount(item.total, lang)}</Text>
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
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            {isEn ? 'Manager touches' : 'Toques de gerente'}
          </Text>
          <Text style={[styles.cardNote, { color: palette.muted }]}>
            {isEn
              ? 'First touches over rotations; follow-ups over first touches (may exceed 100%).'
              : 'Primeros toques sobre las rotaciones; otros sobre los primeros (pueden pasar del 100 %).'}
          </Text>
          <View style={[styles.table, { borderColor: palette.line }]}>
            <View style={[styles.tRow, styles.tHead, { backgroundColor: palette.ctl, borderBottomColor: palette.line }]}>
              <Text style={[styles.tCell, styles.tHeadText, { flex: 1.6, color: palette.muted }]}>
                {isEn ? 'Manager' : 'Persona'}
              </Text>
              <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>
                {isEn ? '1st' : '1.os'}
              </Text>
              <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>
                {isEn ? '% 1st' : '% 1.os'}
              </Text>
              <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>
                {isEn ? 'Other' : 'Otros'}
              </Text>
              <Text style={[styles.tCell, styles.tNum, styles.tHeadText, { color: palette.muted }]}>
                {isEn ? '% other' : '% otros'}
              </Text>
            </View>
            {toques.map(block => (
              <View key={block.name} style={[styles.tRow, { borderBottomColor: palette.line }]}>
                <Text style={[styles.tCell, { flex: 1.6, color: palette.text, fontWeight: '600' }]} numberOfLines={2}>
                  {block.persona || block.name}
                </Text>
                <Text style={[styles.tCell, styles.tNum, { color: palette.text }]}>{fmtCount(block.totales.primeros, lang)}</Text>
                <Text style={[styles.tCell, styles.tNum, { color: palette.text, fontWeight: '700' }]}>
                  {fmtPct(block.promedioSemanal.pctPrimeros, lang)}
                </Text>
                <Text style={[styles.tCell, styles.tNum, { color: palette.text }]}>
                  {block.soloTotal ? '—' : fmtCount(block.totales.otros, lang)}
                </Text>
                <Text style={[styles.tCell, styles.tNum, { color: palette.muted }]}>
                  {block.soloTotal ? '—' : fmtPct(block.promedioSemanal.pctOtros, lang)}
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
