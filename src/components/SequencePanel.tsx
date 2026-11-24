'use client';

/** Domain sequence in FASTA layout (60 residues per line, start positions in the margin), with a copy button. */

import { useState } from 'react';

export default function SequencePanel({ header, sequence }: { header: string; sequence: string | null | undefined }) {
  const [copied, setCopied] = useState(false);
  if (!sequence) {
    return <div className="border rounded bg-white px-3 py-2 text-sm text-gray-400">No sequence available for this domain.</div>;
  }
  const lines: string[] = [];
  for (let i = 0; i < sequence.length; i += 60) lines.push(sequence.slice(i, i + 60));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`>${header}\n${lines.join('\n')}\n`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard unavailable (e.g. plain http): the text can still be selected */ }
  };
  return (
    <div className="border rounded bg-white">
      <div className="px-3 py-2 text-sm text-gray-600 border-b flex justify-between items-center gap-2">
        <span className="truncate" title={header}>Sequence · {sequence.length} residues</span>
        <button className="text-xs text-blue-600 hover:underline shrink-0" onClick={copy}>{copied ? 'Copied' : 'Copy FASTA'}</button>
      </div>
      <pre className="px-3 py-2 text-xs font-mono leading-5 overflow-x-auto whitespace-pre select-all">
        <span className="text-gray-400">&gt;{header}</span>{'\n'}
        {lines.map((l, i) => (
          <span key={i}><span className="text-gray-400 select-none inline-block w-10 text-right mr-2">{i * 60 + 1}</span>{l}{'\n'}</span>
        ))}
      </pre>
    </div>
  );
}
