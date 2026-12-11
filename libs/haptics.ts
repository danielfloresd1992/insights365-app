import * as Haptics from 'expo-haptics'
import { Platform } from 'react-native'

/*  VIBRACIÓN HÁPTICA NATIVA (segura en web)
 *
 *  En iOS y Android da una respuesta táctil sutil al cambiar de pestaña, deslizar un reporte, tocar una mesa del
 *  croquis o marcar avisos leídos. En web no hace nada.
 */

const NATIVE = Platform.OS !== 'web'

export function hapticSelection(): void {
  if (!NATIVE) return
  void Haptics.selectionAsync().catch(() => {})
}

export function hapticLight(): void {
  if (!NATIVE) return
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
}

export function hapticSuccess(): void {
  if (!NATIVE) return
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
}
