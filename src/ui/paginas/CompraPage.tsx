import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import type { ArticuloConProducto, MotivoSugerencia } from '@/application/ServicioCompra';
import type { ThemeColor } from '@/constants/theme';
import { CATEGORIAS } from '@/domain/productos/Categoria';
import type { Producto } from '@/domain/productos/Producto';
import { coincide } from '@/utils/texto';

import { Boton, Cabecera, Hoja, Miniatura, mensajeDe, useConfirmar } from '../componentes/comunes';
import { Icono } from '../componentes/Icono';
import { useConsulta, useTocador } from '../Tocador';
import { EstadoSincronizacion } from './EstadoSincronizacion';
import type { DatosAlta } from './FormulariosPage';

const MOTIVO: Record<MotivoSugerencia, { texto: string; color: ThemeColor }> = {
  caducado: { texto: 'Caducado', color: 'caducado' },
  caducaPronto: { texto: 'Caduca pronto', color: 'caducaPronto' },
  terminado: { texto: 'Terminado', color: 'neutro' },
};

export function CompraPage() {
  const { compra, neceser } = useTocador();
  const navigate = useNavigate();
  const lista = useConsulta((s) => s.compra.lista(new Date()), []);
  const [texto, setTexto] = useState('');
  const [recien, setRecien] = useState<Producto>();
  const [error, setError] = useState<string>();
  const confirmar = useConfirmar();
  const accion = (f: () => Promise<unknown>) => f().catch((e) => setError(mensajeDe(e)));

  async function anadirTexto(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim()) return;
    await accion(() => compra.anadirTexto(texto));
    setTexto('');
  }

  async function marcar({ articulo, producto }: ArticuloConProducto) {
    const comprado = !articulo.comprado;
    await accion(() => compra.marcarComprado(articulo.id, comprado));
    if (comprado && producto) setRecien(producto);
  }

  const quitar = ({ articulo }: ArticuloConProducto) =>
    confirmar.pedir({
      titulo: '¿Quitar de la lista?',
      mensaje: articulo.descripcion,
      accion: 'Quitar',
      peligro: true,
      alAceptar: () => accion(() => compra.eliminar(articulo.id)),
    });

  const darDeAlta = (descripcion: string) => navigate('/producto/nuevo', { state: { nombre: descripcion } satisfies DatosAlta });

  return (
    <>
      <header className="cabecera">
        <h1>Compra</h1>
        <EstadoSincronizacion />
      </header>
      <main className="contenido">
        <form onSubmit={anadirTexto} style={{ display: 'flex', gap: 8 }}>
          <input className="entrada" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Añadir algo (p. ej. algodones)" enterKeyHint="done" style={{ borderRadius: 999 }} />
          <button type="submit" className="boton-redondo" style={{ background: 'var(--primary)', color: 'var(--on-primary)', width: 46, height: 46 }} aria-label="Añadir">
            <Icono nombre="mas" tamano={24} />
          </button>
        </form>
        <Link to="/compra/anadir" className="boton secundario" style={{ textDecoration: 'none' }}>
          Añadir de mi neceser
        </Link>
        {error && <p className="error">{error}</p>}

        {lista &&
          (lista.pendientes.length === 0 ? (
            <span className="secundario centrado" style={{ padding: '16px 0' }}>
              La lista está vacía.
            </span>
          ) : (
            <div className="lista">
              {lista.pendientes.map((item) => (
                <FilaArticulo key={item.articulo.id} item={item} onMarcar={marcar} onQuitar={quitar} onDarDeAlta={darDeAlta} />
              ))}
            </div>
          ))}

        {lista && lista.sugerencias.length > 0 && (
          <section className="seccion">
            <span className="pequeno negrita">Para reponer</span>
            <div className="lista">
              {lista.sugerencias.map(({ producto, motivo }) => (
                <div key={producto.id} className="fila-lista">
                  <Miniatura foto={producto.foto} marca={producto.marca} colorTono={producto.colorTono} tamano={40} />
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                    <span className="recorte">
                      {producto.marca} · {producto.nombre}
                    </span>
                    <span className="pequeno" style={{ color: `var(--${MOTIVO[motivo].color})` }}>
                      {MOTIVO[motivo].texto}
                    </span>
                  </div>
                  <button style={{ color: 'var(--primary)' }} aria-label="Añadir a la lista" onClick={() => accion(() => compra.anadirProducto(producto))}>
                    <Icono nombre="masCirculo" tamano={28} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {lista && lista.comprados.length > 0 && (
          <section className="seccion">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="pequeno negrita">Comprados ({lista.comprados.length})</span>
              <button className="enlace" onClick={() => accion(() => compra.vaciarComprados())}>
                Vaciar
              </button>
            </div>
            <div className="lista">
              {lista.comprados.map((item) => (
                <FilaArticulo key={item.articulo.id} item={item} onMarcar={marcar} onQuitar={quitar} onDarDeAlta={darDeAlta} />
              ))}
            </div>
          </section>
        )}
      </main>

      <Hoja abierta={!!recien} onCerrar={() => setRecien(undefined)}>
        <h2 className="subtitulo">¡Comprado!</h2>
        <p className="secundario" style={{ margin: 0 }}>
          ¿Añado un bote nuevo de {recien?.nombre} a tu neceser?
        </p>
        <div className="fila-botones">
          <Boton variante="secundario" onClick={() => setRecien(undefined)}>
            No
          </Boton>
          <Boton
            onClick={() => {
              const p = recien!;
              setRecien(undefined);
              accion(() => neceser.nuevoBote(p.id, { fechaCompra: new Date() }));
            }}
          >
            Añadir bote
          </Boton>
        </div>
      </Hoja>
      {confirmar.hoja}
    </>
  );
}

function FilaArticulo(props: {
  item: ArticuloConProducto;
  onMarcar: (i: ArticuloConProducto) => void;
  onQuitar: (i: ArticuloConProducto) => void;
  onDarDeAlta: (descripcion: string) => void;
}) {
  const { articulo, producto } = props.item;
  const comprado = articulo.comprado;
  return (
    <div className="fila-lista">
      <button
        style={{ color: comprado ? 'var(--primary)' : 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, textAlign: 'left' }}
        aria-pressed={comprado}
        onClick={() => props.onMarcar(props.item)}
      >
        <Icono nombre={comprado ? 'checkCirculo' : 'circulo'} tamano={26} />
        {producto && <Miniatura foto={producto.foto} marca={producto.marca} colorTono={producto.colorTono} tamano={40} />}
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', color: 'var(--text)' }}>
          <span style={{ textDecoration: comprado ? 'line-through' : undefined, opacity: comprado ? 0.6 : 1 }}>{articulo.descripcion}</span>
          {articulo.nota && <span className="pequeno secundario">{articulo.nota}</span>}
        </span>
      </button>
      {comprado && !articulo.productoId && (
        <button className="enlace pequeno" onClick={() => props.onDarDeAlta(articulo.descripcion)}>
          Dar de alta
        </button>
      )}
      <button style={{ color: 'var(--text-secondary)', padding: 4 }} aria-label="Quitar de la lista" onClick={() => props.onQuitar(props.item)}>
        <Icono nombre="cerrar" tamano={20} />
      </button>
    </div>
  );
}

export function AnadirCompraPage() {
  const { compra } = useTocador();
  const datos = useConsulta(async (s) => {
    const hoy = new Date();
    const [resumen, lista] = await Promise.all([s.neceser.resumen(hoy), s.compra.lista(hoy)]);
    return {
      productos: resumen.map((r) => r.producto).sort((a, b) => a.marca.localeCompare(b.marca) || a.nombre.localeCompare(b.nombre)),
      enLista: new Set(lista.pendientes.flatMap((p) => (p.articulo.productoId ? [p.articulo.productoId] : []))),
    };
  }, []);
  const [busqueda, setBusqueda] = useState('');
  const visibles = (datos?.productos ?? []).filter((p) => coincide([p.marca, p.nombre, p.tono, CATEGORIAS[p.categoria].nombre].join(' '), busqueda));

  return (
    <>
      <Cabecera titulo="Añadir a la compra" atras />
      <main className="contenido">
        <div className="buscador">
          <Icono nombre="buscar" tamano={20} />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por marca, nombre, tono…" />
        </div>
        {datos && visibles.length === 0 && (
          <span className="secundario centrado">{datos.productos.length === 0 ? 'Aún no tienes productos en el neceser.' : 'No hay ninguno que coincida.'}</span>
        )}
        {visibles.length > 0 && (
          <div className="lista">
            {visibles.map((p) => {
              const anadido = datos!.enLista.has(p.id);
              return (
                <button key={p.id} className="fila-lista" disabled={anadido} onClick={() => compra.anadirProducto(p)}>
                  <Miniatura foto={p.foto} marca={p.marca} colorTono={p.colorTono} tamano={44} />
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                    <span className="marca">{p.marca}</span>
                    <span>{[p.nombre, p.tono].filter(Boolean).join(' · ')}</span>
                  </span>
                  {anadido ? (
                    <span className="pequeno" style={{ color: 'var(--vigente)', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Icono nombre="check" tamano={18} /> En la lista
                    </span>
                  ) : (
                    <span style={{ color: 'var(--primary)' }}>
                      <Icono nombre="masCirculo" tamano={28} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
