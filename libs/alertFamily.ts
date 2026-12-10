import type { SymbolViewProps } from 'expo-symbols'
import type { FamilyLookId } from '@/constants/Colors'

/*  A QUÉ FAMILIA PERTENECE UNA ALERTA, SU NOMBRE Y SU ICONO
 *
 *  Adaptación de src/libs/alertFamily.ts de insights365.
 *  Agrupa las categorías del catálogo (Menu.category) en las seis familias de «Lo que se vigila», o «otra» con una
 *  campana si no encaja. Los colores viven en constants/Colors.ts (FAMILY_COLORS).
 */

export type FamilyId = Exclude<FamilyLookId, 'otra'>

export type FamilyLook = {
  id: FamilyLookId
  label: string | null
  icon: SymbolViewProps['name']
}

const CATEGORY_FAMILY: Record<string, FamilyId> = {
  delay: 'demoras',
  client: 'clientes',
  employee: 'personal',
  'seguimiento-de-personal': 'personal',
  food: 'comida',
  protocol: 'protocolo',
  localIncident: 'local',
  incident: 'local',
  merchandise: 'local',
  door: 'local',
  trash: 'local',
  failed: 'local',
  perimeter: 'local',
}

const FAMILY_META: Record<FamilyLookId, { label: string | null; icon: SymbolViewProps['name'] }> = {
  demoras: { label: 'Demoras', icon: { ios: 'clock', android: 'schedule', web: 'schedule' } },
  clientes: { label: 'Clientes', icon: { ios: 'person', android: 'person', web: 'person' } },
  personal: { label: 'Personal', icon: { ios: 'person.2', android: 'group', web: 'group' } },
  comida: { label: 'Comida y devoluciones', icon: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' } },
  protocolo: { label: 'Protocolo', icon: { ios: 'checklist', android: 'checklist', web: 'checklist' } },
  local: { label: 'Local y cámaras', icon: { ios: 'video', android: 'videocam', web: 'videocam' } },
  otra: { label: null, icon: { ios: 'bell', android: 'notifications', web: 'notifications' } },
}

export function alertFamily(category: string | null | undefined): FamilyLook {
  const id: FamilyLookId = (category && CATEGORY_FAMILY[category]) || 'otra'
  return { id, ...FAMILY_META[id] }
}
