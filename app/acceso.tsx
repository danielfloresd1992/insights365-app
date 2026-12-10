import { useRef, type ComponentRef } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import AccessShell from '@/components/access/AccessShell'
import { ACCESS } from '@/components/access/accessTheme'
import { Field, FormAlert, FormIntro, ICONS, SubmitButton } from '@/components/access/accessUi'
import { useLogin } from '@/hooks/useLogin'

/*  ENTRAR (/acceso en el portal web: access.controller.tsx y LoginForm.tsx de insights365)
 *
 *  Solo se puede abrir sin sesión (app/_layout.tsx): con sesión, la app va a las pestañas. El formulario de correo y
 *  contraseña con los mismos textos y errores que la web; la contraseña con su ojo y, en su misma línea, el enlace para
 *  recuperarla, que se lleva el correo escrito. Del correo se pasa a la contraseña con «siguiente» del teclado, y desde
 *  la contraseña se entra con «ir». Al entrar no hay que navegar: el store pasa a «con sesión» y el guard abre En vivo.
 */
export default function AccessScreen() {
  const router = useRouter()
  const form = useLogin()
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null)

  const goToForgot = () => router.push({ pathname: '/recuperar', params: { email: form.email.trim() } })

  return (
    <AccessShell>
      <FormIntro eyebrow='Portal de clientes de Jarvis365' title='Iniciar sesión'>
        Con el correo y la contraseña de tu cuenta de Jarvis365.
      </FormIntro>

      <View style={styles.fields}>
        <Field
          label='Correo'
          icon={ICONS.mail}
          error={form.errors.email}
          value={form.email}
          onChangeText={form.setEmail}
          placeholder='nombre@restaurante.com'
          autoCapitalize='none'
          autoCorrect={false}
          autoComplete='email'
          keyboardType='email-address'
          textContentType='emailAddress'
          returnKeyType='next'
          submitBehavior='submit'
          onSubmitEditing={() => passwordInput.current?.focus()}
        />
        <Field
          inputRef={passwordInput}
          label='Contraseña'
          icon={ICONS.lock}
          error={form.errors.password}
          value={form.password}
          onChangeText={form.setPassword}
          autoCapitalize='none'
          autoCorrect={false}
          autoComplete='current-password'
          textContentType='password'
          returnKeyType='go'
          onSubmitEditing={() => void form.submit()}
          eye={{ visible: form.passwordVisible, onToggle: form.togglePasswordVisible }}
          aside={
            <Text role='link' onPress={goToForgot} style={styles.forgot}>
              ¿Olvidaste tu contraseña?
            </Text>
          }
        />
      </View>

      {form.errors.form ? <FormAlert tone='error'>{form.errors.form}</FormAlert> : null}

      <SubmitButton pending={form.pending} pendingLabel='Entrando…' label='Entrar al muro' onPress={() => void form.submit()} />

      <Text style={styles.footer}>
        ¿No tienes cuenta o no recuerdas tu correo? Habla con tu contacto de Jarvis365: tu cuenta es la misma de allí.
      </Text>
    </AccessShell>
  )
}

const styles = StyleSheet.create({
  fields: { marginTop: 16 },
  forgot: { color: ACCESS.soft, fontSize: 14, fontWeight: '500', textDecorationLine: 'underline', textDecorationColor: ACCESS.fieldLine, paddingVertical: 4 },
  footer: { marginTop: 32, paddingTop: 24, borderTopWidth: 1, borderTopColor: ACCESS.divider, color: ACCESS.soft, fontSize: 14, lineHeight: 22 },
})
