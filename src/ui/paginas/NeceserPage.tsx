import { useState } from 'react';
import { Link } from 'react-router-dom';

import type { ResumenProducto } from '@/application/ServicioNeceser';
import { CATEGORIAS, type Familia } from '@/domain/productos/Categoria';
import { ingredientesEvitados } from '@/domain/productos/Ingredientes';
import { coincide } from '@/utils/texto';

import { BotePao, EstadoCaducidad, Miniatura } from '../componentes/comunes';
import { Icono } from '../componentes/Icono';
import { useConsulta } from '../Tocador';
import { EstadoSincronizacion } from './EstadoSincronizacion';

type Urgencia = 'caducado' | 'caducaPronto';

const FAMILIAS: { valor: Familia | undefined; texto: string }[] = [
  { valor: undefined, texto: 'Todo' },
  { valor: 'maquillaje', texto: 'Maquillaje' },
  { valor: 'cuidado', texto: 'Cuidado' },
  { valor: 'otros', texto: 'Otros' },
];

const textoBuscable = ({ producto: p }: ResumenProducto) =>
  [p.marca, p.nombre, p.tono, CATEGORIAS[p.categoria].nombre].filter(Boolean).join(' ');

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function NeceserPage() {
  const datos = useConsulta(async (s) => {
    const [resumen, ajustes] = await Promise.all([s.neceser.resumen(new Date()), s.ingredientes.obtenerAjustes()]);
    return { resumen, evitar: ajustes.evitar };
  }, []);
  const [busqueda, setBusqueda] = useState('');
  const [familia, setFamilia] = useState<Familia>();
  const [urgencia, setUrgencia] = useState<Urgencia>();

  const cabecera = (
    <header className="cabecera">
      <h1>Neceser</h1>
      <EstadoSincronizacion />
      <Link to="/ajustes" className="accion" aria-label="Ajustes">
        <Icono nombre="ajustes" />
      </Link>
    </header>
  );

  if (!datos) return cabecera;
  const { resumen, evitar } = datos;

  if (!resumen.length) {
    return (
      <>
        {cabecera}
        <main className="contenido">
          <div className="vacio">
            <div className="circulo">
              <BotePao meses="12M" tamano={56} />
            </div>
            <h2 className="subtitulo">Tu neceser está vacío</h2>
            <p className="secundario" style={{ margin: 0 }}>
              Añade tus productos y verás de un vistazo cuáles caducan pronto.
            </p>
            <div style={{ alignSelf: 'stretch', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Link to="/producto/escanear" className="boton" style={{ textDecoration: 'none' }}>
                Escanear un producto
              </Link>
              <Link to="/producto/nuevo" className="boton secundario" style={{ textDecoration: 'none' }}>
                Añadir a mano
              </Link>
            </div>
          </div>
        </main>
      </>
    );
  }

  const caducados = resumen.filter((r) => r.estado.tipo === 'caducado').length;
  const pronto = resumen.filter((r) => r.estado.tipo === 'caducaPronto').length;
  const visibles = resumen.filter(
    (r) =>
      (!familia || CATEGORIAS[r.producto.categoria].familia === familia) &&
      (!urgencia || r.estado.tipo === urgencia) &&
      coincide(textoBuscable(r), busqueda),
  );
  const hayFiltro = !!(busqueda.trim() || familia || urgencia);
  const alternar = (u: Urgencia) => setUrgencia(urgencia === u ? undefined : u);

  return (
    <>
      {cabecera}
      <main className="contenido">
        {/* Los avisos de caducidad de la web: lo que urge, nada más abrir. */}
        {caducados + pronto > 0 && (
          <div className="chips">
            {caducados > 0 && (
              <button
                className="pastilla"
                aria-pressed={urgencia === 'caducado'}
                style={urgencia === 'caducado' ? { background: 'var(--caducado)', color: '#fff' } : { background: 'var(--caducadoSoft)', color: 'var(--caducado)' }}
                onClick={() => alternar('caducado')}
              >
                {plural(caducados, 'caducado', 'caducados')}
              </button>
            )}
            {pronto > 0 && (
              <button
                className="pastilla"
                aria-pressed={urgencia === 'caducaPronto'}
                style={
                  urgencia === 'caducaPronto'
                    ? { background: 'var(--caducaPronto)', color: '#fff' }
                    : { background: 'var(--caducaProntoSoft)', color: 'var(--caducaPronto)' }
                }
                onClick={() => alternar('caducaPronto')}
              >
                {plural(pronto, 'caduca pronto', 'caducan pronto')}
              </button>
            )}
          </div>
        )}

        <div className="buscador">
          <Icono nombre="buscar" tamano={20} />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar marca, nombre, tono…" enterKeyHint="search" />
          {busqueda && (
            <button aria-label="Borrar la búsqueda" onClick={() => setBusqueda('')}>
              <Icono nombre="cerrarCirculo" tamano={18} />
            </button>
          )}
        </div>

        <div className="chips">
          {FAMILIAS.map(({ valor, texto }) => (
            <button key={texto} className={`chip ${familia === valor ? 'activo' : ''}`} aria-pressed={familia === valor} onClick={() => setFamilia(valor)}>
              {texto}
            </button>
          ))}
        </div>

        {visibles.map((r) => (
          <FilaProducto key={r.producto.id} resumen={r} evitar={evitar} />
        ))}

        {visibles.length === 0 && (
          <div className="vacio" style={{ padding: '32px 0' }}>
            <span className="secundario">Ningún producto coincide.</span>
            {hayFiltro && (
              <button
                className="enlace"
                onClick={() => {
                  setBusqueda('');
                  setFamilia(undefined);
                  setUrgencia(undefined);
                }}
              >
                Quitar filtros
              </button>
            )}
          </div>
        )}
      </main>
      <div className="fabs">
        <Link to="/producto/nuevo" className="fab pequeno" aria-label="Añadir a mano" title="Añadir a mano">
          <Icono nombre="mas" />
        </Link>
        <Link to="/producto/escanear" className="fab" aria-label="Escanear el código de barras" title="Escanear el código de barras">
          <Icono nombre="escanear" tamano={28} />
        </Link>
      </div>
    </>
  );
}

function FilaProducto({ resumen, evitar }: { resumen: ResumenProducto; evitar: string[] }) {
  const { producto, estado, botesEnUso, botesAbiertos } = resumen;
  const subtitulo = [CATEGORIAS[producto.categoria].nombre, producto.tono].filter(Boolean).join(' · ');
  const conEvitados = ingredientesEvitados(producto.ingredientes ?? [], evitar).length > 0;
  return (
    <Link to={`/producto/${producto.id}`} className="fila-producto" style={{ opacity: estado.tipo === 'terminado' ? 0.55 : 1 }}>
      <Miniatura foto={producto.foto} marca={producto.marca} colorTono={producto.colorTono} tamano={52} />
      <div className="texto">
        <span className="marca">{producto.marca}</span>
        <span className="recorte" style={{ fontWeight: 500 }}>
          {producto.nombre}
        </span>
        <span className="pequeno secundario recorte">{subtitulo}</span>
        <EstadoCaducidad estado={estado} abierto={botesAbiertos > 0} />
      </div>
      {conEvitados && (
        <span style={{ color: 'var(--caducado)' }} title="Contiene ingredientes que evitas" aria-label="Contiene ingredientes que evitas">
          <Icono nombre="alerta" tamano={20} />
        </span>
      )}
      {botesEnUso > 1 && <span className="contador">×{botesEnUso}</span>}
    </Link>
  );
}
