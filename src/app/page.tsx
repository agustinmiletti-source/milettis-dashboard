import { redirect } from 'next/navigation';

// La raíz era el Dashboard. Ahora todo lo financiero vive en una sola ventana
// con pestañas, así que la raíz solo redirige para no romper enlaces guardados.
export default function Page() {
  redirect('/finanzas');
}
