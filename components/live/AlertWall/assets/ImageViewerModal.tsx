import { type ComponentRef, useRef, useState } from 'react'
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SymbolView } from 'expo-symbols'
import type { GalleryPhoto } from '../hook/galleryItems'

/*  VISOR A PANTALLA COMPLETA DE LAS FOTOS DE UNA ALERTA
 *
 *  Se abre al pulsar la foto de una tarjeta del muro. Permite deslizar horizontalmente entre todas las fotos de la
 *  secuencia («Enviada al grupo», «Inicio», «Secuencia», «Fin») con su contador y rótulo.
 */

type ImageViewerModalProps = {
  visible: boolean
  items: GalleryPhoto[]
  heading: string
  subheading: string
  onClose: () => void
}

export default function ImageViewerModal({ visible, items, heading, subheading, onClose }: ImageViewerModalProps) {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const [index, setIndex] = useState(0)
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)

  const current = items[index] ?? items[0] ?? null

  const jumpTo = (target: number) => {
    const clamped = Math.max(0, Math.min(items.length - 1, target))
    setIndex(clamped)
    scroller.current?.scrollTo({ x: clamped * width, animated: true })
  }

  return (
    <Modal visible={visible} animationType='fade' transparent onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.backdrop, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.header}>
          <View style={styles.titles}>
            <Text style={styles.heading} numberOfLines={2}>
              {heading}
            </Text>
            {subheading ? (
              <Text style={styles.subheading} numberOfLines={1}>
                {subheading}
              </Text>
            ) : null}
          </View>
          <Pressable accessibilityRole='button' accessibilityLabel='Cerrar' onPress={onClose} style={styles.closeBtn}>
            <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor='#f5f0e3' size={20} />
          </Pressable>
        </View>

        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={event => {
            if (!width) return
            const nextIndex = Math.round(event.nativeEvent.contentOffset.x / width)
            setIndex(Math.max(0, Math.min(items.length - 1, nextIndex)))
          }}
          style={styles.pager}
        >
          {items.map(photo => (
            <View key={photo.src} style={[styles.slide, { width, height: Math.max(240, height - 210) }]}>
              <Image source={{ uri: photo.src }} style={styles.image} resizeMode='contain' />
            </View>
          ))}
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.captionRow}>
            <Text style={styles.caption} numberOfLines={2}>
              {current?.caption ?? ''}
            </Text>
            {items.length > 1 ? (
              <Text style={styles.counter}>
                {index + 1} de {items.length}
              </Text>
            ) : null}
          </View>

          {items.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
              {items.map((photo, thumbIndex) => {
                const active = thumbIndex === index
                return (
                  <Pressable
                    key={photo.src}
                    onPress={() => jumpTo(thumbIndex)}
                    style={[styles.thumbBox, active && styles.thumbActive]}
                  >
                    <Image source={{ uri: photo.src }} style={styles.thumbImage} resizeMode='cover' />
                  </Pressable>
                )
              })}
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 16, 12, 0.96)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  heading: {
    color: '#f5f0e3',
    fontSize: 16,
    fontWeight: '700',
  },
  subheading: {
    color: '#b3aa96',
    fontSize: 13,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pager: {
    flex: 1,
  },
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 10,
  },
  captionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  caption: {
    flex: 1,
    color: '#f5f0e3',
    fontSize: 13.5,
    fontWeight: '500',
  },
  counter: {
    color: '#b3aa96',
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  thumbs: {
    gap: 8,
  },
  thumbBox: {
    width: 56,
    height: 40,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    opacity: 0.65,
  },
  thumbActive: {
    borderColor: '#29c50c',
    opacity: 1,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
})
