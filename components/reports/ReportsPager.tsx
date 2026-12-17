import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import AccountButton from '@/components/AccountButton'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { hapticSelection } from '@/libs/haptics'
import { useLanguage } from '@/libs/i18n'
import { useAppSelector } from '@/store/hooks'
import ShiftReportsSection from './ShiftReports/ShiftReportsSection'
import WeeklyReportSection from './WeeklyReport/WeeklyReportSection'

/*  LA PESTAÑA «REPORTES» (Propuesta B)
 *
 *  Sube el selector «Por turno | Semanal» directamente a la cabecera superior junto al avatar de cuenta (DF),
 *  ahorrando una fila completa y dejando el gesto horizontal sobre el contenido 100 % libre para cambiar de fecha
 *  deslizando con el dedo.
 */

type ReportTab = 'shift' | 'weekly'

export default function ReportsPager() {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const insets = useSafeAreaInsets()
  const lang = useLanguage()
  const isEn = lang === 'en'
  const [activeTab, setActiveTab] = useState<ReportTab>('shift')
  const [visitedWeekly, setVisitedWeekly] = useState(false)
  const reportFocus = useAppSelector(state => state.reportFocus.target)

  // Si llega un reporte desde Avisos, pasa automáticamente a «Por turno»
  useEffect(() => {
    if (reportFocus) setActiveTab('shift')
  }, [reportFocus])

  const chooseTab = (next: ReportTab) => {
    if (next !== activeTab) hapticSelection()
    setActiveTab(next)
    if (next === 'weekly') setVisitedWeekly(true)
  }

  return (
    <View style={[styles.root, { backgroundColor: palette.page, paddingTop: Math.max(8, insets.top + 4) }]}>
      {/* Cabecera compacta: Por turno | Semanal + Cuenta (DF) */}
      <View style={styles.header}>
        <View style={[styles.segmented, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
          <Pressable
            accessibilityRole='tab'
            accessibilityState={{ selected: activeTab === 'shift' }}
            onPress={() => chooseTab('shift')}
            style={[
              styles.segBtn,
              activeTab === 'shift' && { backgroundColor: palette.surface, borderColor: palette.ring, borderWidth: 1 },
            ]}
          >
            <Text style={[styles.segText, { color: activeTab === 'shift' ? palette.text : palette.muted }]}>
              {isEn ? 'By shift' : 'Por turno'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole='tab'
            accessibilityState={{ selected: activeTab === 'weekly' }}
            onPress={() => chooseTab('weekly')}
            style={[
              styles.segBtn,
              activeTab === 'weekly' && { backgroundColor: palette.surface, borderColor: palette.ring, borderWidth: 1 },
            ]}
          >
            <Text style={[styles.segText, { color: activeTab === 'weekly' ? palette.text : palette.muted }]}>
              {isEn ? 'Weekly' : 'Semanal'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.accountWrap}>
          <AccountButton />
        </View>
      </View>

      {/* Ambas vistas montadas para conservar el estado al alternar; Semanal solo carga al entrar */}
      <View style={[styles.body, activeTab !== 'shift' && styles.hidden]}>
        <ShiftReportsSection />
      </View>
      <View style={[styles.body, activeTab !== 'weekly' && styles.hidden]}>
        <WeeklyReportSection enabled={visitedWeekly} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 14,
    paddingBottom: 8,
    gap: 10,
  },
  segmented: {
    flexDirection: 'row',
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    padding: 2,
  },
  segBtn: {
    paddingHorizontal: 14,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  accountWrap: {
    marginRight: 2,
  },
  body: {
    flex: 1,
  },
  hidden: {
    display: 'none',
  },
})
