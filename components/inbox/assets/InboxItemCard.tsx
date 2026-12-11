import { Image, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated'
import { ChevronRight } from 'lucide-react-native'
import type { InboxNotification } from '@/ajax/inbox.ajax'
import { PressScale } from '@/components/motion/AnimatedPrimitives'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { presentNotification } from '../strategies'

/*  UNA TARJETA DE AVISO EN LA BANDEJA
 *
 *  Pinta cualquier tipo de notificación usando exclusivamente lo que devuelve su estrategia (`presentNotification`).
 */

type InboxItemCardProps = {
  item: InboxNotification
  whenLabel: string
  onPress: (item: InboxNotification) => void
}

export default function InboxItemCard({ item, whenLabel, onPress }: InboxItemCardProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const presentation = presentNotification(item)
  const Icon = presentation.icon
  const accent = scheme === 'dark' ? presentation.darkColor : presentation.lightColor
  const unread = !item.read

  return (
    <Animated.View entering={FadeInDown.duration(220)} layout={LinearTransition.springify()}>
      <PressScale
        accessibilityRole='button'
        scaleTo={0.98}
        onPress={() => onPress(item)}
        style={[
          styles.card,
          {
            backgroundColor: unread ? palette.surface : palette.ctl,
            borderColor: unread ? palette.ring : palette.line,
          },
        ]}
      >
      <View style={styles.topRow}>
        <View style={[styles.iconBox, { backgroundColor: presentation.softBg }]}>
          <Icon size={17} color={accent} strokeWidth={2.2} />
        </View>

        <View style={styles.main}>
          <View style={styles.metaRow}>
            <View style={styles.badgeGroup}>
              {unread ? <View style={[styles.unreadDot, { backgroundColor: '#29c50c' }]} /> : null}
              <Text style={[styles.badgeText, { color: accent }]}>{presentation.badgeLabel.toUpperCase()}</Text>
            </View>
            <Text style={[styles.when, { color: palette.muted }]}>{whenLabel}</Text>
          </View>

          <Text style={[styles.place, { color: palette.text }]} numberOfLines={1}>
            {presentation.place}
          </Text>
          <Text style={[styles.headline, { color: unread ? palette.text : palette.muted }]} numberOfLines={2}>
            {presentation.headline}
          </Text>
        </View>

        {presentation.thumbnail ? (
          <Image source={{ uri: presentation.thumbnail }} style={[styles.thumb, { backgroundColor: palette.soft }]} resizeMode='cover' />
        ) : null}
      </View>

      <View style={[styles.footerRow, { borderTopColor: palette.line }]}>
        <Text style={[styles.actionHint, { color: accent }]}>{presentation.actionHint}</Text>
        <ChevronRight size={15} color={accent} strokeWidth={2.2} />
      </View>
      </PressScale>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  main: {
    flex: 1,
    gap: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  when: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  place: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 1,
  },
  headline: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 10,
  },
  footerRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  actionHint: {
    fontSize: 12.5,
    fontWeight: '700',
  },
})
