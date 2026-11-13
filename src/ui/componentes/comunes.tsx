import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

import type { EstadoProducto } from '@/application/ServicioNeceser';
import { aTexto, deTexto } from '@/infrastructure/local/repositorios';
import { colorEstado, describirEstado } from '@/utils/formato';

import { useTocador } from '../Tocador';
import { Icono, type NombreIcono } from './Icono';

export function Boton({
  variante = 'principal',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: 'principal' | 'secundario' }) {
  return <button type="button" className={`boton ${variante === 'secundario' ? 'secundario' : ''} ${className}`} {...props} />;
}

export function Campo({ etiqueta, ...props }: InputHTMLAttributes<HTMLInputElement> & { etiqueta: string }) {
  return (
    <label className="campo">
      <span>{etiqueta}</span>
      <input className="entrada" {...props} />
    </label>
  );
}

/** Fecha de calendario con el selector del sistema. Vacía = sin fecha. */
export function CampoFecha(props: {
  etiqueta: string;
  valor: Date | undefined;
  onCambio: (fecha: Date | undefined) => void;
  min?: Date;
  max?: Date;
  obligatoria?: boolean;
}) {
  return (
    <label className="campo">
      <span>{props.etiqueta}</span>
      <input
        type="date"
        className="entrada"
        value={aTexto(props.valor) ?? ''}
        min={aTexto(props.min) ?? undefined}
        max={aTexto(props.max) ?? undefined}
        required={props.obligatoria}
        onChange={(e) => {
          const f = deTexto(e.target.value);
          if (f || !props.obligatoria) props.onCambio(f);
        }}
      />
    </label>
  );
}

/** El símbolo del bote abierto del PAO, el que viene impreso en los envases. */
export function BotePao({ meses, tamano = 20 }: { meses?: string; tamano?: number }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M7 13h18v12a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V13Z" stroke="currentColor" strokeWidth={2} />
      <path d="M8 9.5 22.5 5.2l1 3.4L9 12.9Z" stroke="currentColor" strokeWidth={2} />
      {meses && (
        <text x={16} y={24.5} textAnchor="middle" fontSize={8.5} fontFamily="Jost" fontWeight={600} fill="currentColor">
          {meses}
        </text>
      )}
    </svg>
  );
}

export function EstadoCaducidad({ estado, abierto }: { estado: EstadoProducto; abierto: boolean }) {
  return (
    <span className="estado" style={{ color: `var(--${colorEstado(estado)})` }}>
      {describirEstado(estado, abierto)}
    </span>
  );
}

/** URL de una foto guardada (local o descargada del servidor). */
export function useUrlFoto(nombre: string | undefined): string | undefined {
  const { fotos } = useTocador();
  const [url, setUrl] = useState<{ nombre: string; url?: string }>();
  useEffect(() => {
    if (!nombre) return;
    let vigente = true;
    fotos.url(nombre).then((u) => vigente && setUrl({ nombre, url: u }));
    return () => {
      vigente = false;
    };
  }, [fotos, nombre]);
  return nombre && url?.nombre === nombre ? url.url : undefined;
}

/** Foto redonda o la inicial de la marca, con el punto del color del tono. `uri` = imagen externa. */
export function Miniatura(props: { foto?: string; uri?: string; marca: string; colorTono?: string; tamano?: number }) {
  const { tamano = 52 } = props;
  const local = useUrlFoto(props.foto);
  const src = local ?? props.uri;
  const punto = Math.round(tamano * 0.32);
  return (
    <div className="miniatura" style={{ width: tamano, height: tamano }}>
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : (
        <div className="inicial" style={{ fontSize: tamano / 2.3 }}>
          {props.marca.charAt(0).toUpperCase()}
        </div>
      )}
      {props.colorTono && <span className="punto" style={{ width: punto, height: punto, background: props.colorTono }} />}
    </div>
  );
}

export function Cabecera({ titulo, atras, children }: { titulo?: string; atras?: boolean; children?: ReactNode }) {
  const navigate = useNavigate();
  return (
    <header className="cabecera">
      {atras && (
        <button
          className="accion"
          aria-label="Atrás"
          onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/', { replace: true }))}
        >
          <Icono nombre="atras" />
        </button>
      )}
      <h1>{titulo}</h1>
      {children}
    </header>
  );
}

export function BotonIcono(props: { icono: NombreIcono; etiqueta: string; onClick: () => void; gris?: boolean }) {
  return (
    <button className={`boton-redondo ${props.gris ? 'gris' : ''}`} aria-label={props.etiqueta} title={props.etiqueta} onClick={props.onClick}>
      <Icono nombre={props.icono} tamano={20} />
    </button>
  );
}

/** Hoja que sube desde abajo, para confirmar o pedir un dato. Tocar fuera la cierra. */
export function Hoja({ abierta, onCerrar, children }: { abierta: boolean; onCerrar: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!abierta) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [abierta, onCerrar]);
  if (!abierta) return null;
  return (
    <div className="fondo-hoja" onClick={onCerrar}>
      <div className="hoja" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

export interface Confirmacion {
  titulo: string;
  mensaje?: string;
  accion: string;
  peligro?: boolean;
  alAceptar: () => unknown;
}

/** `pedir(...)` abre la confirmación; `hoja` hay que pintarla en la página. */
export function useConfirmar() {
  const [actual, setActual] = useState<Confirmacion>();
  const cerrar = () => setActual(undefined);
  const hoja = (
    <Hoja abierta={!!actual} onCerrar={cerrar}>
      {actual && (
        <>
          <h2 className="subtitulo">{actual.titulo}</h2>
          {actual.mensaje && <p className="secundario" style={{ margin: 0 }}>{actual.mensaje}</p>}
          <div className="fila-botones">
            <Boton variante="secundario" onClick={cerrar}>
              Cancelar
            </Boton>
            <Boton
              style={actual.peligro ? { background: 'var(--danger)', borderColor: 'var(--danger)' } : undefined}
              onClick={async () => {
                cerrar();
                await actual.alAceptar();
              }}
            >
              {actual.accion}
            </Boton>
          </div>
        </>
      )}
    </Hoja>
  );
  return { pedir: setActual, hoja };
}

export const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : String(e));
