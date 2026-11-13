import { useRef, useState } from 'react';

import type { TonoSugerido } from '@/application/CatalogoExterno';
import type { ResultadoConNeceser } from '@/application/ServicioEscaneo';
import { GRUPOS_TONOS, nombreDeColor } from '@/constants/tonos';
import { CATEGORIAS, type Categoria, type Familia } from '@/domain/productos/Categoria';

import { useTocador } from '../Tocador';
import { Campo, CampoFecha, Miniatura } from './comunes';
import { Icono } from './Icono';

const FAMILIAS: { familia: Familia; titulo: string }[] = [
  { familia: 'maquillaje', titulo: 'Maquillaje' },
  { familia: 'cuidado', titulo: 'Cuidado' },
  { familia: 'otros', titulo: 'Otros' },
];
const ENTRADAS = Object.entries(CATEGORIAS) as [Categoria, (typeof CATEGORIAS)[Categoria]][];

export const esCategoria = (c: string | undefined | null): c is Categoria => !!c && c in CATEGORIAS;

export function SelectorCategoria({ valor, onCambio }: { valor?: Categoria; onCambio: (c: Categoria) => void }) {
  return (
    <div className="paleta">
      {FAMILIAS.map(({ familia, titulo }) => (
        <div key={familia} className="paleta" style={{ gap: 6 }}>
          <span className="pequeno secundario">{titulo}</span>
          <div className="chips">
            {ENTRADAS.filter(([, c]) => c.familia === familia).map(([clave, c]) => (
              <button
                key={clave}
                type="button"
                className={`chip suave ${clave === valor ? 'activo' : ''}`}
                aria-pressed={clave === valor}
                onClick={() => onCambio(clave)}
              >
                {c.nombre}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Los claros llevan la marca de elegido en oscuro para que se vea. */
function esClaro(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}

/** Tocar el color elegido lo quita. */
export function SelectorColorTono({ valor, onCambio }: { valor?: string; onCambio: (c: string | undefined) => void }) {
  const elegido = valor?.toUpperCase();
  return (
    <div className="paleta">
      {GRUPOS_TONOS.map(({ grupo, tonos }) => (
        <div key={grupo} className="paleta" style={{ gap: 6 }}>
          <span className="pequeno secundario">{grupo}</span>
          <div className="colores">
            {tonos.map(({ nombre, color }) => {
              const activo = color === elegido;
              return (
                <button
                  key={color}
                  type="button"
                  className={`color ${activo ? 'activo' : ''}`}
                  style={{ background: color, color: esClaro(color) ? 'var(--text)' : '#fff' }}
                  aria-label={nombre}
                  title={nombre}
                  aria-pressed={activo}
                  onClick={() => onCambio(activo ? undefined : color)}
                >
                  {activo && <Icono nombre="check" tamano={18} />}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {elegido && (
        <span className="pequeno secundario">Elegido: {nombreDeColor(elegido) ?? elegido} · tócalo otra vez para quitarlo</span>
      )}
    </div>
  );
}

/** Los tonos que tiene ese producto (de la base de datos), para elegir el suyo de un toque. */
export function TonosSugeridos(props: { tonos: TonoSugerido[]; elegido?: string; onElegir: (t: TonoSugerido) => void }) {
  return (
    <div className="tarjeta">
      <span className="pequeno negrita">¿Qué tono es el tuyo?</span>
      <span className="pequeno secundario">
        {props.tonos.length} tonos de este producto. Al elegir uno se rellenan el tono y su color.
      </span>
      <div className="tonos">
        {props.tonos.map((t, i) => {
          const activo = props.elegido?.toUpperCase() === t.color;
          return (
            <button key={`${t.color}-${i}`} type="button" className="tono" onClick={() => props.onElegir(t)}>
              <span className={`color ${activo ? 'activo' : ''}`} style={{ background: t.color, color: '#fff', width: 44, height: 44 }}>
                {activo && <Icono nombre="check" tamano={18} />}
              </span>
              <span>{t.nombre ?? ''}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Botones para hacer una foto o elegirla de la galería. Devuelve el `origen` que entiende el
 * servicio (el archivo queda registrado en FotosWeb hasta que se guarda).
 */
export function BotonesFoto({ onElegida }: { onElegida: (origen: string) => void }) {
  const { fotos } = useTocador();
  const camara = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const alElegir = (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (archivo) onElegida(fotos.elegir(archivo));
  };
  return (
    <>
      <input ref={camara} type="file" accept="image/*" capture="environment" hidden onChange={alElegir} />
      <input ref={galeria} type="file" accept="image/*" hidden onChange={alElegir} />
      <button type="button" className="boton-redondo" aria-label="Hacer una foto" title="Hacer una foto" onClick={() => camara.current?.click()}>
        <Icono nombre="camara" tamano={20} />
      </button>
      <button type="button" className="boton-redondo" aria-label="Elegir de la galería" title="Elegir de la galería" onClick={() => galeria.current?.click()}>
        <Icono nombre="galeria" tamano={20} />
      </button>
    </>
  );
}

/** Foto del alta: la del catálogo viene preseleccionada y se puede cambiar o quitar. */
export function SelectorFoto({ valor, onCambio }: { valor?: string; onCambio: (origen: string | undefined) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      {valor ? (
        <img src={valor} alt="" style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover' }} />
      ) : (
        <div className="circulo" style={{ width: 72, height: 72 }}>
          <Icono nombre="camara" />
        </div>
      )}
      <BotonesFoto onElegida={onCambio} />
      {valor && (
        <button type="button" className="boton-redondo gris" aria-label="Quitar la foto" onClick={() => onCambio(undefined)}>
          <Icono nombre="papelera" tamano={20} />
        </button>
      )}
    </div>
  );
}

export interface ValoresProducto {
  marca: string;
  nombre: string;
  tono: string;
  colorTono?: string;
  categoria?: Categoria;
  /** Texto tal cual lo escribe (se valida al guardar). */
  pao: string;
}

/** Estado de los campos del producto, compartido por el alta y la edición. */
export function useCamposProducto(inicial: Partial<ValoresProducto> = {}) {
  const [valores, setValores] = useState<ValoresProducto>({ marca: '', nombre: '', tono: '', pao: '', ...inicial });
  const cambiar = (cambios: Partial<ValoresProducto>) => setValores((v) => ({ ...v, ...cambios }));

  function validar() {
    if (!valores.categoria) return { error: 'Elige una categoría' } as const;
    const pao = valores.pao.trim();
    if (pao && !/^\d+$/.test(pao)) return { error: 'El PAO debe ser un número de meses' } as const;
    return {
      datos: {
        marca: valores.marca,
        nombre: valores.nombre,
        tono: valores.tono,
        colorTono: valores.colorTono,
        categoria: valores.categoria,
        paoMeses: pao ? Number(pao) : undefined,
      },
    } as const;
  }
  return { valores, cambiar, validar };
}

export function CamposProducto({ valores, cambiar }: ReturnType<typeof useCamposProducto>) {
  const paoHabitual = valores.categoria ? CATEGORIAS[valores.categoria].paoHabitual : null;
  return (
    <>
      <Campo etiqueta="Marca" value={valores.marca} onChange={(e) => cambiar({ marca: e.target.value })} placeholder="Ej.: Maybelline" />
      <Campo etiqueta="Nombre" value={valores.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} placeholder="Ej.: Lash Sensational" />
      <Campo etiqueta="Tono (opcional)" value={valores.tono} onChange={(e) => cambiar({ tono: e.target.value })} placeholder="Ej.: 120 Ivory" />
      <div className="campo">
        <span>Color del tono (opcional)</span>
        <SelectorColorTono valor={valores.colorTono} onCambio={(colorTono) => cambiar({ colorTono })} />
      </div>
      <div className="campo">
        <span>Categoría</span>
        <SelectorCategoria valor={valores.categoria} onCambio={(categoria) => cambiar({ categoria })} />
      </div>
      <Campo
        etiqueta="Meses tras abrir (PAO)"
        value={valores.pao}
        onChange={(e) => cambiar({ pao: e.target.value })}
        inputMode="numeric"
        maxLength={2}
        placeholder={paoHabitual ? `Si lo dejas vacío: ${paoHabitual} meses` : 'El número del icono del bote abierto'}
      />
    </>
  );
}

/** Caducidad impresa y si ya está abierto (y desde cuándo). */
export function useCamposBote() {
  const [caducidad, setCaducidad] = useState<Date>();
  const [abierto, setAbierto] = useState(false);
  const [fechaApertura, setFechaApertura] = useState<Date>(new Date());
  return {
    valor: { caducidadFabricante: caducidad, fechaApertura: abierto ? fechaApertura : undefined },
    props: { caducidad, setCaducidad, abierto, setAbierto, fechaApertura, setFechaApertura },
  };
}

export function CamposBote(p: ReturnType<typeof useCamposBote>['props']) {
  return (
    <>
      <CampoFecha etiqueta="Caducidad impresa (opcional)" valor={p.caducidad} onCambio={p.setCaducidad} min={new Date(2000, 0, 1)} />
      <label className="interruptor">
        <span>Ya está abierto</span>
        <input type="checkbox" role="switch" checked={p.abierto} onChange={(e) => p.setAbierto(e.target.checked)} />
      </label>
      {p.abierto && (
        <CampoFecha
          etiqueta="Abierto el"
          valor={p.fechaApertura}
          onCambio={(f) => f && p.setFechaApertura(f)}
          max={new Date()}
          obligatoria
        />
      )}
    </>
  );
}

/**
 * Busca el producto por nombre en internet. Se busca al pulsar, no al escribir: las bases
 * abiertas permiten pocas búsquedas por minuto.
 */
export function BuscadorProducto({ onElegir }: { onElegir: (r: ResultadoConNeceser) => void }) {
  const { escaneo } = useTocador();
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<ResultadoConNeceser[]>();
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string>();

  async function buscar(e?: React.FormEvent) {
    e?.preventDefault();
    if (texto.trim().length < 2) return;
    setBuscando(true);
    setError(undefined);
    setResultados(undefined);
    try {
      setResultados(await escaneo.buscarPorNombre(texto));
    } catch {
      setError('No se ha podido buscar. Comprueba la conexión e inténtalo otra vez.');
    } finally {
      setBuscando(false);
    }
  }

  return (
    <div className="tarjeta">
      <span className="pequeno negrita">Buscar el producto</span>
      <form onSubmit={buscar} style={{ display: 'flex', gap: 8 }}>
        <div className="buscador" style={{ flex: 1 }}>
          <Icono nombre="buscar" tamano={20} />
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Marca y nombre (p. ej. lash sensational)"
            enterKeyHint="search"
          />
        </div>
        <button type="submit" className="boton-redondo" style={{ background: 'var(--primary)', color: 'var(--on-primary)', width: 46, height: 46 }} disabled={buscando} aria-label="Buscar">
          {buscando ? <span className="spinner" aria-hidden="true" /> : <Icono nombre="flecha" tamano={22} />}
        </button>
      </form>
      {buscando ? (
        <div className="cargando" role="status">
          <span className="spinner" aria-hidden="true" />
          Buscando en las bases de datos de productos…
        </div>
      ) : (
        <span className="pequeno secundario">Rellena marca, nombre, categoría, foto y código. Si no aparece, escríbelo abajo.</span>
      )}
      {error && <span className="pequeno error">{error}</span>}
      {resultados?.length === 0 && (
        <span className="pequeno secundario">No hemos encontrado nada. Prueba con menos palabras o solo la marca y el nombre.</span>
      )}
      {resultados?.map((r, i) => (
        <button
          key={`${r.ean ?? r.nombre}-${i}`}
          type="button"
          className="fila-lista"
          style={{ borderTop: '1px solid var(--border)', padding: '10px 0' }}
          onClick={() => {
            setResultados(undefined);
            onElegir(r);
          }}
        >
          <Miniatura uri={r.imagenUrl} marca={r.marca ?? r.nombre ?? '?'} tamano={44} />
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            {r.marca && <span className="marca">{r.marca}</span>}
            <span>{r.nombre}</span>
            <span className="pequeno secundario recorte">
              {[r.categoria && CATEGORIAS[r.categoria].nombre, r.fuente].filter(Boolean).join(' · ')}
            </span>
          </span>
          {r.productoId ? <span className="contador">Ya lo tienes</span> : <Icono nombre="chevron" />}
        </button>
      ))}
    </div>
  );
}
