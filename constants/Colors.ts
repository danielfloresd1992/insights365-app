/*  LOS COLORES DE LA APP
 *
 *  Los mismos del portal web de insights365 (src/index.css: --color-portal-* y --family-* en .portal y en .dark), para
 *  que la app y la web se vean de la misma casa. El acento es el verde de la casa: #177406 en claro, #29c50c en oscuro.
 *
 *  page      el fondo de cada pantalla
 *  surface   el de las tarjetas y la barra de pestañas
 *  ctl       fondos suaves de controles, notas y fichas
 *  soft      resalte suave y esqueletos de carga
 *  line      los bordes y separadores
 *  ring      bordes un poco más marcados
 *  text      la tinta (en la web, portal-ink)
 *  muted     el texto secundario y los iconos de las pestañas sin elegir
 *  tint      el acento: la pestaña elegida, los enlaces
 *  stageBg   el suelo del croquis de mesas
 *  danger    errores y acciones destructivas
 */
export type FamilyLookId = 'demoras' | 'clientes' | 'personal' | 'comida' | 'protocolo' | 'local' | 'otra';

export const FAMILY_COLORS: Record<'light' | 'dark', Record<FamilyLookId, string>> = {
  light: {
    demoras: '#c0302b',
    clientes: '#946512',
    personal: '#2f2a1e',
    comida: '#9a5d26',
    protocolo: '#66625c',
    local: '#7d621b',
    otra: '#564e40',
  },
  dark: {
    demoras: '#ec6a63',
    clientes: '#e6bc63',
    personal: '#e6dcc6',
    comida: '#dda068',
    protocolo: '#bdb6a8',
    local: '#d2b158',
    otra: '#b3aa96',
  },
};

const light = {
  page: '#f4eee1',
  surface: '#fffdf7',
  ctl: '#f6f0e2',
  soft: '#efe8da',
  line: '#e5dac4',
  ring: '#d5c7a9',
  text: '#2f2a1e',
  muted: '#564e40',
  tint: '#177406',
  stageBg: '#fbf6ea',
  liveText: '#177406',
  liveBg: 'rgba(41, 197, 12, 0.13)',
  liveBorder: 'rgba(41, 197, 12, 0.30)',
  danger: '#bf3330',
  dangerBg: '#fbeceb',
};

const dark = {
  page: '#1c1913',
  surface: '#25211a',
  ctl: '#2a251c',
  soft: '#2f2a21',
  line: '#3a342a',
  ring: '#4a4336',
  text: '#f5f0e3',
  muted: '#b3aa96',
  tint: '#29c50c',
  stageBg: '#221e17',
  liveText: '#8be070',
  liveBg: 'rgba(41, 197, 12, 0.16)',
  liveBorder: 'rgba(41, 197, 12, 0.32)',
  danger: '#f4a29c',
  dangerBg: '#3a1f1c',
};

export default {
  light: { ...light, background: light.page, tabIconDefault: light.muted, tabIconSelected: light.tint },
  dark: { ...dark, background: dark.page, tabIconDefault: dark.muted, tabIconSelected: dark.tint },
};
