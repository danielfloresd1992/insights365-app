/*  LOS COLORES DE LA APP
 *
 *  Los mismos del portal web de insights365 (src/index.css: --color-portal-* en .portal y en .dark), para que la app y
 *  la web se vean de la misma casa. El acento es el verde de la casa: #177406 en claro, #29c50c en oscuro.
 *
 *  page     el fondo de cada pantalla
 *  surface  el de las tarjetas y la barra de pestañas
 *  line     los bordes y separadores
 *  text     la tinta (en la web, portal-ink)
 *  muted    el texto secundario y los iconos de las pestañas sin elegir
 *  tint     el acento: la pestaña elegida, los enlaces
 */
const light = {
  page: '#f4eee1',
  surface: '#fffdf7',
  line: '#e5dac4',
  text: '#2f2a1e',
  muted: '#564e40',
  tint: '#177406',
};

const dark = {
  page: '#1c1913',
  surface: '#25211a',
  line: '#3a342a',
  text: '#f5f0e3',
  muted: '#b3aa96',
  tint: '#29c50c',
};

export default {
  light: { ...light, background: light.page, tabIconDefault: light.muted, tabIconSelected: light.tint },
  dark: { ...dark, background: dark.page, tabIconDefault: dark.muted, tabIconSelected: dark.tint },
};
