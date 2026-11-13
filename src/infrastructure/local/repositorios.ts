import { AJUSTES_POR_DEFECTO, type AjustesAvisos } from '@/application/avisos/PlanificadorAvisos';
import type { AjustesRepositorio } from '@/application/avisos/puertos';
import {
  AJUSTES_INGREDIENTES_POR_DEFECTO,
  type AjustesIngredientes,
  type AjustesIngredientesRepositorio,
} from '@/application/ingredientes/puertos';
import { ArticuloCompra } from '@/domain/compra/ArticuloCompra';
import type { ArticuloCompraRepositorio } from '@/domain/compra/ArticuloCompraRepositorio';
import { Unidad } from '@/domain/inventario/Unidad';
import type { UnidadRepositorio } from '@/domain/inventario/UnidadRepositorio';
import { CATEGORIAS, type Categoria } from '@/domain/productos/Categoria';
import { Ean } from '@/domain/productos/Ean';
import type { AnalisisIngredientes } from '@/domain/productos/Ingredientes';
import { Pao } from '@/domain/productos/Pao';
import { Producto } from '@/domain/productos/Producto';
import type { ProductoRepositorio } from '@/domain/productos/ProductoRepositorio';

import type { AlmacenLocal, FilaLocal, Tabla, Valor } from './AlmacenLocal';

/** Fechas de calendario como 'AAAA-MM-DD', igual que en la APK. */
export function aTexto(fecha: Date | undefined): string | null {
  if (!fecha) return null;
  const mm = String(fecha.getMonth() + 1).padStart(2, '0');
  const dd = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mm}-${dd}`;
}

export function deTexto(texto: Valor | undefined): Date | undefined {
  if (typeof texto !== 'string' || !texto) return undefined;
  const [y, m, d] = texto.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const str = (v: Valor | undefined) => (typeof v === 'string' && v ? v : undefined);

function leerJson<T>(v: Valor | undefined): T | undefined {
  if (typeof v !== 'string' || !v) return undefined;
  try {
    return JSON.parse(v) as T;
  } catch {
    return undefined;
  }
}

/**
 * Escribe en la copia local marcando la fila como pendiente de subir. `actualizado` siempre avanza
 * (aunque el reloj vaya hacia atrás) para que el cambio gane a la versión anterior.
 */
class TablaLocal {
  constructor(
    protected readonly almacen: AlmacenLocal,
    private readonly tabla: Tabla,
    private readonly alCambiar: () => void,
  ) {}

  protected async vivas(): Promise<FilaLocal[]> {
    return (await this.almacen.todas(this.tabla)).filter((f) => !f.borrado);
  }

  protected async viva(id: string): Promise<FilaLocal | undefined> {
    const f = await this.almacen.obtener(this.tabla, id);
    return f && !f.borrado ? f : undefined;
  }

  protected async escribir(filas: { id: string; [c: string]: Valor }[], borrado: 0 | 1 = 0): Promise<void> {
    if (!filas.length) return;
    const ahora = Date.now();
    const listas = await Promise.all(
      filas.map(async (f) => {
        const antes = await this.almacen.obtener(this.tabla, f.id);
        const actualizado = Math.max(ahora, (antes?.actualizado ?? 0) + 1);
        return { ...(borrado ? antes : {}), ...f, actualizado, borrado, pendiente: 1 } as FilaLocal;
      }),
    );
    await this.almacen.poner(this.tabla, listas);
    this.alCambiar();
  }

  protected async borrar(ids: string[]): Promise<void> {
    await this.escribir(ids.map((id) => ({ id })), 1);
  }
}

function aProducto(f: FilaLocal): Producto {
  const analisis = leerJson<Omit<AnalisisIngredientes, 'fecha'> & { fecha: string }>(f.analisis_ingredientes);
  return new Producto({
    id: f.id,
    marca: String(f.marca),
    nombre: String(f.nombre),
    categoria: String(f.categoria) in CATEGORIAS ? (f.categoria as Categoria) : 'otro',
    ean: str(f.ean) ? Ean.crear(str(f.ean)!) : undefined,
    tono: str(f.tono),
    pao: typeof f.pao_meses === 'number' && f.pao_meses > 0 ? Pao.crear(f.pao_meses) : undefined,
    foto: str(f.foto),
    colorTono: str(f.color_tono),
    ingredientes: leerJson<string[]>(f.ingredientes),
    analisis: analisis ? { ...analisis, alergenos: analisis.alergenos ?? [], fecha: new Date(analisis.fecha) } : undefined,
  });
}

export class ProductosLocales extends TablaLocal implements ProductoRepositorio {
  constructor(almacen: AlmacenLocal, alCambiar: () => void) {
    super(almacen, 'productos', alCambiar);
  }

  async guardar(p: Producto): Promise<void> {
    await this.escribir([
      {
        id: p.id,
        marca: p.marca,
        nombre: p.nombre,
        categoria: p.categoria,
        ean: p.ean?.valor ?? null,
        tono: p.tono ?? null,
        pao_meses: p.pao?.meses ?? null,
        foto: p.foto ?? null,
        color_tono: p.colorTono ?? null,
        ingredientes: p.ingredientes ? JSON.stringify(p.ingredientes) : null,
        analisis_ingredientes: p.analisis ? JSON.stringify(p.analisis) : null,
      },
    ]);
  }

  async obtener(id: string) {
    const f = await this.viva(id);
    return f && aProducto(f);
  }

  async buscarPorEan(ean: Ean) {
    const f = (await this.vivas()).find((x) => x.ean === ean.valor);
    return f && aProducto(f);
  }

  async listar() {
    return (await this.vivas()).map(aProducto);
  }

  async eliminar(id: string) {
    await this.borrar([id]);
  }
}

function aUnidad(f: FilaLocal): Unidad {
  return new Unidad({
    id: f.id,
    productoId: String(f.producto_id),
    fechaCompra: deTexto(f.fecha_compra),
    fechaApertura: deTexto(f.fecha_apertura),
    caducidadFabricante: deTexto(f.caducidad_fabricante),
    fechaTerminado: deTexto(f.fecha_terminado),
  });
}

export class UnidadesLocales extends TablaLocal implements UnidadRepositorio {
  constructor(almacen: AlmacenLocal, alCambiar: () => void) {
    super(almacen, 'unidades', alCambiar);
  }

  async guardar(u: Unidad) {
    await this.escribir([
      {
        id: u.id,
        producto_id: u.productoId,
        fecha_compra: aTexto(u.fechaCompra),
        fecha_apertura: aTexto(u.fechaApertura),
        caducidad_fabricante: aTexto(u.caducidadFabricante),
        fecha_terminado: aTexto(u.fechaTerminado),
      },
    ]);
  }

  async obtener(id: string) {
    const f = await this.viva(id);
    return f && aUnidad(f);
  }

  async listar() {
    return (await this.vivas()).map(aUnidad);
  }

  async listarPorProducto(productoId: string) {
    return (await this.vivas()).filter((f) => f.producto_id === productoId).map(aUnidad);
  }

  async eliminar(id: string) {
    await this.borrar([id]);
  }

  async eliminarPorProducto(productoId: string) {
    await this.borrar((await this.vivas()).filter((f) => f.producto_id === productoId).map((f) => f.id));
  }
}

function aArticulo(f: FilaLocal): ArticuloCompra {
  return new ArticuloCompra({
    id: f.id,
    descripcion: String(f.descripcion),
    productoId: str(f.producto_id),
    nota: str(f.nota),
    creadoEl: new Date(String(f.creado_el)),
    compradoEl: deTexto(f.comprado_el),
  });
}

export class CompraLocal extends TablaLocal implements ArticuloCompraRepositorio {
  constructor(almacen: AlmacenLocal, alCambiar: () => void) {
    super(almacen, 'compra', alCambiar);
  }

  async guardar(a: ArticuloCompra) {
    await this.escribir([
      {
        id: a.id,
        descripcion: a.descripcion,
        producto_id: a.productoId ?? null,
        nota: a.nota ?? null,
        creado_el: a.creadoEl.toISOString(),
        comprado_el: aTexto(a.compradoEl),
      },
    ]);
  }

  async obtener(id: string) {
    const f = await this.viva(id);
    return f && aArticulo(f);
  }

  async listar() {
    return (await this.vivas()).map(aArticulo);
  }

  async eliminar(id: string) {
    await this.borrar([id]);
  }

  async eliminarComprados() {
    await this.borrar((await this.vivas()).filter((f) => f.comprado_el).map((f) => f.id));
  }
}

/** Ajustes como JSON por clave ('avisos', 'ingredientes'), como en la APK. */
export class AjustesLocales extends TablaLocal implements AjustesRepositorio, AjustesIngredientesRepositorio {
  constructor(almacen: AlmacenLocal, alCambiar: () => void) {
    super(almacen, 'ajustes', alCambiar);
  }

  private async leer<T>(clave: string): Promise<Partial<T> | undefined> {
    return leerJson<Partial<T>>((await this.viva(clave))?.valor);
  }

  async obtenerAvisos(): Promise<AjustesAvisos> {
    return { ...AJUSTES_POR_DEFECTO, ...(await this.leer<AjustesAvisos>('avisos')) };
  }

  async guardarAvisos(ajustes: AjustesAvisos) {
    await this.escribir([{ id: 'avisos', valor: JSON.stringify(ajustes) }]);
  }

  async obtenerIngredientes(): Promise<AjustesIngredientes> {
    return { ...AJUSTES_INGREDIENTES_POR_DEFECTO, ...(await this.leer<AjustesIngredientes>('ingredientes')) };
  }

  async guardarIngredientes(ajustes: AjustesIngredientes) {
    await this.escribir([{ id: 'ingredientes', valor: JSON.stringify(ajustes) }]);
  }
}
