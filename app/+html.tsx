import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { ReactNode } from 'react';

// Solo web: el HTML raíz de cada página al renderizar en el servidor. Corre en
// Node, sin DOM.
//
// En el SDK 58 Expo ya no pega el bundle ni los estilos en el texto del HTML:
// los pasa por useServerDocumentContext y este archivo tiene que pintarlos.
// La plantilla de create-expo-app no lo hacía y la página no hidrataba (sin
// script ni estilos de react-native-web). Es lo mismo que hace el Html de serie
// de @expo/router-server, con el idioma y el fondo de la app.
export default function Root({ children }: { children: ReactNode }) {
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();
  return (
    <html lang="es" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />

        {/* Sin scroll del body en web, para que ScrollView se porte como en el móvil. */}
        <ScrollViewStyleReset />

        {/* El fondo va en CSS crudo para que no parpadee al cargar en oscuro. */}
        <style dangerouslySetInnerHTML={{ __html: responsiveBackground }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

const responsiveBackground = `
body {
  background-color: #f4eee1;
}
@media (prefers-color-scheme: dark) {
  body {
    background-color: #1c1913;
  }
}`;
