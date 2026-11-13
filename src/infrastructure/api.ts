import type {
  BuscadorDeTonos,
  BuscadorPorNombre,
  CatalogoExterno,
  FichaExterna,
  ResultadoBusquedaNombre,
  TonoSugerido,
} from '@/application/CatalogoExterno';
import type { AnalizadorIngredientes, FuenteIngredientes } from '@/application/ingredientes/puertos';
import type { Ean } from '@/domain/productos/Ean';
import type { AnalisisIngredientes } from '@/domain/productos/Ingredientes';

import type { ApiSync, RespuestaSync } from './sync/MotorSync';

/** No hay red o el servidor no responde: la app sigue con la copia local. */
export class SinConexion extends Error {
  constructor() {
    super('Sin conexión');
  }
}

/** Access ha caducado la sesión: hay que recargar para volver a entrar. */
export class SesionCaducada extends Error {
  constructor() {
    super('La sesión ha caducado');
  }
}

async function pedir(ruta: string, opciones: RequestInit = {}): Promise<Response> {
  let r: Response;
  try {
    // redirect: 'manual' → si Access pide volver a entrar no seguimos su redirección a la página de login.
    r = await fetch(`/api/${ruta}`, { ...opciones, redirect: 'manual', credentials: 'same-origin' });
  } catch {
    throw new SinConexion();
  }
  if (r.type === 'opaqueredirect' || r.status === 401 || r.status === 403) throw new SesionCaducada();
  if (r.status === 502 || r.status === 503 || r.status === 504) throw new SinConexion();
  return r;
}

async function json<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const r = await pedir(ruta, opciones);
  const cuerpo = (await r.json().catch(() => undefined)) as (T & { error?: string }) | undefined;
  if (!r.ok) throw new Error(cuerpo?.error ?? `Error ${r.status}`);
  return cuerpo as T;
}

const enviar = (cuerpo: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(cuerpo),
});

export const apiSync: ApiSync = {
  sincronizar: (desde, cambios) => json<RespuestaSync>('sync', enviar({ desde, cambios })),

  async subirFoto(nombre, blob) {
    const r = await pedir(`fotos/${encodeURIComponent(nombre)}`, {
      method: 'PUT',
      headers: { 'Content-Type': blob.type || 'image/jpeg' },
      body: blob,
    });
    // Una foto que el servidor no acepta (demasiado grande...) no debe atascar la sincronización.
    if (!r.ok && r.status >= 500) throw new Error(`No se ha podido subir la foto (${r.status})`);
  },

  async borrarFoto(nombre) {
    const r = await pedir(`fotos/${encodeURIComponent(nombre)}`, { method: 'DELETE' });
    if (!r.ok && r.status >= 500) throw new Error(`No se ha podido borrar la foto (${r.status})`);
  },
};

export async function descargarFoto(nombre: string): Promise<Blob | undefined> {
  const r = await pedir(`fotos/${encodeURIComponent(nombre)}`);
  return r.ok ? r.blob() : undefined;
}

/** Imagen de un catálogo, a través del servidor (CORS). */
export async function descargarImagenExterna(url: string): Promise<Blob> {
  const r = await pedir(`catalogo/imagen?url=${encodeURIComponent(url)}`);
  if (!r.ok) throw new Error('No se ha podido descargar la imagen');
  return r.blob();
}

/** Las bases de datos de productos, consultadas a través del servidor. Mismos puertos que en la APK. */
export const catalogoWeb: CatalogoExterno & BuscadorPorNombre & BuscadorDeTonos = {
  async buscar(ean: Ean) {
    return (await json<{ ficha: FichaExterna | null }>(`catalogo/ean/${ean.valor}`)).ficha ?? undefined;
  },
  async buscarPorNombre(texto: string) {
    return (await json<{ resultados: ResultadoBusquedaNombre[] }>(`catalogo/buscar?q=${encodeURIComponent(texto)}`)).resultados;
  },
  async buscarTonos(marca: string, nombre: string) {
    const q = new URLSearchParams({ marca, nombre });
    return (await json<{ tonos: TonoSugerido[] | null }>(`catalogo/tonos?${q}`)).tonos ?? undefined;
  },
};

const conFecha = (a: AnalisisIngredientes): AnalisisIngredientes => ({ ...a, fecha: new Date(a.fecha) });

export const ingredientesWeb: FuenteIngredientes & AnalizadorIngredientes = {
  async ingredientes(ean: Ean) {
    return (await json<{ ingredientes: string[] | null }>(`catalogo/ingredientes/${ean.valor}`)).ingredientes ?? undefined;
  },
  async porCodigo(ean: Ean, clave: string) {
    const { resultado } = await json<{ resultado: { ingredientes: string[]; analisis: AnalisisIngredientes } | null }>(
      'catalogo/inci',
      enviar({ accion: 'porCodigo', ean: ean.valor, clave }),
    );
    return resultado ? { ...resultado, analisis: conFecha(resultado.analisis) } : undefined;
  },
  async analizar(ingredientes: string[], clave: string) {
    const { analisis } = await json<{ analisis: AnalisisIngredientes }>(
      'catalogo/inci',
      enviar({ accion: 'analizar', ingredientes, clave }),
    );
    return conFecha(analisis);
  },
};
