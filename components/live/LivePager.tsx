import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bell, Layers } from 'lucide-react-native'
import AccountButton from '@/components/AccountButton'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { hapticSelection } from '@/libs/haptics'
import { useCopy } from '@/libs/i18n'
import AlertWall from './AlertWall/AlertWall'
import LiveSwipeHint, { hasSeenLiveSwipeHint, markLiveSwipeHintSeen } from './LiveSwipeHint'
import TablesViewer from './TablesViewer/TablesViewer'

/*  LAS DOS SECCIONES DE «EN VIVO», DESLIZABLES CON EL DEDO
 *
 *  Página 0: Muro de alertas en vivo (AlertWall)
 *  Página 1: Croquis de mesas en vivo (TablesViewer)
 *
 *  Cabecera compacta única: título «En vivo» a la izquierda y, a la derecha, un toggle animado (Alertas ↔ Croquis)
 *  junto al menú hamburguesa, liberando una fila entera de pantalla para el contenido.
 */

const TOGGLE_WIDTH = 86
const THUMB_WIDTH = 40
const THUMB_TRAVEL = TOGGLE_WIDTH - THUMB_WIDTH - 6

export default function LivePager() {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const insets = useSafeAreaInsets()
  const { text } = useCopy()
  const windowSize = useWindowDimensions()
  const [pageWidth, setPageWidth] = useState(windowSize.width)
  const [activeIndex, setActiveIndex] = useState(0)
  const [showSwipeHint, setShowSwipeHint] = useState(false)
  const lastIndexRef = useRef(0)
  const pagerRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const progress = useRef(new Animated.Value(0)).current

  // Muestra una sola vez la guía de deslizamiento tras iniciar sesión
  useEffect(() => {
    let alive = true
    void hasSeenLiveSwipeHint().then(seen => {
      if (alive && !seen) setShowSwipeHint(true)
    })
    return () => {
      alive = false
    }
  }, [])

  // Si cambia el ancho (giro de pantalla o ventana web), mantiene alineada la página activa
  useEffect(() => {
    if (pageWidth <= 0) return
    pagerRef.current?.scrollTo({ x: activeIndex * pageWidth, animated: false })
  }, [pageWidth]) // eslint-disable-line react-hooks/exhaustive-deps

  const goTo = useCallback(
    (index: number) => {
      if (showSwipeHint) {
        setShowSwipeHint(false)
        void markLiveSwipeHintSeen()
      }
      if (lastIndexRef.current !== index) {
        lastIndexRef.current = index
        hapticSelection()
      }
      setActiveIndex(index)
      pagerRef.current?.scrollTo({ x: index * pageWidth, animated: true })
      Animated.spring(progress, { toValue: index, useNativeDriver: true, speed: 20, bounciness: 6 }).start()
    },
    [pageWidth, progress, showSwipeHint],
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

  const thumbTranslate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, THUMB_TRAVEL],
  })

  return (
    <View
      style={[styles.root, { backgroundColor: palette.page, paddingTop: Math.max(8, insets.top + 4) }]}
      onLayout={event => {
        const nextWidth = Math.round(event.nativeEvent.layout.width)
        if (nextWidth > 0 && Math.abs(nextWidth - pageWidth) > 1) setPageWidth(nextWidth)
      }}
    >
      {/* Cabecera única: En vivo + Toggle compacto (Alertas ↔ Croquis) + Menú hamburguesa */}
      <View style={[styles.header, { borderBottomColor: palette.line, backgroundColor: palette.page }]}>
        <View style={styles.titleGroup}>
          <Text style={[styles.title, { color: palette.text }]}>{text.tabs.live}</Text>
          <Text style={[styles.activeTag, { color: palette.muted }]}>
            {activeIndex === 0 ? 'Alertas' : 'Croquis'}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <Pressable
            accessibilityRole='switch'
            accessibilityState={{ checked: activeIndex === 1 }}
            accessibilityLabel={activeIndex === 0 ? 'Cambiar a Croquis' : 'Cambiar a Alertas en vivo'}
            onPress={() => goTo(activeIndex === 0 ? 1 : 0)}
            style={[styles.toggleTrack, { backgroundColor: palette.ctl, borderColor: palette.line }]}
          >
            <Animated.View
              pointerEvents='none'
              style={[
                styles.toggleThumb,
                {
                  backgroundColor: '#29c50c',
                  transform: [{ translateX: thumbTranslate }],
                },
              ]}
            />
            <View style={styles.toggleIconSlot}>
              <Bell size={16} color={activeIndex === 0 ? '#2f2a1e' : palette.muted} strokeWidth={2.3} />
            </View>
            <View style={styles.toggleIconSlot}>
              <Layers size={16} color={activeIndex === 1 ? '#2f2a1e' : palette.muted} strokeWidth={2.3} />
            </View>
          </Pressable>

          <AccountButton />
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

      {showSwipeHint ? (
        <LiveSwipeHint
          onDismiss={openCroquis => {
            setShowSwipeHint(false)
            if (openCroquis) goTo(1)
          }}
        />
      ) : null}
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
    paddingLeft: 16,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  activeTag: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toggleTrack: {
    width: TOGGLE_WIDTH,
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    padding: 2,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  toggleThumb: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    left: 2,
    width: THUMB_WIDTH,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.16,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleIconSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
})
