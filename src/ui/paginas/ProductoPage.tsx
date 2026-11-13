import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import type { BoteConEstado } from '@/application/ServicioNeceser';
import { nombreDeColor } from '@/constants/tonos';
import { CATEGORIAS } from '@/domain/productos/Categoria';
import { esAlergeno, ingredientesEvitados, type NivelSeguridad } from '@/domain/productos/Ingredientes';
import type { Producto } from '@/domain/productos/Producto';
import { diasEntre } from '@/domain/shared/fechas';
import { colorEstado, formatearFecha } from '@/utils/formato';

import { BotePao, Boton, BotonIcono, Cabecera, CampoFecha, EstadoCaducidad, Hoja, mensajeDe, useConfirmar, useUrlFoto } from '../componentes/comunes';
import { BotonesFoto, SelectorColorTono } from '../componentes/formulario';
import { Icono } from '../componentes/Icono';
import { useConsulta, useTocador } from '../Tocador';

export function ProductoPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { neceser, compra } = useTocador();
  const datos = useConsulta(
    async (s) => {
      const [detalle, enLista, ajustes] = await Promise.all([
        s.neceser.detalle(id, new Date()),
        s.compra.enLista(id),
        s.ingredientes.obtenerAjustes(),
      ]);
      return { detalle, enLista, evitar: ajustes.evitar, tieneClave: !!ajustes.claveInci };
    },
    [id],
  );
  const confirmar = useConfirmar();
  const [eligiendoColor, setEligiendoColor] = useState(false);
  const [abriendo, setAbriendo] = useState<BoteConEstado>();
  const [error, setError] = useState<string>();
  const foto = useUrlFoto(datos?.detalle?.producto.foto);

  if (!datos) return <Cabecera atras />;
  if (!datos.detalle) {
    return (
      <>
        <Cabecera atras />
        <main className="contenido">
          <p>Este producto ya no existe.</p>
        </main>
      </>
    );
  }

  const { producto, enUso, terminados } = datos.detalle;
  const pao = producto.paoEfectivo;
  const nombreColor = producto.colorTono && nombreDeColor(producto.colorTono);
  const accion = (f: () => Promise<unknown>) => () => f().catch((e) => setError(mensajeDe(e)));

  return (
    <>
      <Cabecera atras>
        <Link to={`/producto/${producto.id}/editar`} className="accion" aria-label="Editar el producto">
          <Icono nombre="editar" />
        </Link>
      </Cabecera>
      <main className="contenido">
        {params.has('yaLoTienes') && (
          <div className="aviso">
            <Icono nombre="checkCirculo" tamano={20} />
            ¡Ya lo tienes en tu neceser!
          </div>
        )}

        <div className="portada">
          {foto ? <img src={foto} alt="" /> : <span className="monograma">{producto.marca.charAt(0)}</span>}
          {pao && (
            <span className="pao">
              <BotePao meses={`${pao.meses}M`} tamano={20} />
              {pao.meses} meses
            </span>
          )}
          <div className="botones-foto">
            {producto.foto && (
              <BotonIcono
                icono="papelera"
                etiqueta="Quitar la foto"
                gris
                onClick={() =>
                  confirmar.pedir({
                    titulo: '¿Quitar la foto?',
                    accion: 'Quitar',
                    peligro: true,
                    alAceptar: accion(() => neceser.cambiarFoto(producto.id, undefined)),
                  })
                }
              />
            )}
            <BotonesFoto onElegida={(origen) => accion(() => neceser.cambiarFoto(producto.id, origen))()} />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="marca">{producto.marca}</span>
          <h2 className="titulo">{producto.nombre}</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {producto.colorTono && <span className="muestra" style={{ background: producto.colorTono }} />}
            <span className="secundario" style={{ flex: 1 }}>
              {[producto.tono ?? nombreColor, CATEGORIAS[producto.categoria].nombre].filter(Boolean).join(' · ')}
            </span>
            <button className="enlace" onClick={() => setEligiendoColor(!eligiendoColor)}>
              {eligiendoColor ? 'Listo' : producto.colorTono ? 'Cambiar color' : 'Poner color'}
            </button>
          </div>
          {eligiendoColor && (
            <div className="tarjeta borde">
              <SelectorColorTono valor={producto.colorTono} onCambio={(c) => accion(() => neceser.cambiarColorTono(producto.id, c))()} />
            </div>
          )}
        </div>

        {error && <p className="error">{error}</p>}

        <section className="seccion">
          <h3 className="subtitulo">{enUso.length > 1 ? `En uso · ${enUso.length} botes` : 'En uso'}</h3>
          {enUso.length === 0 && <span className="secundario">No te queda ninguno abierto ni de repuesto.</span>}
          {enUso.map((bote, i) => (
            <TarjetaBote
              key={bote.unidad.id}
              bote={bote}
              etiqueta={enUso.length > 1 ? `Bote ${i + 1}` : undefined}
              onAbrir={() => setAbriendo(bote)}
              onTerminar={() =>
                confirmar.pedir({
                  titulo: '¿Terminado?',
                  mensaje: 'Se moverá a la lista de terminados.',
                  accion: 'Terminado',
                  alAceptar: accion(() => neceser.terminarBote(bote.unidad.id, new Date())),
                })
              }
              onEditar={() => navigate(`/bote/${bote.unidad.id}/editar`)}
              onEliminar={() =>
                confirmar.pedir({
                  titulo: '¿Eliminar este bote?',
                  mensaje: 'Úsalo solo si lo añadiste por error.',
                  accion: 'Eliminar',
                  peligro: true,
                  alAceptar: accion(() => neceser.eliminarBote(bote.unidad.id)),
                })
              }
            />
          ))}
          <div className="fila-botones">
            <Boton variante="secundario" onClick={() => navigate(`/producto/${producto.id}/bote/nuevo`)}>
              Otro bote
            </Boton>
            <Boton variante="secundario" disabled={datos.enLista} onClick={accion(() => compra.anadirProducto(producto))}>
              {datos.enLista ? 'En la lista ✓' : 'A la compra'}
            </Boton>
          </div>
        </section>

        {terminados.length > 0 && (
          <section className="seccion">
            <h3 className="subtitulo">Terminados</h3>
            <div className="lista">
              {terminados.map((u) => (
                <div key={u.id} className="fila-lista pequeno secundario">
                  <Icono nombre="check" tamano={18} />
                  {u.fechaApertura ? `${formatearFecha(u.fechaApertura)} → ` : 'Terminado el '}
                  {formatearFecha(u.fechaTerminado!)}
                </div>
              ))}
            </div>
          </section>
        )}

        <SeccionIngredientes producto={producto} evitar={datos.evitar} tieneClave={datos.tieneClave} />

        <section className="seccion">
          <h3 className="subtitulo">Detalles</h3>
          <div className="lista">
            <Detalle titulo="Categoría" valor={CATEGORIAS[producto.categoria].nombre} />
            <Detalle titulo="Tras abrir" valor={pao ? `${pao.meses} meses (${producto.pao ? 'del envase' : 'habitual'})` : 'Sin PAO'} />
            {producto.ean && <Detalle titulo="Código de barras" valor={producto.ean.valor} />}
          </div>
        </section>

        <button
          className="enlace-peligro"
          style={{ alignSelf: 'center', padding: 12 }}
          onClick={() =>
            confirmar.pedir({
              titulo: '¿Eliminar el producto?',
              mensaje: 'Se borrarán también todos sus botes.',
              accion: 'Eliminar',
              peligro: true,
              alAceptar: accion(async () => {
                await neceser.eliminarProducto(producto.id);
                navigate('/', { replace: true });
              }),
            })
          }
        >
          Eliminar producto
        </button>
      </main>
      {confirmar.hoja}
      <HojaApertura bote={abriendo} onCerrar={() => setAbriendo(undefined)} onAbrir={(f) => accion(() => neceser.abrirBote(abriendo!.unidad.id, f))()} />
    </>
  );
}

function HojaApertura(props: { bote?: BoteConEstado; onCerrar: () => void; onAbrir: (fecha: Date) => void }) {
  const [fecha, setFecha] = useState<Date>(new Date());
  return (
    <Hoja abierta={!!props.bote} onCerrar={props.onCerrar}>
      <h2 className="subtitulo">¿Cuándo lo abriste?</h2>
      <CampoFecha etiqueta="Abierto el" valor={fecha} onCambio={(f) => f && setFecha(f)} max={new Date()} obligatoria />
      <div className="fila-botones">
        <Boton variante="secundario" onClick={props.onCerrar}>
          Cancelar
        </Boton>
        <Boton
          onClick={() => {
            props.onAbrir(fecha);
            props.onCerrar();
            setFecha(new Date());
          }}
        >
          Abierto
        </Boton>
      </div>
    </Hoja>
  );
}

function Detalle({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="fila-detalle">
      <span className="secundario">{titulo}</span>
      <span style={{ textAlign: 'right' }}>{valor}</span>
    </div>
  );
}

/** Un bote en uso: su estado, las fechas que importan y la parte de su vida útil que ya ha pasado. */
function TarjetaBote(props: {
  bote: BoteConEstado;
  etiqueta?: string;
  onAbrir: () => void;
  onTerminar: () => void;
  onEditar: () => void;
  onEliminar: () => void;
}) {
  const { unidad, estado } = props.bote;
  const limite = estado.tipo === 'sinFecha' ? undefined : estado.fechaLimite;
  let progreso: number | undefined;
  if (unidad.fechaApertura && estado.tipo !== 'sinFecha') {
    const total = Math.max(1, diasEntre(unidad.fechaApertura, estado.fechaLimite));
    progreso = Math.min(1, Math.max(0, (total - estado.diasRestantes) / total));
  }
  return (
    <div className="tarjeta borde">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <EstadoCaducidad estado={estado} abierto={unidad.abierta} />
        {props.etiqueta && <span className="marca">{props.etiqueta}</span>}
      </div>
      {progreso !== undefined && (
        <div className="barra" aria-label={`Ha pasado el ${Math.round(progreso * 100)} % de su vida útil`}>
          <div style={{ width: `${progreso * 100}%`, background: `var(--${colorEstado(estado)})` }} />
        </div>
      )}
      <div className="datos">
        <Dato titulo="Abierto" valor={unidad.fechaApertura ? formatearFecha(unidad.fechaApertura) : 'Sin abrir'} />
        {limite && <Dato titulo="Tirar antes del" valor={formatearFecha(limite)} />}
        {unidad.caducidadFabricante && !limite && <Dato titulo="Caducidad impresa" valor={formatearFecha(unidad.caducidadFabricante)} />}
      </div>
      {unidad.caducidadFabricante && limite && (
        <span className="pequeno secundario">Caducidad impresa: {formatearFecha(unidad.caducidadFabricante)}</span>
      )}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {!unidad.abierta && <Boton onClick={props.onAbrir}>Lo he abierto</Boton>}
        <Boton variante="secundario" onClick={props.onTerminar}>
          Terminado
        </Boton>
        <BotonIcono icono="editar" etiqueta="Corregir las fechas de este bote" onClick={props.onEditar} />
        <BotonIcono icono="papelera" etiqueta="Eliminar este bote" gris onClick={props.onEliminar} />
      </div>
    </div>
  );
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="dato">
      <span className="marca">{titulo}</span>
      <span>{valor}</span>
    </div>
  );
}

const NIVEL: Record<NivelSeguridad, string> = {
  safe: 'Seguro',
  low_risk: 'Riesgo bajo',
  moderate: 'Riesgo moderado',
  high_risk: 'Riesgo alto',
  hazardous: 'Peligroso',
};
const VISIBLES = 12;

function SeccionIngredientes({ producto, evitar, tieneClave }: { producto: Producto; evitar: string[]; tieneClave: boolean }) {
  const { ingredientes: servicio } = useTocador();
  const navigate = useNavigate();
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; error?: boolean }>();
  const [verTodos, setVerTodos] = useState(false);
  const lista = producto.ingredientes ?? [];
  const evitados = ingredientesEvitados(lista, evitar);
  const alergenos = producto.analisis?.alergenos ?? [];
  const editar = () => navigate(`/producto/${producto.id}/ingredientes`);

  async function ejecutar(accion: 'buscar' | 'analizar') {
    setOcupado(true);
    setMensaje(undefined);
    try {
      if (accion === 'buscar') {
        if ((await servicio.buscarLista(producto.id)) === 'noEncontrados') {
          setMensaje({ texto: 'No hemos encontrado su lista. Puedes copiarla de la caja.' });
        }
      } else {
        await servicio.analizar(producto.id);
      }
    } catch (e) {
      setMensaje({ texto: mensajeDe(e), error: true });
    } finally {
      setOcupado(false);
    }
  }

  const a = producto.analisis;
  return (
    <section className="seccion">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h3 className="subtitulo">Ingredientes</h3>
        {lista.length > 0 && (
          <button className="enlace" onClick={editar}>
            Editar
          </button>
        )}
      </div>
      {evitados.length > 0 && (
        <div className="aviso alerta">
          <Icono nombre="alerta" tamano={20} />
          <span>
            Contiene {evitados.length === 1 ? 'un ingrediente' : `${evitados.length} ingredientes`} que evitas:{' '}
            <strong>{evitados.join(', ')}</strong>
          </span>
        </div>
      )}
      {a && (
        <div className="tarjeta borde">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {a.puntuacion !== undefined && (
              <span style={{ font: '600 32px var(--display)' }}>
                {String(Math.round(a.puntuacion * 10) / 10).replace('.', ',')}
                <span className="pequeno secundario"> / 10</span>
              </span>
            )}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {a.nivel && <span style={{ fontWeight: 500 }}>{NIVEL[a.nivel]}</span>}
              <span className="pequeno secundario">Analizado el {formatearFecha(a.fecha)} con INCI API</span>
            </div>
          </div>
          <div className="pequeno">
            <span className="secundario">Alérgenos (UE): </span>
            <span style={{ color: alergenos.length ? 'var(--caducaPronto)' : 'var(--vigente)' }}>{alergenos.length ? alergenos.join(', ') : 'Ninguno'}</span>
          </div>
          <div className="pequeno">
            <span className="secundario">Embarazo: </span>
            <span style={{ color: a.aptoEmbarazo === false ? 'var(--caducado)' : undefined }}>
              {a.aptoEmbarazo === undefined ? 'Sin datos' : a.aptoEmbarazo ? 'Apto' : 'No recomendado'}
            </span>
          </div>
        </div>
      )}
      {lista.length > 0 ? (
        <div className="ingredientes">
          {(verTodos ? lista : lista.slice(0, VISIBLES)).map((ing) => {
            const evitado = evitados.includes(ing);
            const alergeno = !evitado && esAlergeno(ing, alergenos);
            return (
              <span key={ing} className={`ingrediente ${evitado ? 'evitado' : alergeno ? 'alergeno' : ''}`}>
                {ing}
              </span>
            );
          })}
          {lista.length > VISIBLES && (
            <button className="enlace" onClick={() => setVerTodos(!verTodos)}>
              {verTodos ? 'Ver menos' : `Ver los ${lista.length}`}
            </button>
          )}
        </div>
      ) : (
        <span className="pequeno secundario">Todavía no tiene la lista de ingredientes.</span>
      )}
      {mensaje && <span className={`pequeno ${mensaje.error ? 'error' : 'secundario'}`}>{mensaje.texto}</span>}
      {ocupado ? (
        <div className="cargando" role="status" style={{ alignSelf: 'center' }}>
          <span className="spinner" aria-hidden="true" />
          Consultando…
        </div>
      ) : lista.length === 0 ? (
        <div className="fila-botones">
          {producto.ean && (
            <Boton variante="secundario" onClick={() => ejecutar('buscar')}>
              Buscarlos
            </Boton>
          )}
          <Boton variante="secundario" onClick={editar}>
            Escribirlos
          </Boton>
        </div>
      ) : tieneClave ? (
        <Boton variante="secundario" onClick={() => ejecutar('analizar')}>
          {a ? 'Volver a analizar' : 'Analizar con INCI API'}
        </Boton>
      ) : (
        <Link to="/ajustes/ingredientes" className="enlace pequeno">
          Activa el análisis de seguridad en Ajustes → Ingredientes
        </Link>
      )}
    </section>
  );
}
