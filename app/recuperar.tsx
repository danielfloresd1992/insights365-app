import { StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import AccessShell from '@/components/access/AccessShell'
import { ACCESS } from '@/components/access/accessTheme'
import { Field, FormAlert, FormIntro, ICONS, Icon, OutlineButton, SubmitButton, TextLink } from '@/components/access/accessUi'
import { useForgotPassword } from '@/hooks/useForgotPassword'

/*  PEDIR EL ENLACE PARA CREAR UNA CONTRASEÑA NUEVA (/acceso/recuperar en el portal: ForgotForm.tsx de insights365)
 *
 *  Solo sin sesión. Dos momentos: el correo (llega escrito si se venía de entrar) y el botón; después, «revisa tu
 *  correo», con lo que dura el enlace, el botón de pedir otro con su cuenta atrás y la vuelta a escribir el correo. El
 *  texto no promete que el correo llegue: la API no dice si la cuenta existe. El enlace abre el portal web, donde se
 *  pone la contraseña nueva; con ella se vuelve aquí a entrar.
 */

// countdown = «los segundos que faltan, como 0:42»
const countdown = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

// HINTS = «lo que conviene saber del enlace»
const hints = (minutes: number) => [
  `El enlace dura ${minutes} minutos y sirve una sola vez.`,
  'Si en un par de minutos no aparece, mira en spam o en promociones.',
  'Si pides otro, el anterior deja de valer: usa siempre el último.',
  'El enlace abre el portal web: crea allí la contraseña y vuelve a entrar aquí con ella.',
]

export default function ForgotScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ email?: string }>()
  const form = useForgotPassword(typeof params.email === 'string' ? params.email : '')

  // backToLogin = «vuelve a entrar»: atrás si se vino de allí; si se abrió suelta, la sustituye
  const backToLogin = () => (router.canGoBack() ? router.back() : router.replace('/acceso'))

  const back = (
    <Text role='link' onPress={backToLogin} style={styles.back}>
      Volver
    </Text>
  )

  if (form.sentTo) {
    const waiting = form.resendIn > 0
    return (
      <AccessShell top={back}>
        <View style={styles.sentIcon}>
          <Icon name={ICONS.mail} color={ACCESS.green} size={28} />
        </View>
        <Text style={styles.sentTitle} role='heading'>
          Revisa tu correo
        </Text>
        <Text style={styles.sentText}>
          Si <Text style={styles.strong}>{form.sentTo}</Text> tiene una cuenta de Jarvis365, te llegará un enlace para crear una contraseña nueva.
        </Text>

        <View style={styles.hints}>
          {hints(form.minutes).map(hint => (
            <View key={hint} style={styles.hint}>
              <View style={styles.hintDot} />
              <Text style={styles.hintText}>{hint}</Text>
            </View>
          ))}
        </View>

        {form.errors.form ? <FormAlert tone='error'>{form.errors.form}</FormAlert> : null}

        <View style={styles.resend}>
          <OutlineButton label='Pedir otro enlace' onPress={form.resend} disabled={waiting || form.pending}>
            <Text style={styles.resendText}>{form.pending ? 'Enviando…' : waiting ? `Pedir otro enlace en ${countdown(form.resendIn)}` : 'Pedir otro enlace'}</Text>
          </OutlineButton>
        </View>

        <Text style={styles.footer}>
          ¿No es tu correo? <TextLink label='Escribe otro' onPress={form.changeEmail} />
        </Text>
      </AccessShell>
    )
  }

  return (
    <AccessShell top={back}>
      <FormIntro eyebrow='Recuperar el acceso' title='¿Olvidaste tu contraseña?'>
        Escribe el correo de tu cuenta de Jarvis365 y te mandamos un enlace para crear una nueva.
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
          returnKeyType='send'
          onSubmitEditing={form.submit}
        />
      </View>

      {form.errors.form ? <FormAlert tone='error'>{form.errors.form}</FormAlert> : null}

      <SubmitButton pending={form.pending} pendingLabel='Enviando…' label='Enviar el enlace' onPress={form.submit} />

      <Text style={styles.footer}>
        ¿Te acordaste? <TextLink label='Inicia sesión' onPress={backToLogin} />
      </Text>
    </AccessShell>
  )
}

const styles = StyleSheet.create({
  back: { color: ACCESS.soft, fontSize: 14, fontWeight: '500', paddingVertical: 10 },
  fields: { marginTop: 16 },
  sentIcon: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(41,197,12,0.15)', borderWidth: 1, borderColor: 'rgba(41,197,12,0.30)' },
  sentTitle: { marginTop: 24, color: ACCESS.ivory, fontSize: 34, lineHeight: 40, fontWeight: '600', letterSpacing: -0.8 },
  sentText: { marginTop: 8, color: ACCESS.soft, fontSize: 16, lineHeight: 24 },
  strong: { color: ACCESS.ivory, fontWeight: '600' },
  hints: { marginTop: 28, gap: 12 },
  hint: { flexDirection: 'row', gap: 12 },
  hintDot: { marginTop: 8, width: 6, height: 6, borderRadius: 3, backgroundColor: ACCESS.green },
  hintText: { flex: 1, color: ACCESS.soft, fontSize: 14, lineHeight: 21 },
  resend: { marginTop: 32 },
  resendText: { color: ACCESS.ivory, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  footer: { marginTop: 32, paddingTop: 24, borderTopWidth: 1, borderTopColor: ACCESS.divider, color: ACCESS.soft, fontSize: 14, lineHeight: 22 },
})
