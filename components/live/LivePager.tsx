import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { hapticSelection } from '@/libs/haptics'
import AlertWall from './AlertWall/AlertWall'
import TablesViewer from './TablesViewer/TablesViewer'

/*  LAS DOS SECCIONES DE «EN VIVO», DESLIZABLES CON EL DEDO
 *
 *  Página 0: Muro de alertas en vivo (AlertWall)
 *  Página 1: Croquis de mesas en vivo (TablesViewer)
 *
 *  El usuario puede deslizar horizontalmente con el dedo entre ambas o pulsar cualquiera de los dos segmentos de la
 *  barra superior. La raya verde sigue al dedo en tiempo real.
 */

type SectionItem = {
  id: 'alerts' | 'tables'
  label: string
  icon: SymbolViewProps['name']
}

const SECTIONS: SectionItem[] = [
  { id: 'alerts', label: 'Alertas en vivo', icon: { ios: 'bell', android: 'notifications', web: 'notifications' } },
  { id: 'tables', label: 'Croquis', icon: { ios: 'square.stack.3d.up', android: 'layers', web: 'layers' } },
]

export default function LivePager() {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const windowSize = useWindowDimensions()
  const [pageWidth, setPageWidth] = useState(windowSize.width)
  const [barWidth, setBarWidth] = useState(0)
  const [activeIndex, setActiveIndex] = useState(0)
  const lastIndexRef = useRef(0)
  const pagerRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const progress = useRef(new Animated.Value(0)).current

  // Si cambia el ancho (giro de pantalla o ventana web), mantiene alineada la página activa
  useEffect(() => {
    if (pageWidth <= 0) return
    pagerRef.current?.scrollTo({ x: activeIndex * pageWidth, animated: false })
  }, [pageWidth]) // eslint-disable-line react-hooks/exhaustive-deps

  const goTo = useCallback(
    (index: number) => {
      if (lastIndexRef.current !== index) {
        lastIndexRef.current = index
        hapticSelection()
      }
      setActiveIndex(index)
      pagerRef.current?.scrollTo({ x: index * pageWidth, animated: true })
      Animated.timing(progress, { toValue: index, duration: 220, useNativeDriver: true }).start()
    },
    [pageWidth, progress],
  )

  const handleScroll = useCallback(
    (offsetX: number) => {
      if (pageWidth <= 0) return
      const ratio = Math.max(0, Math.min(1, offsetX / pageWidth))
      progress.setValue(ratio)
      const nearest = ratio >= 0.5 ? 1 : 0
      if (lastIndexRef.current !== nearest) {
        lastIndexRef.current = nearest
        hapticSelection()
        setActiveIndex(nearest)
      }
    },
    [pageWidth, progress],
  )

  // 6 px = 2 px de borde + 4 px de padding horizontal del contenedor segmentado
  const tabWidth = barWidth > 6 ? (barWidth - 6) / 2 : 0
  const indicatorTranslate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, tabWidth],
  })

  return (
    <View
      style={[styles.root, { backgroundColor: palette.page }]}
      onLayout={event => {
        const nextWidth = Math.round(event.nativeEvent.layout.width)
        if (nextWidth > 0 && Math.abs(nextWidth - pageWidth) > 1) setPageWidth(nextWidth)
      }}
    >
      {/* Barra superior con los dos segmentos y el indicador que acompaña el gesto */}
      <View style={[styles.barWrap, { borderBottomColor: palette.line, backgroundColor: palette.page }]}>
        <View
          onLayout={event => {
            const nextBar = Math.round(event.nativeEvent.layout.width)
            if (nextBar > 0 && Math.abs(nextBar - barWidth) > 1) setBarWidth(nextBar)
          }}
          style={[styles.segmented, { backgroundColor: palette.ctl, borderColor: palette.line }]}
        >
          {tabWidth > 0 ? (
            <Animated.View
              pointerEvents='none'
              style={[
                styles.indicator,
                {
                  width: tabWidth,
                  backgroundColor: palette.surface,
                  borderColor: palette.ring,
                  transform: [{ translateX: indicatorTranslate }],
                },
              ]}
            />
          ) : null}

          {SECTIONS.map((section, index) => {
            const active = activeIndex === index
            return (
              <Pressable
                key={section.id}
                accessibilityRole='tab'
                accessibilityState={{ selected: active }}
                onPress={() => goTo(index)}
                style={styles.segmentBtn}
              >
                <SymbolView name={section.icon} tintColor={active ? palette.tint : palette.muted} size={16} />
                <Text style={[styles.segmentText, { color: active ? palette.text : palette.muted }]}>
                  {section.label}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      {/* Pager horizontal deslizable con el dedo */}
      <ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        nestedScrollEnabled
        directionalLockEnabled
        bounces={false}
        decelerationRate='fast'
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={event => handleScroll(event.nativeEvent.contentOffset.x)}
        onMomentumScrollEnd={event => handleScroll(event.nativeEvent.contentOffset.x)}
        style={styles.pager}
      >
        <View style={[styles.page, { width: pageWidth }]}>
          <AlertWall />
        </View>
        <View style={[styles.page, { width: pageWidth }]}>
          <TablesViewer />
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  barWrap: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    paddingTop: 4,
    borderBottomWidth: 1,
  },
  segmented: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    padding: 2,
    flexDirection: 'row',
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    left: 2,
    borderRadius: 9,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    zIndex: 1,
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
})
