import { useState, type ComponentProps, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { ACCESS, MARK_BARS } from './accessTheme'

/*  LAS PIEZAS DE LAS PANTALLAS DE ACCESO (accessUi.tsx del portal, en React Native). Solo pintan.
 *
 *  Las comparten entrar y pedir el enlace: la marca, la cabecera del formulario, el campo con su icono y su error, el
 *  ojo de la contraseña, el botón verde con su rueda, el botón de contorno y los avisos en rojo claro o en verde.
 */

type IconName = SymbolViewProps['name']

// ICONS = «los iconos de trazo del portal, como símbolos del sistema»: SF Symbols en iPhone, Material en Android y web
export const ICONS = {
  mail: { ios: 'envelope', android: 'mail', web: 'mail' },
  lock: { ios: 'lock', android: 'lock', web: 'lock' },
  eye: { ios: 'eye', android: 'visibility', web: 'visibility' },
  eyeOff: { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' },
  arrowRight: { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' },
  arrowLeft: { ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' },
} satisfies Record<string, IconName>

export function Icon({ name, color, size = 20 }: { name: IconName; color: string; size?: number }) {
  return <SymbolView name={name} tintColor={color} size={size} />
}

// BrandMark = «el símbolo de insights365: tres barras que suben»
export function BrandMark() {
  return (
    <View style={styles.mark} accessible={false}>
      {MARK_BARS.map(bar => (
        <View key={bar.height} style={[styles.markBar, { height: bar.height, backgroundColor: bar.color }]} />
      ))}
    </View>
  )
}

// FormIntro = «la cabecera de cada formulario: la etiqueta con su punto vivo, el título y la entrada»
export function FormIntro({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <View>
      <View style={styles.eyebrow}>
        <View style={styles.liveDot} />
        <Text style={styles.eyebrowText}>{eyebrow}</Text>
      </View>
      <Text style={styles.title} role='heading'>
        {title}
      </Text>
      {children ? <Text style={styles.intro}>{children}</Text> : null}
    </View>
  )
}

// FieldError = «el error de un campo, debajo de él»
export function FieldError({ children }: { children: ReactNode }) {
  return (
    <Text style={styles.fieldError} role='alert'>
      {children}
    </Text>
  )
}

// FormAlert = «un aviso del formulario entero: rojo claro si algo falló, verde si algo salió bien»
export function FormAlert({ tone, children }: { tone: 'error' | 'success'; children: ReactNode }) {
  const error = tone === 'error'
  return (
    <Text role={error ? 'alert' : 'status'} style={[styles.alert, error ? styles.alertError : styles.alertSuccess]}>
      {children}
    </Text>
  )
}

// FieldProps = «un campo del formulario»: su etiqueta, su icono, su error y, si es contraseña, el ojo
type FieldProps = Omit<TextInputProps, 'style'> & {
  label: string
  icon: IconName
  error?: string
  // aside = «lo que va a la derecha de la etiqueta» (el enlace de recuperar la contraseña)
  aside?: ReactNode
  // eye = «el campo es una contraseña con su ojo»: si se ve en claro y qué hacer al pulsarlo
  eye?: { visible: boolean; onToggle: () => void }
  // inputRef = «para llevar el foco a este campo desde el anterior» (en RN 0.88 TextInput es una función: el tipo de
  // su instancia sale de sus props)
  inputRef?: ComponentProps<typeof TextInput>['ref']
}

// Field = «la etiqueta a la vista, el campo con su icono (verde con el foco, rojo claro con error) y el error debajo»
export function Field({ label, icon, error, aside, eye, inputRef, ...input }: FieldProps) {
  const [focused, setFocused] = useState(false)
  const borderColor = error ? ACCESS.error : focused ? ACCESS.green : ACCESS.fieldLine
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {aside}
      </View>
      <View style={[styles.inputBox, { borderColor }, focused && styles.inputFocused]}>
        <View style={styles.inputIcon} pointerEvents='none'>
          <Icon name={icon} color={ACCESS.faint} />
        </View>
        <TextInput
          ref={inputRef}
          {...input}
          aria-label={label}
          aria-invalid={Boolean(error)}
          secureTextEntry={eye ? !eye.visible : input.secureTextEntry}
          placeholderTextColor={ACCESS.faint}
          selectionColor={ACCESS.green}
          onFocus={event => {
            setFocused(true)
            input.onFocus?.(event)
          }}
          onBlur={event => {
            setFocused(false)
            input.onBlur?.(event)
          }}
          style={[styles.input, eye && styles.inputWithEye]}
        />
        {eye ? (
          <Pressable
            onPress={eye.onToggle}
            role='button'
            aria-pressed={eye.visible}
            aria-label={eye.visible ? 'Ocultar la contraseña' : 'Mostrar la contraseña'}
            hitSlop={4}
            style={({ pressed }) => [styles.eye, pressed && styles.pressed]}
          >
            <Icon name={eye.visible ? ICONS.eyeOff : ICONS.eye} color={ACCESS.soft} />
          </Pressable>
        ) : null}
      </View>
      {error ? <FieldError>{error}</FieldError> : null}
    </View>
  )
}

// SubmitButton = «el botón verde del formulario, con la tinta encima: la flecha, o la rueda mientras se envía»
export function SubmitButton({ pending, pendingLabel, label, onPress }: { pending: boolean; pendingLabel: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={pending}
      role='button'
      aria-busy={pending}
      style={({ pressed }) => [styles.submit, pending && styles.submitPending, pressed && styles.pressed]}
    >
      {pending ? <ActivityIndicator color={ACCESS.ink} size='small' /> : null}
      <Text style={styles.submitText}>{pending ? pendingLabel : label}</Text>
      {pending ? null : <Icon name={ICONS.arrowRight} color={ACCESS.ink} />}
    </Pressable>
  )
}

// OutlineButton = «el botón que no es el principal: el contorno marfil sobre la tinta»
export function OutlineButton({ label, onPress, disabled, children }: { label: string; onPress: () => void; disabled?: boolean; children?: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      role='button'
      aria-label={label}
      style={({ pressed }) => [styles.outline, disabled && styles.disabled, pressed && styles.pressed]}
    >
      {children ?? <Text style={styles.outlineText}>{label}</Text>}
    </Pressable>
  )
}

// TextLink = «un enlace dentro del texto, en marfil y subrayado en verde»
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Text role='link' onPress={onPress} style={styles.textLink} suppressHighlighting={false}>
      {label}
    </Text>
  )
}


const styles = StyleSheet.create({
  mark: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 20 },
  markBar: { width: 5, borderRadius: 2 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, borderRadius: 999, backgroundColor: ACCESS.chip, borderWidth: 1, borderColor: ACCESS.divider, paddingHorizontal: 12, paddingVertical: 4 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: ACCESS.green },
  eyebrowText: { color: ACCESS.soft, fontSize: 12, fontWeight: '500' },
  title: { marginTop: 20, color: ACCESS.ivory, fontSize: 34, lineHeight: 40, fontWeight: '600', letterSpacing: -0.8 },
  intro: { marginTop: 8, color: ACCESS.soft, fontSize: 16, lineHeight: 24 },
  field: { marginTop: 20 },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 16 },
  label: { color: ACCESS.ivory, fontSize: 14, fontWeight: '600' },
  inputBox: { marginTop: 8, height: 48, borderRadius: 8, borderWidth: 1, backgroundColor: ACCESS.field, justifyContent: 'center' },
  inputFocused: { shadowColor: ACCESS.green, shadowOpacity: 0.35, shadowRadius: 3, shadowOffset: { width: 0, height: 0 } },
  inputIcon: { position: 'absolute', left: 14 },
  input: { height: '100%', paddingLeft: 44, paddingRight: 14, color: ACCESS.ivory, fontSize: 15.5, outlineWidth: 0 },
  inputWithEye: { paddingRight: 48 },
  eye: { position: 'absolute', right: 4, width: 40, height: 40, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  fieldError: { marginTop: 6, color: ACCESS.error, fontSize: 14 },
  alert: { marginTop: 24, borderRadius: 8, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, lineHeight: 21 },
  alertError: { color: ACCESS.error, backgroundColor: 'rgba(244,162,156,0.10)', borderColor: 'rgba(244,162,156,0.30)' },
  alertSuccess: { color: ACCESS.successText, backgroundColor: 'rgba(41,197,12,0.10)', borderColor: 'rgba(41,197,12,0.35)' },
  submit: { marginTop: 32, height: 48, borderRadius: 8, backgroundColor: ACCESS.green, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  submitPending: { opacity: 0.7 },
  submitText: { color: ACCESS.ink, fontSize: 16, fontWeight: '600' },
  outline: { height: 48, borderRadius: 8, borderWidth: 1, borderColor: ACCESS.fieldLine, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  outlineText: { color: ACCESS.ivory, fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.75 },
  textLink: { color: ACCESS.ivory, fontWeight: '600', textDecorationLine: 'underline', textDecorationColor: ACCESS.green },
})

