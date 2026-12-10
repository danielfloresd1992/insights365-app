import { useState } from 'react'
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ArrowRight, Maximize2, X } from 'lucide-react-native'
import type { InboxNotification } from '@/ajax/inbox.ajax'
import ImageViewerModal from '@/components/live/AlertWall/assets/ImageViewerModal'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import type { NotificationPresentation } from '../strategies'
import WhatsAppTextRN from './WhatsAppTextRN'

/*  MODAL DE DETALLE DE UNA ALERTA DE AVISOS
 *
 *  Lo abre la estrategia `noveltyAlertStrategy` al pulsar una alerta de demora o incidencia.
 *  Enseña la foto principal (ampliable al tocarla), la categoría, el local, el título/mesa, fecha y hora exacta,
 *  la descripción formateada de WhatsApp y acceso directo al muro en vivo.
 */

type AlertDetailModalProps = {
  item: InboxNotification
  presentation: NotificationPresentation
  whenRelative: string
  onGoToWall: () => void
  onClose: () => void
}

function fullDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export default function AlertDetailModal({
  item,
  presentation,
  whenRelative,
  onGoToWall,
  onClose,
}: AlertDetailModalProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const insets = useSafeAreaInsets()
  const [zoomOpen, setZoomOpen] = useState(false)

  const Icon = presentation.icon
  const accent = scheme === 'dark' ? presentation.darkColor : presentation.lightColor
  const description = item.meta?.description?.trim() || null
  const fullWhen = fullDateTime(item.createdAt)

  return (
    <Modal visible animationType='slide' transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={() => undefined}
          style={[
            styles.sheet,
            {
              backgroundColor: palette.surface,
              borderColor: palette.ring,
              paddingBottom: Math.max(20, insets.bottom + 14),
            },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: palette.ring }]} />

          {/* Cabecera con etiqueta de tipo y botón cerrar */}
          <View style={styles.header}>
            <View style={[styles.kindPill, { backgroundColor: presentation.softBg }]}>
              <Icon size={14} color={accent} strokeWidth={2.2} />
              <Text style={[styles.kindText, { color: accent }]}>{presentation.badgeLabel.toUpperCase()}</Text>
            </View>
            <Pressable
              accessibilityRole='button'
              accessibilityLabel='Cerrar'
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: palette.ctl, borderColor: palette.line }]}
            >
              <X size={18} color={palette.text} strokeWidth={2.2} />
            </Pressable>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            {/* Foto principal ampliable */}
            {presentation.thumbnail ? (
              <Pressable onPress={() => setZoomOpen(true)} style={styles.photoBox}>
                <Image source={{ uri: presentation.thumbnail }} style={styles.photo} resizeMode='cover' />
                <View style={styles.zoomBadge}>
                  <Maximize2 size={13} color='#ffffff' strokeWidth={2.2} />
                  <Text style={styles.zoomText}>Ampliar</Text>
                </View>
              </Pressable>
            ) : (
              <View style={[styles.noPhoto, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
                <Text style={[styles.noPhotoText, { color: palette.muted }]}>Sin foto</Text>
              </View>
            )}

            {/* Local, alerta y hora */}
            <View style={styles.metaBlock}>
              <Text style={[styles.place, { color: palette.text }]}>{presentation.place}</Text>
              <Text style={[styles.headline, { color: palette.text }]}>{presentation.headline}</Text>
              <Text style={[styles.when, { color: palette.muted }]}>
                {[whenRelative, fullWhen].filter(Boolean).join(' · ')}
              </Text>
            </View>

            {/* Descripción con formato WhatsApp */}
            <View style={[styles.descCard, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
              <Text style={[styles.descLabel, { color: palette.muted }]}>DESCRIPCIÓN</Text>
              {description ? (
                <WhatsAppTextRN text={description} />
              ) : (
                <Text style={[styles.noDesc, { color: palette.muted }]}>Esta alerta no trae descripción.</Text>
              )}
            </View>
          </ScrollView>

          {/* Acciones inferiores */}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole='button'
              onPress={onGoToWall}
              style={[styles.primaryBtn, { backgroundColor: palette.text }]}
            >
              <Text style={[styles.primaryBtnText, { color: palette.page }]}>Ver todas en el muro</Text>
              <ArrowRight size={16} color={palette.page} strokeWidth={2.3} />
            </Pressable>
            <Pressable
              accessibilityRole='button'
              onPress={onClose}
              style={[styles.secondaryBtn, { backgroundColor: palette.ctl, borderColor: palette.ring }]}
            >
              <Text style={[styles.secondaryBtnText, { color: palette.text }]}>Cerrar</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>

      {zoomOpen && presentation.thumbnail ? (
        <ImageViewerModal
          visible
          items={[{ src: presentation.thumbnail, caption: presentation.headline }]}
          heading={presentation.headline}
          subheading={`${presentation.place} · ${whenRelative}`}
          onClose={() => setZoomOpen(false)}
        />
      ) : null}
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 16, 12, 0.62)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    maxHeight: '90%',
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  kindPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  kindText: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 14,
  },
  photoBox: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#14110c',
    position: 'relative',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  zoomBadge: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  zoomText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '700',
  },
  noPhoto: {
    height: 92,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noPhotoText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  metaBlock: {
    gap: 3,
  },
  place: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  headline: {
    fontSize: 15.5,
    fontWeight: '600',
    lineHeight: 21,
  },
  when: {
    fontSize: 12.5,
    marginTop: 2,
  },
  descCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  descLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  noDesc: {
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 6,
  },
  primaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
})
