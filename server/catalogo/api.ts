import { z } from 'zod';

import { Ean } from '../../src/domain/productos/Ean';
import { error, json } from '../http';
import { BuscadorEnCadena } from './BuscadorEnCadena';
import { CatalogoEnCadena } from './CatalogoEnCadena';
import { InciApi } from './InciApi';
import { MakeupApi } from './MakeupApi';
import { ObfIngredientes } from './ObfIngredientes';
import { OpenBeautyFacts } from './OpenBeautyFacts';
import { UpcItemDb } from './UpcItemDb';
import { USER_AGENT } from './http';

/**
 * Las bases de datos de productos se consultan desde el servidor: desde el navegador fallarían por
 * CORS y no se puede poner User-Agent. Los mismos clientes que la APK (en module scope: el catálogo
 * de Makeup API se descarga una vez por instancia del Worker).
 */
const obf = new OpenBeautyFacts();
const upc = new UpcItemDb();
const makeup = new MakeupApi();
const catalogo = new CatalogoEnCadena([obf, upc]);
const buscador = new BuscadorEnCadena([obf, makeup], [upc]);
const ingredientes = new ObfIngredientes();
const inci = new InciApi();

const PeticionInci = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('porCodigo'), ean: z.string().max(20), clave: z.string().min(1).max(200) }),
  z.object({
    accion: z.literal('analizar'),
    ingredientes: z.array(z.string().max(300)).min(1).max(300),
    clave: z.string().min(1).max(200),
  }),
]);

/** Fallo al consultar fuera: 502 para que el cliente lo trate como "sin conexión". */
const fuera = () => error('No se ha podido consultar', 502);

export async function atenderCatalogo(peticion: Request, ruta: string[]): Promise<Response> {
  const url = new URL(peticion.url);
  const [accion, param] = ruta;
  try {
    if (peticion.method === 'GET' && accion === 'ean' && param) {
      const ean = Ean.intentar(param);
      if (!ean) return error('Código no válido', 400);
      return json({ ficha: (await catalogo.buscar(ean)) ?? null });
    }
    if (peticion.method === 'GET' && accion === 'buscar') {
      const q = url.searchParams.get('q')?.trim() ?? '';
      if (q.length < 2 || q.length > 100) return error('Búsqueda no válida', 400);
      return json({ resultados: await buscador.buscarPorNombre(q) });
    }
    if (peticion.method === 'GET' && accion === 'tonos') {
      const marca = url.searchParams.get('marca')?.slice(0, 200) ?? '';
      const nombre = url.searchParams.get('nombre')?.slice(0, 300) ?? '';
      return json({ tonos: (marca && nombre && (await makeup.buscarTonos(marca, nombre))) || null });
    }
    if (peticion.method === 'GET' && accion === 'ingredientes' && param) {
      const ean = Ean.intentar(param);
      if (!ean) return error('Código no válido', 400);
      return json({ ingredientes: (await ingredientes.ingredientes(ean)) ?? null });
    }
    if (peticion.method === 'GET' && accion === 'imagen') {
      return await descargarImagen(url.searchParams.get('url') ?? '');
    }
    if (peticion.method === 'POST' && accion === 'inci') {
      const p = PeticionInci.safeParse(await peticion.json().catch(() => undefined));
      if (!p.success) return error('Petición no válida', 400);
      if (p.data.accion === 'analizar') return json({ analisis: await inci.analizar(p.data.ingredientes, p.data.clave) });
      const ean = Ean.intentar(p.data.ean);
      if (!ean) return error('Código no válido', 400);
      return json({ resultado: (await inci.porCodigo(ean, p.data.clave)) ?? null });
    }
  } catch (e) {
    // Los errores de INCI API (clave mala, cupo...) traen un mensaje pensado para mostrarlo.
    if (accion === 'inci' && e instanceof Error) return error(e.message, 502);
    return fuera();
  }
  return error('No existe', 404);
}

const MAX_BYTES_IMAGEN = 8 * 1024 * 1024;

/**
 * Descarga la foto de un producto del catálogo para que la app la comprima y la guarde como suya
 * (desde el navegador no se puede: esos servidores no permiten CORS). Solo https e imágenes.
 */
async function descargarImagen(direccion: string): Promise<Response> {
  let destino: URL;
  try {
    destino = new URL(direccion);
  } catch {
    return error('URL no válida', 400);
  }
  if (destino.protocol !== 'https:') return error('Solo https', 400);
  const r = await fetch(destino, { headers: { 'User-Agent': USER_AGENT }, redirect: 'follow' });
  const tipo = r.headers.get('Content-Type') ?? '';
  if (!r.ok || !tipo.startsWith('image/')) return fuera();
  const datos = await r.arrayBuffer();
  if (datos.byteLength > MAX_BYTES_IMAGEN) return error('Imagen demasiado grande', 413);
  return new Response(datos, { headers: { 'Content-Type': tipo, 'Cache-Control': 'private, max-age=86400' } });
}
