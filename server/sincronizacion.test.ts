import { beforeEach, describe, expect, it } from 'vitest';

import { D1DePrueba } from './d1-de-prueba';
import { borrarFoto, guardarFoto, leerFoto, nombreValido } from './fotos';
import { ErrorPeticion, leerPeticion, MAX_FILAS_RESPUESTA, sincronizar } from './sincronizacion';

const producto = (id: string, actualizado: number, extra: object = {}) => ({
  id,
  marca: 'NYX',
  nombre: 'Butter Gloss',
  categoria: 'labios',
  actualizado,
  ...extra,
});

let db: D1DePrueba;
beforeEach(async () => {
  db = await D1DePrueba.crear();
});

async function sync(desde: number, cambios: object = {}) {
  const p = leerPeticion({ desde, cambios });
  return sincronizar(db, p.desde, p.cambios);
}

describe('sincronizar', () => {
  it('la primera vez sin nada devuelve vacío y versión 0', async () => {
    const r = await sync(0);
    expect(r).toMatchObject({ hasta: 0, quedan: false, cambios: { productos: [], unidades: [], compra: [], ajustes: [] } });
  });

  it('guarda lo que sube un dispositivo y se lo entrega al otro', async () => {
    const a = await sync(0, {
      productos: [producto('p1', 100, { tono: '120 Ivory', pao_meses: 12 })],
      unidades: [{ id: 'u1', producto_id: 'p1', fecha_apertura: '2026-11-01', actualizado: 100 }],
      ajustes: [{ id: 'avisos', valor: '{"diasAntes":7}', actualizado: 100 }],
    });
    expect(a.hasta).toBe(1);

    const b = await sync(0);
    expect(b.cambios.productos).toEqual([
      expect.objectContaining({ id: 'p1', tono: '120 Ivory', pao_meses: 12, ean: null, borrado: 0, actualizado: 100 }),
    ]);
    expect(b.cambios.unidades[0]).toMatchObject({ id: 'u1', fecha_apertura: '2026-11-01', fecha_compra: null });
    expect(b.cambios.ajustes[0]).toMatchObject({ id: 'avisos', valor: '{"diasAntes":7}' });
    expect(b.cambios.productos[0]).not.toHaveProperty('version');

    // Ya al día: nada nuevo.
    const c = await sync(b.hasta);
    expect(c.cambios.productos).toEqual([]);
  });

  it('gana el cambio más reciente, aunque llegue después', async () => {
    await sync(0, { productos: [producto('p1', 200, { tono: 'nuevo' })] });
    const r = await sync(0, { productos: [producto('p1', 100, { tono: 'viejo' })] });
    expect(r.cambios.productos).toHaveLength(1);
    expect(r.cambios.productos[0].tono).toBe('nuevo');
  });

  it('si rechaza un cambio, devuelve al dispositivo la fila que manda', async () => {
    const a = await sync(0, { productos: [producto('p1', 200, { tono: 'nuevo' })] });
    const r = await sync(a.hasta, { productos: [producto('p1', 100, { tono: 'viejo' })] });
    expect(r.cambios.productos).toEqual([expect.objectContaining({ id: 'p1', tono: 'nuevo', actualizado: 200 })]);
  });

  it('500 cambios caben en pocas consultas de D1', async () => {
    const ingredientes = JSON.stringify(Array.from({ length: 300 }, (_, i) => `INGREDIENTE LARGO NUMERO ${i}`));
    await sync(0, { productos: Array.from({ length: 500 }, (_, i) => producto(`p${i}`, 1, { ingredientes })) });
    expect(db.ultimoLote).toBeLessThan(50);
    const r = await sync(0);
    expect(r.cambios.productos).toHaveLength(500);
    expect(JSON.parse(String(r.cambios.productos[0].ingredientes))).toHaveLength(300);
  });

  it('un cambio rechazado no genera versión nueva para los demás', async () => {
    const a = await sync(0, { productos: [producto('p1', 200)] });
    await sync(a.hasta, { productos: [producto('p1', 100, { tono: 'viejo' })] });
    const r = await sync(a.hasta);
    expect(r.cambios.productos).toEqual([]);
  });

  it('los borrados llegan como marca y vacían los datos', async () => {
    const a = await sync(0, { productos: [producto('p1', 100, { tono: 'x' })] });
    await sync(a.hasta, { productos: [{ id: 'p1', actualizado: 200, borrado: true }] });
    const r = await sync(a.hasta);
    expect(r.cambios.productos[0]).toMatchObject({ id: 'p1', borrado: 1, tono: null, marca: '' });
  });

  it('un borrado de algo que el servidor no conocía también se guarda', async () => {
    await sync(0, { compra: [{ id: 'c1', actualizado: 5, borrado: 1 }] });
    const r = await sync(0);
    expect(r.cambios.compra[0]).toMatchObject({ id: 'c1', borrado: 1, producto_id: null });
  });

  it('reparte las respuestas grandes en varias llamadas sin perder filas', async () => {
    const lote = (desde: number, n: number) =>
      Array.from({ length: n }, (_, i) => producto(`p${desde + i}`, 1));
    await sync(0, { productos: lote(0, 400) });
    await sync(0, { productos: lote(400, 400) });

    const vistos = new Set<string>();
    let desde = 0;
    let vueltas = 0;
    for (;;) {
      const r = await sync(desde);
      r.cambios.productos.forEach((f) => vistos.add(String(f.id)));
      expect(r.cambios.productos.length).toBeLessThanOrEqual(MAX_FILAS_RESPUESTA);
      desde = r.hasta;
      if (!r.quedan) break;
      if (++vueltas > 5) throw new Error('no avanza');
    }
    expect(vistos.size).toBe(800);
  });
});

describe('leerPeticion', () => {
  it('rechaza filas mal formadas', () => {
    expect(() => leerPeticion({ desde: 0, cambios: { unidades: [{ id: 'u1', actualizado: 1, producto_id: 'p', fecha_compra: '1/2/2026' }] } })).toThrow(
      ErrorPeticion,
    );
    expect(() => leerPeticion({ desde: -1 })).toThrow(ErrorPeticion);
    expect(() => leerPeticion({ desde: 0, cambios: { looks: [] } })).toThrow(ErrorPeticion);
  });

  it('limita el número de cambios por petición', () => {
    const muchos = Array.from({ length: 501 }, (_, i) => ({ id: `a${i}`, valor: '1', actualizado: 1 }));
    expect(() => leerPeticion({ desde: 0, cambios: { ajustes: muchos } })).toThrow(/500/);
  });
});

describe('fotos', () => {
  it('guarda, lee y borra; reintentar la subida no la cambia', async () => {
    const nombre = '3f2a9c1e-0000-4000-8000-000000000001.jpg';
    expect(nombreValido(nombre)).toBe(true);
    expect(nombreValido('../secreto.jpg')).toBe(false);

    await guardarFoto(db, nombre, 'image/jpeg', new Uint8Array([1, 2, 3]).buffer, 1);
    await guardarFoto(db, nombre, 'image/jpeg', new Uint8Array([9]).buffer, 2);
    const f = await leerFoto(db, nombre);
    expect(f?.tipo).toBe('image/jpeg');
    expect([...new Uint8Array(f!.datos)]).toEqual([1, 2, 3]);

    await borrarFoto(db, nombre);
    expect(await leerFoto(db, nombre)).toBeUndefined();
  });
});
