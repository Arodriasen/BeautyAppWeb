import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { ServicioCompra } from '@/application/ServicioCompra';
import { ServicioEscaneo } from '@/application/ServicioEscaneo';
import { ServicioNeceser } from '@/application/ServicioNeceser';
import { ServicioIngredientes } from '@/application/ingredientes/ServicioIngredientes';
import { apiSync, catalogoWeb, ingredientesWeb, SesionCaducada, SinConexion } from '@/infrastructure/api';
import { FotosWeb } from '@/infrastructure/fotos/FotosWeb';
import type { AlmacenLocal } from '@/infrastructure/local/AlmacenLocal';
import { AjustesLocales, CompraLocal, ProductosLocales, UnidadesLocales } from '@/infrastructure/local/repositorios';
import { MotorSync } from '@/infrastructure/sync/MotorSync';

export type EstadoSync =
  | { tipo: 'sincronizando' }
  | { tipo: 'alDia' }
  | { tipo: 'sinConexion' }
  | { tipo: 'sesionCaducada' }
  | { tipo: 'error'; mensaje: string };

interface Servicios {
  neceser: ServicioNeceser;
  compra: ServicioCompra;
  escaneo: ServicioEscaneo;
  ingredientes: ServicioIngredientes;
  fotos: FotosWeb;
  motor: MotorSync;
}

interface Contexto extends Servicios {
  /** Cambia cada vez que cambian los datos (aquí o al llegar de otro dispositivo). */
  version: number;
  estado: EstadoSync;
  pendientes: number;
  sincronizarAhora: () => void;
}

const Ctx = createContext<Contexto | null>(null);

/** Tras un cambio, se espera un poco por si vienen más (marcar varios botes seguidos...). */
const ESPERA_TRAS_CAMBIO_MS = 1500;
const CADA_MS = 5 * 60 * 1000;

/** `avisar`: cambio hecho aquí (refresca y programa la subida). `refrescar`: llegan datos de fuera. */
function crearServicios(almacen: AlmacenLocal, avisar: () => void, refrescar: () => void): Servicios {
  const productos = new ProductosLocales(almacen, avisar);
  const unidades = new UnidadesLocales(almacen, avisar);
  const ajustes = new AjustesLocales(almacen, avisar);
  const fotos = new FotosWeb(almacen, avisar);
  const id = () => crypto.randomUUID();
  const neceser = new ServicioNeceser(productos, unidades, fotos, id);
  return {
    neceser,
    compra: new ServicioCompra(new CompraLocal(almacen, avisar), neceser, id),
    escaneo: new ServicioEscaneo(productos, catalogoWeb, catalogoWeb, catalogoWeb),
    ingredientes: new ServicioIngredientes(productos, ajustes, ingredientesWeb, ingredientesWeb),
    fotos,
    motor: new MotorSync(almacen, apiSync, refrescar),
  };
}


export function ProveedorTocador({ almacen, children }: { almacen: AlmacenLocal; children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const [estado, setEstado] = useState<EstadoSync>({ tipo: 'sincronizando' });
  const [pendientes, setPendientes] = useState(0);
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sincronizarRef = useRef<() => void>(() => {});

  const servicios = useMemo(
    () =>
      crearServicios(almacen, () => {
        setVersion((v) => v + 1);
        clearTimeout(temporizador.current);
          temporizador.current = setTimeout(() => sincronizarRef.current(), ESPERA_TRAS_CAMBIO_MS);
        },
        () => setVersion((v) => v + 1),
      ),
    [almacen],
  );

  const sincronizar = useCallback(async () => {
    setEstado({ tipo: 'sincronizando' });
    try {
      await servicios.motor.sincronizar();
      setEstado({ tipo: 'alDia' });
    } catch (e) {
      if (e instanceof SinConexion || !navigator.onLine) setEstado({ tipo: 'sinConexion' });
      else if (e instanceof SesionCaducada) setEstado({ tipo: 'sesionCaducada' });
      else setEstado({ tipo: 'error', mensaje: e instanceof Error ? e.message : String(e) });
    }
    setPendientes(await servicios.motor.pendientes());
  }, [servicios]);

  useEffect(() => {
    sincronizarRef.current = () => void sincronizar();
    void sincronizar();

    const alVolver = () => document.visibilityState === 'visible' && void sincronizar();
    const alConectar = () => void sincronizar();
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('online', alConectar);
    const intervalo = setInterval(() => document.visibilityState === 'visible' && void sincronizar(), CADA_MS);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('online', alConectar);
      clearInterval(intervalo);
    };
  }, [sincronizar]);

  useEffect(() => {
    servicios.motor.pendientes().then(setPendientes);
  }, [servicios, version]);

  const valor = useMemo(
    () => ({ ...servicios, version, estado, pendientes, sincronizarAhora: () => void sincronizar() }),
    [servicios, version, estado, pendientes, sincronizar],
  );
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useTocador(): Contexto {
  const c = useContext(Ctx);
  if (!c) throw new Error('Falta ProveedorTocador');
  return c;
}

/**
 * Ejecuta una consulta y la repite cuando cambian los datos. `undefined` mientras carga la
 * primera vez; después mantiene el último resultado mientras recarga (sin parpadeos).
 */
export function useConsulta<T>(consulta: (s: Servicios) => Promise<T>, deps: unknown[]): T | undefined {
  const tocador = useTocador();
  const [datos, setDatos] = useState<{ deps: unknown[]; valor: T }>();
  useEffect(() => {
    let vigente = true;
    consulta(tocador).then((valor) => vigente && setDatos({ deps, valor }));
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tocador.version, ...deps]);
  // Con otros parámetros (otro producto), no enseñar los datos del anterior.
  if (!datos || datos.deps.some((d, i) => d !== deps[i])) return undefined;
  return datos.valor;
}
