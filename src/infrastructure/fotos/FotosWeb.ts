import type { AlmacenFotos } from '@/application/AlmacenFotos';

import { descargarFoto, descargarImagenExterna } from '../api';
import type { AlmacenLocal } from '../local/AlmacenLocal';

/** Como en la APK: ~150 KB por foto (en D1 todo cuenta). */
const LADO_MAXIMO = 1024;
const BYTES_OBJETIVO = 150 * 1024;

async function comprimir(origen: Blob): Promise<Blob> {
  // Pasar por el canvas también convierte las HEIC del iPhone.
  const bitmap = await createImageBitmap(origen);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
  let ancho = Math.round(bitmap.width * escala);
  let alto = Math.round(bitmap.height * escala);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  let resultado: Blob | undefined;
  for (let intento = 0; intento < 6; intento++) {
    canvas.width = ancho;
    canvas.height = alto;
    ctx.fillStyle = '#FFFFFF'; // las PNG transparentes, sobre blanco
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(bitmap, 0, 0, ancho, alto);
    for (const calidad of [0.8, 0.65, 0.5]) {
      resultado = await new Promise<Blob>((ok, mal) =>
        canvas.toBlob((b) => (b ? ok(b) : mal(new Error('No se ha podido comprimir la foto'))), 'image/jpeg', calidad),
      );
      if (resultado.size <= BYTES_OBJETIVO) break;
    }
    if (resultado!.size <= BYTES_OBJETIVO) break;
    ancho = Math.round(ancho * 0.8);
    alto = Math.round(alto * 0.8);
  }
  bitmap.close();
  return resultado!;
}

/**
 * Fotos en IndexedDB (para verlas sin conexión) y en el servidor. El nombre es un uuid nuevo por
 * foto, igual que en la APK, así que nunca cambia de contenido.
 */
export class FotosWeb implements AlmacenFotos {
  /** Archivos elegidos en el formulario, aún sin guardar: el servicio los recibe por su URL blob:. */
  private readonly elegidas = new Map<string, Blob>();
  private readonly urls = new Map<string, string>();
  private readonly descargando = new Map<string, Promise<string | undefined>>();

  constructor(
    private readonly almacen: AlmacenLocal,
    private readonly alCambiar: () => void,
  ) {}

  /** Registra un archivo elegido por ella y devuelve el `origen` que entiende `guardar`. */
  elegir(archivo: Blob): string {
    const url = URL.createObjectURL(archivo);
    this.elegidas.set(url, archivo);
    return url;
  }

  async guardar(origen: string): Promise<string> {
    const original = this.elegidas.get(origen) ?? (origen.startsWith('https://') ? await descargarImagenExterna(origen) : undefined);
    if (!original) throw new Error('Foto no encontrada');
    const blob = await comprimir(original);
    const nombre = `${crypto.randomUUID()}.jpg`;
    await this.almacen.ponerFoto({ nombre, estado: 'subir', blob });
    this.alCambiar();
    return nombre;
  }

  async eliminar(nombre: string): Promise<void> {
    const foto = await this.almacen.foto(nombre);
    // Si aún no se había subido, basta con olvidarla.
    if (foto?.estado === 'subir') await this.almacen.quitarFoto(nombre);
    else await this.almacen.ponerFoto({ nombre, estado: 'borrar' });
    const url = this.urls.get(nombre);
    if (url) URL.revokeObjectURL(url);
    this.urls.delete(nombre);
    this.alCambiar();
  }

  /** URL para un <img>: de la copia local o, si no está, se descarga y se guarda. */
  url(nombre: string): Promise<string | undefined> {
    const ya = this.urls.get(nombre);
    if (ya) return Promise.resolve(ya);
    let p = this.descargando.get(nombre);
    if (!p) {
      p = this.cargar(nombre).finally(() => this.descargando.delete(nombre));
      this.descargando.set(nombre, p);
    }
    return p;
  }

  private async cargar(nombre: string): Promise<string | undefined> {
    let foto = await this.almacen.foto(nombre);
    if (!foto?.blob) {
      const blob = await descargarFoto(nombre).catch(() => undefined);
      if (!blob) return undefined;
      foto = { nombre, estado: 'ok', blob };
      await this.almacen.ponerFoto(foto);
    }
    const url = URL.createObjectURL(foto.blob!);
    this.urls.set(nombre, url);
    return url;
  }
}
