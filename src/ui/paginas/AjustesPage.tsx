import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { Boton, Cabecera } from '../componentes/comunes';
import { Icono } from '../componentes/Icono';
import { useTocador } from '../Tocador';

export function AjustesPage() {
  const { estado, pendientes, sincronizarAhora } = useTocador();
  const textoSync =
    estado.tipo === 'sincronizando'
      ? 'Sincronizando…'
      : estado.tipo === 'alDia'
        ? 'Todo al día con el móvil'
        : estado.tipo === 'sinConexion'
          ? `Sin conexión${pendientes ? ` · ${pendientes} cambios esperando` : ''}`
          : estado.tipo === 'sesionCaducada'
            ? 'La sesión ha caducado'
            : `Error: ${estado.mensaje}`;

  return (
    <>
      <Cabecera titulo="Ajustes" atras />
      <main className="contenido">
        <div className="lista">
          <Link to="/ajustes/ingredientes" className="fila-lista">
            <span className="circulo" style={{ width: 40, height: 40 }}>
              <Icono nombre="matraz" tamano={20} />
            </span>
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontWeight: 500 }}>Ingredientes</span>
              <span className="pequeno secundario">Los que evitas y el análisis de INCI API</span>
            </span>
            <Icono nombre="chevron" />
          </Link>
        </div>

        <section className="seccion">
          <h3 className="subtitulo">Sincronización</h3>
          <div className="tarjeta borde">
            <span>{textoSync}</span>
            <span className="pequeno secundario">
              Los datos se guardan también en este dispositivo, así que puedes usarla sin conexión: los cambios se suben solos al
              volver.
            </span>
            {estado.tipo === 'sesionCaducada' ? (
              <Boton onClick={() => window.location.reload()}>Volver a entrar</Boton>
            ) : (
              <Boton variante="secundario" onClick={sincronizarAhora} disabled={estado.tipo === 'sincronizando'}>
                Sincronizar ahora
              </Boton>
            )}
          </div>
        </section>

        <section className="seccion">
          <h3 className="subtitulo">Avisos de caducidad</h3>
          <span className="pequeno secundario">
            En la web, lo que caduca pronto aparece arriba del neceser al abrirla. Las notificaciones las sigue mandando la app del
            móvil.
          </span>
        </section>
      </main>
    </>
  );
}

/** Términos habituales; se buscan por fragmento ("paraben" encuentra "Methylparaben"). */
const SUGERENCIAS = [
  { termino: 'Parfum', explicacion: 'perfume' },
  { termino: 'Alcohol Denat', explicacion: 'alcohol secante' },
  { termino: 'paraben', explicacion: 'parabenos' },
  { termino: 'sulfate', explicacion: 'sulfatos' },
  { termino: 'cone', explicacion: 'siliconas (-cone)' },
  { termino: 'Linalool', explicacion: 'alérgeno de fragancia' },
  { termino: 'Limonene', explicacion: 'alérgeno de fragancia' },
  { termino: 'Retinol', explicacion: 'evitar en el embarazo' },
];

export function AjustesIngredientesPage() {
  const { ingredientes, version } = useTocador();
  const [evitar, setEvitar] = useState<string[]>();
  const [nuevo, setNuevo] = useState('');
  const [clave, setClave] = useState<string>();
  const [claveGuardada, setClaveGuardada] = useState(false);

  useEffect(() => {
    ingredientes.obtenerAjustes().then((a) => {
      setEvitar(a.evitar);
      setClave((c) => c ?? a.claveInci ?? '');
    });
  }, [ingredientes, version]);

  if (!evitar || clave === undefined) return <Cabecera titulo="Ingredientes" atras />;

  async function guardar(lista: string[], claveInci = clave) {
    setEvitar(lista);
    await ingredientes.guardarAjustes({ evitar: lista, claveInci });
  }
  const anadir = (termino: string) => {
    const t = termino.trim();
    if (!t || evitar.some((e) => e.toLowerCase() === t.toLowerCase())) return;
    void guardar([...evitar, t]);
    setNuevo('');
  };
  const pendientes = SUGERENCIAS.filter((s) => !evitar.some((e) => e.toLowerCase() === s.termino.toLowerCase()));

  return (
    <>
      <Cabecera titulo="Ingredientes" atras />
      <main className="contenido">
        <h3 className="subtitulo">Ingredientes que evitas</h3>
        <span className="pequeno secundario">
          Te avisaremos en la ficha y en la lista si un producto los contiene. Se buscan por fragmento y sin tildes: «paraben»
          encuentra «Methylparaben».
        </span>
        <div className="chips">
          {evitar.length === 0 && <span className="pequeno secundario">Todavía no has añadido ninguno.</span>}
          {evitar.map((t) => (
            <span key={t} className="ingrediente evitado" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              {t}
              <button aria-label={`Quitar ${t}`} onClick={() => guardar(evitar.filter((e) => e !== t))} style={{ display: 'inline-flex' }}>
                <Icono nombre="cerrar" tamano={14} />
              </button>
            </span>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            anadir(nuevo);
          }}
          style={{ display: 'flex', gap: 8 }}
        >
          <input className="entrada" value={nuevo} onChange={(e) => setNuevo(e.target.value)} placeholder="Añadir (p. ej. Parfum)" autoCapitalize="none" style={{ borderRadius: 999 }} />
          <button type="submit" className="boton-redondo" style={{ background: 'var(--primary)', color: 'var(--on-primary)', width: 46, height: 46 }} aria-label="Añadir">
            <Icono nombre="mas" />
          </button>
        </form>
        {pendientes.length > 0 && (
          <>
            <span className="pequeno negrita">Sugerencias</span>
            <div className="chips">
              {pendientes.map((s) => (
                <button key={s.termino} className="chip pequeno" onClick={() => anadir(s.termino)}>
                  + {s.termino} <span className="secundario">· {s.explicacion}</span>
                </button>
              ))}
            </div>
          </>
        )}

        <h3 className="subtitulo" style={{ marginTop: 16 }}>
          Análisis con INCI API
        </h3>
        <span className="pequeno secundario">
          Opcional. Da una puntuación de seguridad, los alérgenos obligatorios en la UE y si es apto en el embarazo. Crea una clave
          gratis en inciapi.com (2.000 análisis al mes) y pégala aquí. Se comparte con la app del móvil.
        </span>
        <input
          className="entrada"
          type="password"
          value={clave}
          onChange={(e) => {
            setClave(e.target.value);
            setClaveGuardada(false);
          }}
          placeholder="sk_live_…"
          autoCapitalize="none"
          autoComplete="off"
        />
        <Boton
          variante="secundario"
          disabled={claveGuardada}
          onClick={async () => {
            await guardar(evitar, clave);
            setClaveGuardada(true);
          }}
        >
          {claveGuardada ? 'Clave guardada ✓' : 'Guardar clave'}
        </Boton>
      </main>
    </>
  );
}
