import { useMemo, useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated'
import { SymbolView } from 'expo-symbols'
import type { Novelty } from '@/ajax/novelty.ajax'
import Colors, { FAMILY_COLORS } from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { alertFamily } from '@/libs/alertFamily'
import { formatDuration } from '@/libs/formatDuration'
import { hapticLight } from '@/libs/haptics'
import { imageUrl } from '@/libs/imageUrl'
import { galleryPhotos } from '../hook/galleryItems'
import { noteOf } from '../hook/note'
import { clockOf, titleOf } from '../hook/timeline'
import ImageViewerModal from './ImageViewerModal'

/*  UNA ALERTA DEL MURO, EN SU LÍNEA DE TIEMPO
 *
 *  Replica el diseño móvil de WallTimeline.tsx de insights365:
 *  - A la izquierda, la raya vertical con el círculo e icono de la familia en su color.
 *  - Tarjeta con la foto 16:9 arriba (marca «Ayer» en ocre si aplica, contador de fotos si hay varias y marca de
 *    vídeo si trae videoUrl). Pulsar la foto abre ImageViewerModal.
 *  - Cabecera con la hora, nombre del establecimiento y familia.
 *  - Título de la alerta, pastillas de detalles (mesa, plato, duración, turno) y banda inferior «Nota del monitoreo»
 *    desplegable cuando el texto supera dos líneas.
 */

type WallAlertCardProps = {
  novelty: Novelty
  place: string
  fromYesterday: boolean
}

export default function WallAlertCard({ novelty, place, fromYesterday }: WallAlertCardProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const family = alertFamily(novelty.alert?.category)
  const familyColor = FAMILY_COLORS[scheme][family.id]

  const duration = novelty.period ? formatDuration(novelty.period.start, novelty.period.end) : null
  const title = titleOf(novelty)
  const shift = novelty.shift === 'day' ? 'Turno diurno' : novelty.shift === 'night' ? 'Turno nocturno' : null
  const details = [
    novelty.table ? `Mesa ${novelty.table}` : null,
    novelty.nameDish,
    duration ? `Duró ${duration}` : null,
    shift,
  ].filter((entry): entry is string => Boolean(entry))

  const clock = clockOf(novelty.date)
  const note = useMemo(() => noteOf(novelty), [novelty])
  const photo = imageUrl(novelty.imageToShare || novelty.images?.[0]?.url)
  const gallery = useMemo(() => galleryPhotos(novelty), [novelty])
  const [viewerOpen, setViewerOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)

  const subheading = [place, [fromYesterday ? 'Ayer' : null, clock].filter(Boolean).join(' ')].filter(Boolean).join(' · ')

  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      layout={LinearTransition.springify()}
      style={styles.row}
    >
      <View style={styles.rail}>
        <View style={[styles.railLine, { backgroundColor: palette.line }]} />
        <View
          style={[
            styles.railBadge,
            {
              backgroundColor: palette.page,
              borderColor: familyColor,
              shadowColor: palette.page,
            },
          ]}
        >
          <SymbolView name={family.icon} tintColor={familyColor} size={15} />
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
        {photo && gallery.length > 0 ? (
          <Pressable
            accessibilityRole='button'
            accessibilityLabel={`Ver imágenes: ${title}`}
            onPress={() => {
              hapticLight()
              setViewerOpen(true)
            }}
            style={[styles.mediaBox, { backgroundColor: palette.soft }]}
          >
            <Image source={{ uri: photo }} style={styles.mediaImage} resizeMode='cover' />
            {fromYesterday ? (
              <View style={styles.yesterdayPill}>
                <SymbolView name={{ ios: 'clock.arrow.circlepath', android: 'history', web: 'history' }} tintColor='#2b2418' size={12} />
                <Text style={styles.yesterdayText}>AYER</Text>
              </View>
            ) : null}
            <View style={styles.bottomBadges}>
              {novelty.videoUrl ? (
                <View style={styles.darkPill}>
                  <SymbolView name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }} tintColor='#ffffff' size={12} />
                  <Text style={styles.darkPillText}>Vídeo</Text>
                </View>
              ) : null}
              {gallery.length > 1 ? (
                <View style={styles.darkPill}>
                  <SymbolView name={{ ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' }} tintColor='#ffffff' size={12} />
                  <Text style={styles.darkPillText}>{gallery.length} imágenes</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        ) : (
          <View style={[styles.mediaBox, styles.noMedia, { backgroundColor: palette.soft }]}>
            <SymbolView name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }} tintColor={palette.muted} size={26} />
            {fromYesterday ? (
              <View style={styles.yesterdayPill}>
                <SymbolView name={{ ios: 'clock.arrow.circlepath', android: 'history', web: 'history' }} tintColor='#2b2418' size={12} />
                <Text style={styles.yesterdayText}>AYER</Text>
              </View>
            ) : null}
          </View>
        )}

        <View style={styles.body}>
          <View style={styles.metaRow}>
            {clock ? <Text style={[styles.clock, { color: palette.text }]}>{clock}</Text> : null}
            <Text style={[styles.place, { color: palette.text }]} numberOfLines={1}>
              {place}
            </Text>
            {family.label ? (
              <View style={styles.familyChip}>
                <SymbolView name={family.icon} tintColor={familyColor} size={13} />
                <Text style={[styles.familyLabel, { color: palette.muted }]}>{family.label.toUpperCase()}</Text>
              </View>
            ) : null}
          </View>

          <Text style={[styles.title, { color: palette.text }]}>{title}</Text>

          {details.length > 0 ? (
            <View style={styles.detailsRow}>
              {details.map(detail => (
                <View key={detail} style={[styles.detailPill, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
                  <Text style={[styles.detailText, { color: palette.text }]}>{detail}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {note ? (
          <Pressable
            onPress={() => {
              hapticLight()
              setNoteOpen(open => !open)
            }}
            style={[styles.noteBand, { backgroundColor: palette.ctl, borderTopColor: palette.line }]}
          >
            <SymbolView name={{ ios: 'text.bubble', android: 'chat_bubble_outline', web: 'chat_bubble_outline' }} tintColor={palette.muted} size={15} />
            <View style={styles.noteContent}>
              <Text style={[styles.noteText, { color: palette.text }]} numberOfLines={noteOpen ? undefined : 2}>
                <Text style={[styles.notePrefix, { color: palette.muted }]}>NOTA DEL MONITOREO  </Text>
                {note}
              </Text>
              {note.length > 90 ? (
                <Text style={[styles.noteToggle, { color: palette.text }]}>
                  {noteOpen ? 'Ver menos' : 'Ver nota completa'}
                </Text>
              ) : null}
            </View>
          </Pressable>
        ) : null}
      </View>

      {viewerOpen && gallery.length > 0 ? (
        <ImageViewerModal
          visible={viewerOpen}
          items={gallery}
          heading={title}
          subheading={subheading}
          onClose={() => setViewerOpen(false)}
        />
      ) : null}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 12,
  },
  rail: {
    width: 30,
    alignItems: 'center',
  },
  railLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
  },
  railBadge: {
    marginTop: 12,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    flex: 1,
    marginLeft: 6,
    marginBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  mediaBox: {
    width: '100%',
    aspectRatio: 16 / 9,
    position: 'relative',
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  noMedia: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  yesterdayPill: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#e9b949',
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  yesterdayText: {
    color: '#2b2418',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  bottomBadges: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    gap: 6,
  },
  darkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.68)',
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  darkPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
  },
  body: {
    padding: 14,
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 10,
    rowGap: 4,
  },
  clock: {
    fontSize: 14.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  place: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  familyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  familyLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '600',
    lineHeight: 22,
  },
  detailsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  detailPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  detailText: {
    fontSize: 12,
    fontWeight: '500',
  },
  noteBand: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  noteContent: {
    flex: 1,
    gap: 4,
  },
  notePrefix: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  noteText: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  noteToggle: {
    fontSize: 12.5,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
})
