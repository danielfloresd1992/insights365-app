import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AccountButton from '@/components/AccountButton';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { useClientOnlyValue } from '@/components/useClientOnlyValue';
import { hapticSelection } from '@/libs/haptics';
import { useCopy } from '@/libs/i18n';

/*  LAS CUATRO PESTAÑAS
 *
 *  Las secciones del portal web que tienen sentido en el teléfono: En vivo (/en-vivo, la de arranque, como el
 *  start_url de la web instalable), Analítica (/analitica), Reportes (/reportes y /reportes-turno) y Avisos (la bandeja
 *  de alertas). Cada icono: SF Symbols en iPhone y Material Symbols en Android y en la web.
 */

type IconName = SymbolViewProps['name'];

type TabKey = 'live' | 'analytics' | 'reports' | 'inbox';

// TABS = «cada pestaña»: el archivo de su pantalla, su clave de texto y su icono
const TABS: { name: string; labelKey: TabKey; icon: IconName }[] = [
  { name: 'index', labelKey: 'live', icon: { ios: 'dot.radiowaves.left.and.right', android: 'sensors', web: 'sensors' } },
  { name: 'analitica', labelKey: 'analytics', icon: { ios: 'chart.xyaxis.line', android: 'insights', web: 'insights' } },
  { name: 'reportes', labelKey: 'reports', icon: { ios: 'doc.text', android: 'description', web: 'description' } },
  { name: 'avisos', labelKey: 'inbox', icon: { ios: 'bell', android: 'notifications', web: 'notifications' } },
];

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const palette = Colors[colorScheme];
  const insets = useSafeAreaInsets();
  const { text } = useCopy();

  return (
    <Tabs
      screenListeners={{
        tabPress: () => hapticSelection(),
      }}
      screenOptions={{
        tabBarActiveTintColor: palette.tabIconSelected,
        tabBarInactiveTintColor: palette.tabIconDefault,
        // En la web la barra mide 49 px fijos (el alto de UIKit) y a la etiqueta le quedan 10 px: con la interlínea de
        // las fuentes de escritorio salía cortada por abajo. Una altura fija sustituye a la calculada, así que lleva la
        // zona segura sumada. En la app nativa la altura sigue siendo la de React Navigation.
        tabBarStyle: [
          { backgroundColor: palette.surface, borderTopColor: palette.line },
          Platform.OS === 'web' && { height: 56 + insets.bottom },
        ],
        headerStyle: { backgroundColor: palette.page },
        headerTintColor: palette.text,
        headerShadowVisible: false,
        // En la web, la cabecera no se pinta en el servidor: evita un error de hidratación de React Navigation
        headerShown: useClientOnlyValue(false, true),
        // A la derecha, el círculo de quien está dentro: abre su cuenta, con «Cerrar sesión» (app/cuenta.tsx)
        headerRight: () => <AccountButton />,
      }}>
      {TABS.map(tab => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: text.tabs[tab.labelKey],
            // En vivo y Reportes integran sus controles compactos en la cabecera superior junto al menú hamburguesa
            ...(tab.name === 'reportes' || tab.name === 'index' ? { headerShown: false } : {}),
            // 24, la medida de Material para la barra de navegación
            tabBarIcon: ({ color }) => <SymbolView name={tab.icon} tintColor={color} size={24} />,
          }}
        />
      ))}
    </Tabs>
  );
}
