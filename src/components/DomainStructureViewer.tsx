'use client';

/**
 * Minimal 3Dmol viewer for one ECOD domain structure file (PDB text served by a URL).
 * Cartoon coloured N->C (spectrum). Used by the pLM F-candidates tab; the full StructureViewer is tied to the
 * protein curation pipeline (/api/structure, residue mappings).
 */

import { useEffect, useRef, useState } from 'react';

interface Props {
  url: string;          // e.g. /api/curation/plm-candidates/structure/<uid>
  label?: string;
  height?: string;
}

export default function DomainStructureViewer({ url, label, height = '420px' }: Props) {
  const el = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let alive = true;
    let viewer: any = null;
    (async () => {
      setState('loading');
      try {
        // @ts-ignore - 3dmol types not available
        const mod = await import('3dmol/build/3Dmol.js');
        const $3Dmol = (mod as any).default || mod;
        const res = await fetch(url);
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error || `HTTP ${res.status}`);
        }
        const pdb = await res.text();
        if (!alive || !el.current) return;
        el.current.innerHTML = '';
        viewer = $3Dmol.createViewer(el.current, { backgroundColor: 'white' });
        viewer.addModel(pdb, 'pdb');
        viewer.setStyle({}, { cartoon: { color: 'spectrum' } });
        viewer.zoomTo();
        viewer.render();
        setState('ok');
      } catch (e) {
        if (!alive) return;
        setMessage(e instanceof Error ? e.message : String(e));
        setState('error');
      }
    })();
    return () => {
      alive = false;
      try { viewer?.clear(); } catch { /* ignore */ }
    };
  }, [url]);

  return (
    <div className="border rounded bg-white">
      {label && <div className="px-3 py-2 text-sm text-gray-600 border-b">{label} · N→C blue to red</div>}
      <div className="relative" style={{ height }}>
        <div ref={el} className="absolute inset-0" />
        {state === 'loading' && <div className="absolute inset-0 flex items-center justify-center text-gray-400">Loading structure…</div>}
        {state === 'error' && <div className="absolute inset-0 flex items-center justify-center text-gray-500 text-sm px-4 text-center">{message}</div>}
      </div>
    </div>
  );
}
