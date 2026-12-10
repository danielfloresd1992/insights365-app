import ComingSoon from '@/components/ComingSoon';

// EN VIVO: la pestaña de arranque
export default function LiveScreen() {
  return (
    <ComingSoon
      title='En vivo'
      text='Lo que pasa ahora en cada local: las mesas ocupadas, las demoras y las alertas del turno.'
      from='/en-vivo'
    />
  );
}
