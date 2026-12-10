/*  LOS COLORES DE LAS PANTALLAS DE ACCESO, los mismos del portal web (src/routes/access/assets/accessStyles.ts y
 *  accessUi.tsx de insights365): el formulario sobre la tinta de Amazonas, con la letra en marfil y el verde de la
 *  casa. No cambian con el tema claro u oscuro del teléfono, igual que /acceso en la web.
 */
export const ACCESS = {
  // ink = «el fondo: la tinta de Amazonas»; field = «el campo, algo más claro»; fieldLine = «su borde»
  ink: '#2f2a1e',
  field: '#3a3528',
  fieldLine: '#8b8577',
  // ivory = «la letra principal»; soft = «la secundaria»; faint = «iconos y textos de relleno»
  ivory: '#fbf8f0',
  soft: '#ddd3bd',
  faint: '#b3aa96',
  // green = «el verde de la casa: el botón, el foco y el punto vivo»
  green: '#29c50c',
  // error = «el rojo de los errores sobre la tinta» (el #bf3330 de siempre no se lee en fondo oscuro)
  error: '#f4a29c',
  successText: '#c9f0bf',
  // divider = «la raya fina entre el formulario y el pie»
  divider: 'rgba(255,255,255,0.10)',
  chip: 'rgba(255,255,255,0.06)',
} as const

// MARK_BARS = «las tres barras del símbolo de insights365: verde, ocre y cobre» (BrandMark.tsx del portal)
export const MARK_BARS = [
  { height: 9, color: '#29c50c' },
  { height: 14, color: '#d9a441' },
  { height: 19, color: '#b5763b' },
]
