import { useColorScheme as useColorSchemeCore } from 'react-native';

import { useClientOnlyValue } from './useClientOnlyValue';

// En web la página se renderiza primero en el servidor, que no sabe si el
// sistema está en oscuro, y el primer render del cliente tiene que coincidir
// con ese HTML. Por eso sale claro y, ya montada, sigue al sistema: en oscuro
// se ve claro un instante al cargar. Solo pasa en web; en el móvil no hay
// render de servidor. La plantilla devolvía siempre 'light' y la vista web no
// servía para revisar el oscuro.
export function useColorScheme(): 'light' | 'dark' {
  const scheme = useColorSchemeCore() === 'dark' ? 'dark' : 'light';
  return useClientOnlyValue<'light', 'light' | 'dark'>('light', scheme);
}
