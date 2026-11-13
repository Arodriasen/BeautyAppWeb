import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import type { FichaExterna, TonoSugerido } from '@/application/CatalogoExterno';
import type { ResultadoConNeceser } from '@/application/ServicioEscaneo';
import type { Unidad } from '@/domain/inventario/Unidad';
import { parsearListaInci } from '@/domain/productos/Ingredientes';
import type { Producto } from '@/domain/productos/Producto';

import { Boton, Cabecera, Campo, CampoFecha, mensajeDe } from '../componentes/comunes';
import {
  BuscadorProducto,
  CamposBote,
  CamposProducto,
  esCategoria,
  SelectorFoto,
  TonosSugeridos,
  useCamposBote,
  useCamposProducto,
} from '../componentes/formulario';
import { useConsulta, useTocador } from '../Tocador';

/** Lo que llega del escáner (o del "Dar de alta" de la compra). Todo opcional: alta a mano = nada. */
export interface DatosAlta {
  ean?: string;
  ficha?: FichaExterna;
  sinConexion?: boolean;
  nombre?: string;
}

/** Vuelve atrás; si se entró directo a la página (sin historial), a la ficha o al neceser. */
function useVolver() {
  const navigate = useNavigate();
  return (alternativa = '/') => (window.history.state?.idx > 0 ? navigate(-1) : navigate(alternativa, { replace: true }));
}

export function NuevoProductoPage() {
  const alta = (useLocation().state ?? {}) as DatosAlta;
  const navigate = useNavigate();
  const volver = useVolver();
  const { neceser, escaneo } = useTocador();
  const f = alta.ficha;
  const producto = useCamposProducto({
    marca: f?.marca ?? '',
    nombre: f?.nombre ?? alta.nombre ?? '',
    categoria: esCategoria(f?.categoria) ? f.categoria : undefined,
    pao: f?.paoMeses ? String(f.paoMeses) : '',
  });
  // La del catálogo viene preseleccionada; se puede cambiar por una propia.
  const [foto, setFoto] = useState<string | undefined>(f?.imagenUrl);
  const [ean, setEan] = useState<string | undefined>(alta.ean);
  const [fuente, setFuente] = useState<string | undefined>(f?.fuente);
  const desdeEscaner = !!alta.ean;
  const [tonos, setTonos] = useState<TonoSugerido[]>();
  const bote = useCamposBote();
  const [error, setError] = useState<string>();
  const [guardando, setGuardando] = useState(false);

  // Del escáner no llegan tonos: se buscan aparte para no frenar el escaneo.
  useEffect(() => {
    if (!desdeEscaner) return;
    let vigente = true;
    escaneo.buscarTonos(f?.marca, f?.nombre).then((t) => vigente && t && setTonos(t));
    return () => {
      vigente = false;
    };
  }, [desdeEscaner, escaneo, f?.marca, f?.nombre]);

  async function guardar() {
    const r = producto.validar();
    if ('error' in r) return setError(r.error);
    setError(undefined);
    setGuardando(true);
    try {
      const id = await neceser.nuevoProducto({ ...r.datos, ean, foto, ...bote.valor });
      navigate(`/producto/${id}`, { replace: true });
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  }

  function elegir(r: ResultadoConNeceser) {
    if (r.productoId) return navigate(`/producto/${r.productoId}?yaLoTienes`, { replace: true });
    producto.cambiar({
      marca: r.marca ?? '',
      nombre: r.nombre ?? '',
      ...(r.categoria && { categoria: r.categoria }),
      pao: r.paoMeses ? String(r.paoMeses) : '',
    });
    if (r.imagenUrl) setFoto(r.imagenUrl);
    setEan(r.ean);
    setFuente(r.fuente);
    setTonos(r.tonos);
    setError(undefined);
  }

  return (
    <>
      <Cabecera titulo="Nuevo producto" atras />
      <main className="contenido">
        {!desdeEscaner && <BuscadorProducto onElegir={elegir} />}
        {(ean || fuente || alta.sinConexion || desdeEscaner) && (
          <div className="aviso neutro">
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
              {ean && <span className="pequeno secundario">Código {ean}</span>}
              <span className="pequeno">
                {fuente
                  ? `Datos de ${fuente}. Revísalos: a veces vienen en otro idioma o incompletos.`
                  : alta.sinConexion
                    ? 'Sin conexión: no se ha podido buscar el producto. Rellénalo a mano.'
                    : 'No lo hemos encontrado. Rellénalo y la próxima vez que lo escanees lo reconocerá.'}
              </span>
            </div>
            {!desdeEscaner && ean && (
              <button className="enlace" onClick={() => setEan(undefined)}>
                Quitar código
              </button>
            )}
          </div>
        )}
        {tonos && (
          <TonosSugeridos
            tonos={tonos}
            elegido={producto.valores.colorTono}
            onElegir={(t) => producto.cambiar({ colorTono: t.color, ...(t.nombre && { tono: t.nombre }) })}
          />
        )}
        <CamposProducto {...producto} />
        <div className="campo">
          <span>Foto (opcional)</span>
          <SelectorFoto valor={foto} onCambio={setFoto} />
        </div>
        <CamposBote {...bote.props} />
        {error && <p className="error">{error}</p>}
        <Boton onClick={guardar} disabled={guardando}>
          Guardar
        </Boton>
        <Boton variante="secundario" onClick={() => volver()}>
          Cancelar
        </Boton>
      </main>
    </>
  );
}

export function EditarProductoPage() {
  const { id = '' } = useParams();
  const producto = useConsulta(async (s) => (await s.neceser.detalle(id, new Date()))?.producto ?? null, [id]);
  if (producto === undefined) return <Cabecera titulo="Editar" atras />;
  if (producto === null) return <NoExiste titulo="Editar" texto="Este producto ya no existe." />;
  // El formulario se monta con el producto ya cargado para que arranque relleno.
  return <FormularioProducto producto={producto} />;
}

function FormularioProducto({ producto }: { producto: Producto }) {
  const { neceser } = useTocador();
  const volver = useVolver();
  const campos = useCamposProducto({
    marca: producto.marca,
    nombre: producto.nombre,
    tono: producto.tono ?? '',
    colorTono: producto.colorTono,
    categoria: producto.categoria,
    pao: producto.pao ? String(producto.pao.meses) : '',
  });
  const [ean, setEan] = useState(producto.ean?.valor ?? '');
  const [error, setError] = useState<string>();
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const r = campos.validar();
    if ('error' in r) return setError(r.error);
    setError(undefined);
    setGuardando(true);
    try {
      await neceser.editarProducto(producto.id, { ...r.datos, ean });
      volver(`/producto/${producto.id}`);
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  }

  return (
    <>
      <Cabecera titulo="Editar" atras />
      <main className="contenido">
        <CamposProducto {...campos} />
        <Campo
          etiqueta="Código de barras (opcional)"
          value={ean}
          onChange={(e) => setEan(e.target.value)}
          inputMode="numeric"
          maxLength={13}
          placeholder="8, 12 o 13 cifras"
        />
        {error && <p className="error">{error}</p>}
        <Boton onClick={guardar} disabled={guardando}>
          Guardar cambios
        </Boton>
      </main>
    </>
  );
}

export function IngredientesProductoPage() {
  const { id = '' } = useParams();
  const producto = useConsulta(async (s) => (await s.neceser.detalle(id, new Date()))?.producto ?? null, [id]);
  if (producto === undefined) return <Cabecera titulo="Ingredientes" atras />;
  if (producto === null) return <NoExiste titulo="Ingredientes" texto="Este producto ya no existe." />;
  return <FormularioIngredientes producto={producto} />;
}

function FormularioIngredientes({ producto }: { producto: Producto }) {
  const { ingredientes } = useTocador();
  const volver = useVolver();
  const [texto, setTexto] = useState(producto.ingredientes?.join(', ') ?? '');
  const [error, setError] = useState<string>();
  const cuantos = parsearListaInci(texto).length;

  async function guardar() {
    try {
      await ingredientes.guardarLista(producto.id, texto);
      volver(`/producto/${producto.id}`);
    } catch (e) {
      setError(mensajeDe(e));
    }
  }

  return (
    <>
      <Cabecera titulo="Ingredientes" atras />
      <main className="contenido">
        <span className="pequeno secundario">
          Copia la lista de la caja («Ingredients: Aqua, Glycerin…») separando los ingredientes con comas o en líneas distintas.
          Si la tienes en una web, puedes pegarla tal cual.
        </span>
        <textarea
          className="entrada"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Aqua, Glycerin, Niacinamide…"
          autoCorrect="off"
          spellCheck={false}
          rows={10}
        />
        <span className="pequeno secundario">{cuantos === 0 ? 'Sin ingredientes: al guardar se borrará la lista.' : `${cuantos} ingredientes.`}</span>
        {error && <p className="error">{error}</p>}
        <Boton onClick={guardar}>Guardar</Boton>
      </main>
    </>
  );
}

export function NuevoBotePage() {
  const { id = '' } = useParams();
  const { neceser } = useTocador();
  const volver = useVolver();
  const bote = useCamposBote();
  const [error, setError] = useState<string>();
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setGuardando(true);
    try {
      await neceser.nuevoBote(id, bote.valor);
      volver(`/producto/${id}`);
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  }

  return (
    <>
      <Cabecera titulo="Otro bote" atras />
      <main className="contenido">
        <CamposBote {...bote.props} />
        {error && <p className="error">{error}</p>}
        <Boton onClick={guardar} disabled={guardando}>
          Guardar
        </Boton>
      </main>
    </>
  );
}

export function EditarBotePage() {
  const { id = '' } = useParams();
  const bote = useConsulta(async (s) => (await s.neceser.obtenerBote(id)) ?? null, [id]);
  if (bote === undefined) return <Cabecera titulo="Fechas del bote" atras />;
  if (bote === null) return <NoExiste titulo="Fechas del bote" texto="Este bote ya no existe." />;
  return <FormularioBote bote={bote} />;
}

function FormularioBote({ bote }: { bote: Unidad }) {
  const { neceser } = useTocador();
  const volver = useVolver();
  const [apertura, setApertura] = useState(bote.fechaApertura);
  const [caducidad, setCaducidad] = useState(bote.caducidadFabricante);
  const [compra, setCompra] = useState(bote.fechaCompra);
  const [error, setError] = useState<string>();
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setError(undefined);
    setGuardando(true);
    try {
      await neceser.corregirBote(bote.id, { fechaApertura: apertura, caducidadFabricante: caducidad, fechaCompra: compra });
      volver(`/producto/${bote.productoId}`);
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  }

  return (
    <>
      <Cabecera titulo="Fechas del bote" atras />
      <main className="contenido">
        <CampoFecha etiqueta="Abierto el" valor={apertura} onCambio={setApertura} max={new Date()} />
        <span className="pequeno secundario">Si la borras, el bote vuelve a estar sin abrir.</span>
        <CampoFecha etiqueta="Caducidad impresa" valor={caducidad} onCambio={setCaducidad} min={new Date(2000, 0, 1)} />
        <CampoFecha etiqueta="Comprado el" valor={compra} onCambio={setCompra} max={new Date()} />
        {bote.fechaTerminado && (
          <span className="pequeno secundario">Este bote está terminado; la fecha de terminado no se cambia aquí.</span>
        )}
        {error && <p className="error">{error}</p>}
        <Boton onClick={guardar} disabled={guardando}>
          Guardar cambios
        </Boton>
      </main>
    </>
  );
}

function NoExiste({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <>
      <Cabecera titulo={titulo} atras />
      <main className="contenido">
        <p>{texto}</p>
      </main>
    </>
  );
}
