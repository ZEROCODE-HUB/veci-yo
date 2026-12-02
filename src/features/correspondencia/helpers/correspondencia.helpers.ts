import { tx } from "@/shared/idioma";

export const getIcon = (empresa: string) => {
  if (empresa.toLowerCase().includes('rappi')) return '🛵';
  if (empresa.toLowerCase().includes('dhl')) return '📦';
  return '📬';
};

export const textoPaso = (tipo: string, datos?: { fecha?: string; hora?: string; por?: string; a?: string }) => {
  if (!datos || !datos.fecha) {
    if (tipo === 'registro') return tx("Registro: Pendiente");
    if (tipo === 'recibido') return tx("Recibido: Pendiente");
    return tx("Entregado: Pendiente");
  }
  // Sin nombre no se escribe «por undefined»: se dice lo que se sabe (15/10/2026).
  const quien = (texto: string, nombre?: string) => (nombre ? ` ${texto} ${nombre}` : '');
  if (tipo === 'registro') return tx`Registrado ${datos.fecha} hora ${datos.hora}${quien('por', datos.por)}`;
  if (tipo === 'recibido') return tx`Recibido ${datos.fecha} hora ${datos.hora}${quien('por', datos.por)}`;
  if (tipo === 'notificado') return tx`Notificado por otro medio ${datos.fecha} hora ${datos.hora}${quien('por', datos.por)}`;
  return tx`Entregado ${datos.fecha} hora ${datos.hora}${quien('a', datos.a || datos.por)}`;
};

export const COLOR_TODOS = '#F5B800';
