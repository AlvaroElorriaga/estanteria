import { useEffect, useRef, useState } from 'react';
import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { BackHeader } from '../components/ui';
import { AddFlow } from '../components/AddFlow';
import { bookByIsbn, type Hit } from '../lib/catalog';

// el lector de códigos va dentro de la app (funciona también sin internet)
prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } });

const isIsbn = (c: string) => /^97[89]\d{10}$/.test(c) || /^\d{9}[\dX]$/.test(c);

export function Scan() {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'starting' | 'scanning' | 'looking' | 'denied' | 'error'>('starting');
  const [msg, setMsg] = useState('');
  const [hit, setHit] = useState<Hit | null>(null);
  const [manual, setManual] = useState('');
  const paused = useRef(false);
  const lastCode = useRef('');

  const lookup = async (code: string) => {
    paused.current = true;
    setState('looking'); setMsg('');
    const h = await bookByIsbn(code).catch(() => null);
    if (h) setHit(h);
    else { setMsg(`No encuentro el ISBN ${code}. Prueba a buscarlo por título.`); paused.current = false; }
    setState('scanning');
  };

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let stop = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
        if (stop) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        setState('scanning');
        const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] });
        const tick = async () => {
          if (stop) return;
          if (!paused.current && v.readyState >= 2) {
            try {
              const r = await det.detect(v);
              const code = r.map((x) => x.rawValue).find(isIsbn);
              if (code && code !== lastCode.current) { lastCode.current = code; navigator.vibrate?.(60); await lookup(code); }
              else if (r.length && !code) setMsg('Ese código no es un ISBN. Busca el que empieza por 978 o 979.');
            } catch { /* fotograma sin código */ }
          }
          timer = window.setTimeout(tick, 250);
        };
        tick();
      } catch (e) {
        const name = (e as Error).name;
        setState(name === 'NotAllowedError' ? 'denied' : 'error');
        setMsg((e as Error).message);
      }
    })();
    return () => { stop = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  return (
    <div className="page">
      <BackHeader title="Escanear libro" />
      <div className="scanner">
        <video ref={video} playsInline muted />
        <div className="frame" />
      </div>
      {state === 'starting' && <span className="small muted">Abriendo la cámara…</span>}
      {state === 'scanning' && !msg && <span className="small muted">Apunta al código de barras de la contraportada.</span>}
      {state === 'looking' && <span className="small muted">Buscando el libro…</span>}
      {state === 'denied' && <span className="small" style={{ color: 'var(--danger)' }}>No hay permiso para la cámara. En el iPhone: Ajustes › Safari › Cámara › Permitir, y vuelve a abrir esta pantalla.</span>}
      {state === 'error' && <span className="small" style={{ color: 'var(--danger)' }}>No se pudo abrir la cámara ({msg}).</span>}
      {msg && state === 'scanning' && <span className="small" style={{ color: 'var(--accent)' }}>{msg}</span>}
      <div className="row">
        <input className="input" inputMode="numeric" placeholder="O escribe el ISBN" value={manual} onChange={(e) => setManual(e.target.value.replace(/[^\dX]/gi, ''))} aria-label="ISBN" />
        <button className="btn ghost" disabled={!isIsbn(manual)} onClick={() => lookup(manual)}>Buscar</button>
      </div>
      <AddFlow hit={hit} source="scan" onClose={() => { setHit(null); paused.current = false; lastCode.current = ''; }} />
    </div>
  );
}
