'use client';

/** Domain sequence in FASTA layout (60 residues per line, start positions in the margin), with a copy button. */

import { useState } from 'react';

type CopyState = 'idle' | 'copied' | 'failed';

/**
 * navigator.clipboard exists only in secure contexts (https or localhost); over plain http (e.g. an internal
 * dev host) it is undefined. Fall back to a hidden textarea + execCommand('copy'), which still works there.
 */
async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch { /* fall through to the legacy path */ }
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.top = '0';
  ta.style.left = '0';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}

export default function SequencePanel({ header, sequence }: { header: string; sequence: string | null | undefined }) {
  const [state, setState] = useState<CopyState>('idle');
  if (!sequence) {
    return <div className="border rounded bg-white px-3 py-2 text-sm text-gray-400">No sequence available for this domain.</div>;
  }
  const lines: string[] = [];
  for (let i = 0; i < sequence.length; i += 60) lines.push(sequence.slice(i, i + 60));
  const fasta = `>${header}\n${lines.join('\n')}\n`;
  const copy = async () => {
    const ok = await copyText(fasta);
    setState(ok ? 'copied' : 'failed');
    setTimeout(() => setState('idle'), ok ? 1500 : 3000);
  };
  const label = state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy blocked: select the text' : 'Copy FASTA';
  return (
    <div className="border rounded bg-white">
      <div className="px-3 py-2 text-sm text-gray-600 border-b flex justify-between items-center gap-2">
        <span className="truncate" title={header}>Sequence · {sequence.length} residues</span>
        <button type="button" className="text-xs text-blue-600 hover:underline shrink-0" onClick={copy}>{label}</button>
      </div>
      <pre className="px-3 py-2 text-xs font-mono leading-5 overflow-x-auto whitespace-pre">
        <span className="text-gray-400">&gt;{header}</span>{'\n'}
        {lines.map((l, i) => (
          <span key={i}><span className="text-gray-400 select-none inline-block w-10 text-right mr-2">{i * 60 + 1}</span>{l}{'\n'}</span>
        ))}
      </pre>
    </div>
  );
}
