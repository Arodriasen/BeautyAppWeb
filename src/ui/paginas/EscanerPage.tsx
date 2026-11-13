import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import type { BarcodeResult } from '@/infrastructure/lectorCodigos';
import { readBarcodeFromPhoto } from '@/infrastructure/lectorCodigos';

import { Boton } from '../componentes/comunes';
import { Icono } from '../componentes/Icono';
import { useLectorCodigos } from '../hooks/useLectorCodigos';
import { useTocador } from '../Tocador';
import type { DatosAlta } from './FormulariosPage';

export function EscanerPage() {
  const navigate = useNavigate();
  const { escaneo } = useTocador();
  const video = useRef<HTMLVideoElement>(null);
  const foto = useRef<HTMLInputElement>(null);
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState<string>();
  // El lector puede dar el mismo código varias veces: solo atendemos el primero.
  const ocupado = useRef(false);

  const atender = useCallback(
    async (codigo: string) => {
      if (ocupado.current) return;
      ocupado.current = true;
      setBuscando(true);
      const r = await escaneo.identificar(codigo);
      if (r.tipo === 'invalido') {
        ocupado.current = false;
        setBuscando(false);
        setAviso('Ese código no parece de un producto. Prueba otra vez.');
        return;
      }
      if (r.tipo === 'existente') return navigate(`/producto/${r.productoId}?yaLoTienes`, { replace: true });
      const alta: DatosAlta = { ean: r.ean.valor, ficha: r.ficha, sinConexion: r.sinConexion };
      navigate('/producto/nuevo', { replace: true, state: alta });
    },
    [escaneo, navigate],
  );

  const alDetectar = useCallback((r: BarcodeResult) => void atender(r.code), [atender]);
  const lector = useLectorCodigos(video, alDetectar);

  async function desdeFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    const r = await readBarcodeFromPhoto(archivo).catch(() => null);
    if (r) void atender(r.code);
    else setAviso('No se ve ningún código en la foto. Acércate más y que salga enfocado.');
  }

  const aMano = () => navigate('/producto/nuevo', { replace: true });
  const cerrar = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/', { replace: true }));
  const sinCamara = lector.status === 'denied' || lector.status === 'unavailable';

  return (
    <div className="escaner">
      <video ref={video} playsInline muted />
      <div className="visor">
        {!sinCamara && <div className="marco" />}
        {buscando && <span className="spinner" style={{ width: 32, height: 32, borderWidth: 3 }} aria-hidden="true" />}
        <span className="ayuda">
          {buscando
            ? 'Buscando…'
            : lector.status === 'denied'
              ? 'Para leer el código hace falta permiso para usar la cámara (en los ajustes del navegador). También puedes hacerle una foto.'
              : lector.status === 'unavailable'
                ? 'No hay cámara disponible. Puedes hacerle una foto al código o escribirlo a mano.'
                : (aviso ?? 'Apunta al código de barras del envase')}
        </span>
      </div>
      <div className="arriba">
        <button onClick={cerrar} aria-label="Cerrar">
          <Icono nombre="cerrar" />
        </button>
        <div style={{ display: 'flex', gap: 8 }}>
          {lector.zoomAvailable && (
            <button className={lector.zoomOn ? 'activo' : ''} onClick={lector.toggleZoom} aria-label="Acercar">
              <Icono nombre="zoom" />
            </button>
          )}
          {lector.torchAvailable && (
            <button className={lector.torchOn ? 'activo' : ''} onClick={lector.toggleTorch} aria-label="Linterna">
              <Icono nombre="linterna" />
            </button>
          )}
        </div>
      </div>
      <div className="abajo">
        <input ref={foto} type="file" accept="image/*" capture="environment" hidden onChange={desdeFoto} />
        <Boton variante="secundario" onClick={() => foto.current?.click()} disabled={buscando}>
          <Icono nombre="camara" tamano={20} /> Hacerle una foto al código
        </Boton>
        <Boton variante="secundario" onClick={aMano} disabled={buscando}>
          Escribir a mano
        </Boton>
      </div>
    </div>
  );
}
