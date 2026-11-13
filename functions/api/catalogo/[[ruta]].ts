import { atenderCatalogo } from '../../../server/catalogo/api';
import type { Env } from '../../env';

export const onRequest: PagesFunction<Env, 'ruta'> = ({ request, params }) => {
  const ruta = params.ruta;
  return atenderCatalogo(request, Array.isArray(ruta) ? ruta : ruta ? [ruta] : []);
};
