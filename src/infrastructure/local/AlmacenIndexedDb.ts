import { openDB, type IDBPDatabase } from 'idb';

import { TABLAS, type AlmacenLocal, type FilaLocal, type FotoLocal, type Tabla } from './AlmacenLocal';

const NOMBRE = 'tocador';
const VERSION = 1;

export class AlmacenIndexedDb implements AlmacenLocal {
  private constructor(private readonly db: IDBPDatabase) {}

  static async abrir(): Promise<AlmacenIndexedDb> {
    const db = await openDB(NOMBRE, VERSION, {
      upgrade(db) {
        for (const t of TABLAS) db.createObjectStore(t, { keyPath: 'id' });
        db.createObjectStore('meta');
        db.createObjectStore('fotos', { keyPath: 'nombre' }).createIndex('estado', 'estado');
      },
    });
    // Que el navegador no borre los datos si anda justo de espacio (Safari los borra a los 7 días sin uso si no).
    navigator.storage?.persist?.().catch(() => undefined);
    return new AlmacenIndexedDb(db);
  }

  todas(tabla: Tabla): Promise<FilaLocal[]> {
    return this.db.getAll(tabla);
  }

  obtener(tabla: Tabla, id: string): Promise<FilaLocal | undefined> {
    return this.db.get(tabla, id);
  }

  async poner(tabla: Tabla, filas: FilaLocal[]): Promise<void> {
    if (!filas.length) return;
    const tx = this.db.transaction(tabla, 'readwrite');
    await Promise.all([...filas.map((f) => tx.store.put(f)), tx.done]);
  }

  leerMeta<T>(clave: string): Promise<T | undefined> {
    return this.db.get('meta', clave);
  }

  async escribirMeta(clave: string, valor: unknown): Promise<void> {
    await this.db.put('meta', valor, clave);
  }

  foto(nombre: string): Promise<FotoLocal | undefined> {
    return this.db.get('fotos', nombre);
  }

  async ponerFoto(foto: FotoLocal): Promise<void> {
    await this.db.put('fotos', foto);
  }

  async quitarFoto(nombre: string): Promise<void> {
    await this.db.delete('fotos', nombre);
  }

  async fotosPorSincronizar(): Promise<FotoLocal[]> {
    const [subir, borrar] = await Promise.all([
      this.db.getAllFromIndex('fotos', 'estado', 'subir'),
      this.db.getAllFromIndex('fotos', 'estado', 'borrar'),
    ]);
    return [...subir, ...borrar];
  }
}
