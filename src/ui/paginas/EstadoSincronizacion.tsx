import { Icono } from '../componentes/Icono';
import { useTocador } from '../Tocador';

/** Indicador discreto en la cabecera; tocarlo sincroniza (o vuelve a entrar si la sesión caducó). */
export function EstadoSincronizacion() {
  const { estado, pendientes, sincronizarAhora } = useTocador();

  if (estado.tipo === 'sesionCaducada') {
    return (
      <button className="sync mal" onClick={() => window.location.reload()}>
        Volver a entrar
      </button>
    );
  }
  if (estado.tipo === 'sincronizando') {
    return (
      <span className="sync" aria-label="Sincronizando">
        <span className="girando" style={{ display: 'inline-flex' }}>
          <Icono nombre="sincronizar" tamano={16} />
        </span>
      </span>
    );
  }
  if (estado.tipo === 'sinConexion') {
    return (
      <button className="sync atencion" onClick={sincronizarAhora} title="Sin conexión: se guarda aquí y se sube al volver">
        <Icono nombre="nubeTachada" tamano={16} />
        {pendientes > 0 ? `${pendientes} sin subir` : 'Sin conexión'}
      </button>
    );
  }
  if (estado.tipo === 'error') {
    return (
      <button className="sync mal" onClick={sincronizarAhora} title={estado.mensaje}>
        <Icono nombre="alerta" tamano={16} />
        Reintentar
      </button>
    );
  }
  return (
    <button className="sync" onClick={sincronizarAhora} aria-label="Sincronizado. Tocar para sincronizar ahora" title="Sincronizado">
      <Icono nombre="nube" tamano={16} />
    </button>
  );
}
