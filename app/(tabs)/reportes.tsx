import ComingSoon from '@/components/ComingSoon';

// REPORTES: el semanal y los de cada turno
export default function ReportsScreen() {
  return (
    <ComingSoon
      title='Reportes'
      text='Los reportes de cada turno y el semanal de cada local, para leerlos en el teléfono.'
      from='/reportes y /reportes-turno'
    />
  );
}
