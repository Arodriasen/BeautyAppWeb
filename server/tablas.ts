import { z } from 'zod';

/**
 * Formato de las filas en la sincronización: el mismo que las tablas del SQLite de la APK
 * (snake_case, fechas `AAAA-MM-DD`, JSON en texto) más `actualizado` y `borrado`.
 * Así la APK manda y recibe sus filas casi tal cual.
 */

const id = z.string().min(1).max(100);
const texto = (max: number) => z.string().max(max);
const opcional = <T extends z.ZodType>(t: T) => t.nullable().optional().transform((v) => v ?? null);
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const comun = {
  actualizado: z.number().int().nonnegative(),
  borrado: z.union([z.boolean(), z.literal(0), z.literal(1)]).optional().transform((b) => (b ? 1 : 0)),
};

/** Una fila borrada solo necesita su id: el resto de columnas se rellenan con lo que hubiera. */
const borrada = z.object({ id, actualizado: comun.actualizado, borrado: z.union([z.literal(true), z.literal(1)]) });

export const FilaProducto = z.object({
  id,
  marca: texto(200).min(1),
  nombre: texto(300).min(1),
  categoria: texto(50).min(1),
  ean: opcional(texto(20)),
  tono: opcional(texto(200)),
  pao_meses: opcional(z.number().int().positive().max(240)),
  foto: opcional(texto(100)),
  color_tono: opcional(texto(7)),
  ingredientes: opcional(texto(20_000)),
  analisis_ingredientes: opcional(texto(50_000)),
  ...comun,
});

export const FilaUnidad = z.object({
  id,
  producto_id: id,
  fecha_compra: opcional(fecha),
  fecha_apertura: opcional(fecha),
  caducidad_fabricante: opcional(fecha),
  fecha_terminado: opcional(fecha),
  ...comun,
});

export const FilaCompra = z.object({
  id,
  descripcion: texto(500).min(1),
  producto_id: opcional(id),
  nota: opcional(texto(1000)),
  /** Instante ISO completo (toISOString), no fecha de calendario. */
  creado_el: z.string().regex(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/),
  comprado_el: opcional(fecha),
  ...comun,
});

export const FilaAjuste = z.object({
  id,
  valor: texto(20_000),
  ...comun,
});

export const TABLAS = {
  productos: FilaProducto,
  unidades: FilaUnidad,
  compra: FilaCompra,
  ajustes: FilaAjuste,
} as const;

export type NombreTabla = keyof typeof TABLAS;
export const NOMBRES_TABLAS = Object.keys(TABLAS) as NombreTabla[];

export type Fila = Record<string, string | number | null>;

/** Columnas de datos de cada tabla (sin id ni las de sincronización), en el orden del esquema. */
export const COLUMNAS: Record<NombreTabla, string[]> = Object.fromEntries(
  NOMBRES_TABLAS.map((t) => [t, Object.keys(TABLAS[t].shape).filter((c) => !['id', 'actualizado', 'borrado'].includes(c))]),
) as Record<NombreTabla, string[]>;

/** Columnas NOT NULL del esquema: en una fila borrada se guardan vacías. */
const NO_NULAS = new Set(['marca', 'nombre', 'categoria', 'producto_id', 'descripcion', 'creado_el', 'valor']);

/**
 * Valida una fila recibida. Las borradas pueden venir solo con id + actualizado; sus datos se
 * vacían (no hace falta guardar lo que ya no existe).
 */
export function validarFila(tabla: NombreTabla, entrada: unknown): Fila {
  const marca = borrada.safeParse(entrada);
  if (marca.success) {
    const vacia = Object.fromEntries(
      COLUMNAS[tabla].map((c) => [c, tabla === 'compra' && c === 'producto_id' ? null : NO_NULAS.has(c) ? '' : null]),
    );
    return { ...vacia, id: marca.data.id, actualizado: marca.data.actualizado, borrado: 1 };
  }
  return TABLAS[tabla].parse(entrada) as Fila;
}
