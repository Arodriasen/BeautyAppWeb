import { beforeEach, describe, expect, it } from 'vitest';

import { ServicioCompra } from '../src/application/ServicioCompra';
import { ServicioNeceser } from '../src/application/ServicioNeceser';
import { AlmacenMemoria } from '../src/infrastructure/local/AlmacenLocal';
import { AjustesLocales, CompraLocal, ProductosLocales, UnidadesLocales } from '../src/infrastructure/local/repositorios';
import { MotorSync, type ApiSync, type RespuestaSync } from '../src/infrastructure/sync/MotorSync';
import { D1DePrueba } from './d1-de-prueba';
import { leerPeticion, sincronizar } from './sincronizacion';

/** Un dispositivo completo (web o, en el futuro, la APK) contra el servidor de verdad en memoria. */
function dispositivo(db: D1DePrueba, fotosServidor: Map<string, Blob>) {
  const almacen = new AlmacenMemoria();
  let n = 0;
  const id = () => `id-${Math.random().toString(36).slice(2)}-${n++}`;
  const api: ApiSync = {
    async sincronizar(desde, cambios) {
      // Pasa por JSON, como por la red.
      const p = leerPeticion(JSON.parse(JSON.stringify({ desde, cambios })));
      return JSON.parse(JSON.stringify(await sincronizar(db, p.desde, p.cambios))) as RespuestaSync;
    },
    async subirFoto(nombre, blob) {
      fotosServidor.set(nombre, blob);
    },
    async borrarFoto(nombre) {
      fotosServidor.delete(nombre);
    },
  };
  const productos = new ProductosLocales(almacen, () => {});
  const unidades = new UnidadesLocales(almacen, () => {});
  const fotos = { guardar: async () => 'f.jpg', eliminar: async () => {} };
  const neceser = new ServicioNeceser(productos, unidades, fotos, id);
  return {
    almacen,
    neceser,
    compra: new ServicioCompra(new CompraLocal(almacen, () => {}), neceser, id),
    ajustes: new AjustesLocales(almacen, () => {}),
    motor: new MotorSync(almacen, api, () => {}),
  };
}

const hoy = new Date(2026, 10, 13);
let db: D1DePrueba;
let fotos: Map<string, Blob>;
beforeEach(async () => {
  db = await D1DePrueba.crear();
  fotos = new Map();
});

describe('dos dispositivos sincronizando', () => {
  it('lo que da de alta uno aparece en el otro, con sus botes, compra y ajustes', async () => {
    const movil = dispositivo(db, fotos);
    const web = dispositivo(db, fotos);

    const id = await movil.neceser.nuevoProducto({
      marca: 'Maybelline',
      nombre: 'Lash Sensational',
      categoria: 'mascara',
      ean: '3600531139223',
      fechaApertura: new Date(2026, 9, 1),
    });
    const producto = (await movil.neceser.detalle(id, hoy))!.producto;
    await movil.compra.anadirProducto(producto);
    await movil.ajustes.guardarIngredientes({ evitar: ['Parfum'] });
    expect(await movil.motor.pendientes()).toBe(4);

    await movil.motor.sincronizar();
    expect(await movil.motor.pendientes()).toBe(0);
    await web.motor.sincronizar();

    const detalle = await web.neceser.detalle(id, hoy);
    expect(detalle?.producto.nombre).toBe('Lash Sensational');
    expect(detalle?.producto.ean?.valor).toBe('3600531139223');
    expect(detalle?.enUso[0].unidad.fechaApertura).toEqual(new Date(2026, 9, 1));
    expect((await web.compra.lista(hoy)).pendientes).toHaveLength(1);
    expect((await web.ajustes.obtenerIngredientes()).evitar).toEqual(['Parfum']);
  });

  it('los borrados se propagan', async () => {
    const a = dispositivo(db, fotos);
    const b = dispositivo(db, fotos);
    const id = await a.neceser.nuevoProducto({ marca: 'NYX', nombre: 'Gloss', categoria: 'labial' });
    await a.motor.sincronizar();
    await b.motor.sincronizar();
    expect(await b.neceser.resumen(hoy)).toHaveLength(1);

    await b.neceser.eliminarProducto(id);
    await b.motor.sincronizar();
    await a.motor.sincronizar();
    expect(await a.neceser.resumen(hoy)).toHaveLength(0);
    expect(await a.neceser.detalle(id, hoy)).toBeUndefined();
  });

  it('si los dos cambian lo mismo, gana el último cambio', async () => {
    const a = dispositivo(db, fotos);
    const b = dispositivo(db, fotos);
    const id = await a.neceser.nuevoProducto({ marca: 'NYX', nombre: 'Gloss', categoria: 'labial' });
    await a.motor.sincronizar();
    await b.motor.sincronizar();

    await a.neceser.cambiarColorTono(id, '#AA0000');
    await new Promise((r) => setTimeout(r, 5));
    await b.neceser.cambiarColorTono(id, '#00AA00');
    await b.motor.sincronizar();
    await a.motor.sincronizar(); // el de A es más antiguo: el servidor lo rechaza y A recibe el de B
    await b.motor.sincronizar();

    expect((await a.neceser.detalle(id, hoy))!.producto.colorTono).toBe('#00AA00');
    expect((await b.neceser.detalle(id, hoy))!.producto.colorTono).toBe('#00AA00');
    expect(await a.motor.pendientes()).toBe(0);
  });

  it('más de 500 cambios se suben en varias peticiones', async () => {
    const a = dispositivo(db, fotos);
    const b = dispositivo(db, fotos);
    for (let i = 0; i < 260; i++) await a.neceser.nuevoProducto({ marca: 'M', nombre: `P${i}`, categoria: 'otro' });
    expect(await a.motor.pendientes()).toBe(520);
    await a.motor.sincronizar();
    expect(await a.motor.pendientes()).toBe(0);
    await b.motor.sincronizar();
    expect(await b.neceser.resumen(hoy)).toHaveLength(260);
  });

  it('sube las fotos nuevas y borra en el servidor las quitadas', async () => {
    const a = dispositivo(db, fotos);
    await a.almacen.ponerFoto({ nombre: 'abcdefgh-1.jpg', estado: 'subir', blob: new Blob(['x']) });
    await a.motor.sincronizar();
    expect(fotos.has('abcdefgh-1.jpg')).toBe(true);
    expect((await a.almacen.foto('abcdefgh-1.jpg'))?.estado).toBe('ok');

    await a.almacen.ponerFoto({ nombre: 'abcdefgh-1.jpg', estado: 'borrar' });
    await a.motor.sincronizar();
    expect(fotos.has('abcdefgh-1.jpg')).toBe(false);
    expect(await a.almacen.foto('abcdefgh-1.jpg')).toBeUndefined();
  });
});
