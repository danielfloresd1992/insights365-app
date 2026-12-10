import ComingSoon from '@/components/ComingSoon';

// AVISOS: la bandeja de alertas, y donde se encienden los avisos del teléfono
export default function NoticesScreen() {
  return (
    <ComingSoon
      title='Avisos'
      text='Las demoras, las incidencias y los reportes nuevos de tus locales, con aviso en el teléfono aunque la app esté cerrada.'
      from='la bandeja de avisos'
    />
  );
}
