import { useEffect } from 'react';
import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Provider } from 'react-redux';
import 'react-native-reanimated';

import SessionPending from '@/components/SessionPending';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useEstablishmentsRefresh } from '@/hooks/useEstablishmentsRefresh';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useSessionCheck } from '@/hooks/useSessionCheck';
import { useCopy } from '@/libs/i18n';
import { store } from '@/store';
import { useAppDispatch } from '@/store/hooks';
import { loadPreferences } from '@/store/slices/preferences.slice';

/*  LA RAÍZ DE LA APP: el store por fuera y, dentro, las pantallas según haya sesión o no (lo que en la web hacen
 *  PortalLayout y access.controller con <Navigate>).
 *
 *  - Sin comprobar todavía: la splash sigue puesta (en la web, «Comprobando la sesión…»). Si la API no contesta, se
 *    dice y se deja reintentar (components/SessionPending).
 *  - Con sesión: las pestañas y la cuenta. Sin sesión: entrar y recuperar la contraseña. Lo decide Stack.Protected:
 *    una pantalla del otro grupo no se puede abrir (ni con un enlace) y lleva a `redirectTo`. Al entrar o al salir no
 *    hace falta navegar: cambia la sesión del store y el guard lleva a donde toca.
 */

// La splash no se va sola: se quita al saber si hay sesión, para no enseñar un instante la pantalla equivocada
SplashScreen.preventAutoHideAsync();

export {
  // Un error en cualquier pantalla lo atrapa expo-router y lo enseña, en vez de cerrar la app
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // Al recargar en una pantalla de dentro, las pestañas siguen debajo
  anchor: '(tabs)',
};

// navigationTheme = «los colores de la navegación» (cabeceras, barra de pestañas, fondos), los de la casa (Colors.ts)
const navigationTheme = (scheme: 'light' | 'dark') => {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const palette = Colors[scheme];
  return {
    ...base,
    colors: { ...base.colors, primary: palette.tint, background: palette.page, card: palette.surface, text: palette.text, border: palette.line },
  };
};

export default function RootLayout() {
  return (
    <Provider store={store}>
      <RootNavigator />
    </Provider>
  );
}

// RootNavigator = «las pantallas, con la sesión ya leída del store»
function RootNavigator() {
  const dispatch = useAppDispatch();
  const colorScheme = useColorScheme();
  const { text } = useCopy();
  const { status, offline, retry } = useSessionCheck();
  const signedIn = status === 'signedIn';

  // Hidrata tema e idioma guardados en el dispositivo
  useEffect(() => {
    void dispatch(loadPreferences());
  }, [dispatch]);

  // Lo que un administrador asigne o quite vale sin salir de la app
  useEstablishmentsRefresh(signedIn);
  // Registra el teléfono para push nativas y abre el reporte/aviso al tocar una notificación
  usePushNotifications(signedIn);

  // Con la sesión sabida, o sin API que conteste, se quita la splash
  const settled = status !== 'unknown' || offline;
  useEffect(() => {
    if (settled) SplashScreen.hide();
  }, [settled]);

  return (
    <ThemeProvider value={navigationTheme(colorScheme)}>
      {status === 'unknown' ? (
        <SessionPending offline={offline} onRetry={retry} />
      ) : (
        <Stack>
          <Stack.Protected guard={signedIn} redirectTo='/acceso'>
            <Stack.Screen name='(tabs)' options={{ headerShown: false }} />
            <Stack.Screen name='cuenta' options={{ title: text.account.screenTitle, presentation: 'modal' }} />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn} redirectTo='/'>
            <Stack.Screen name='acceso' options={{ headerShown: false, title: 'Iniciar sesión' }} />
            <Stack.Screen name='recuperar' options={{ headerShown: false, title: 'Recuperar el acceso' }} />
          </Stack.Protected>
        </Stack>
      )}
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}
