/**
 * Pre-curation evidence badges for the pLM F-candidates pages (fgroup_plm_2027 spec5, Phase 9F).
 */

import { EVIDENCE_FLAGS } from '@/lib/plm-types';

export const TIER_STYLE: Record<string, string> = {
  A: 'bg-green-100 text-green-800', B: 'bg-yellow-100 text-yellow-800', C: 'bg-red-100 text-red-800',
};
export const TIER_TITLE: Record<string, string> = {
  A: 'Tier A: no pre-curation concern',
  B: 'Tier B: a boundary, Pfam, structure or length concern to check',
  C: 'Tier C: probably an existing F-group or the wrong T-group',
};

export function TierBadge({ tier, long = false }: { tier: string; long?: boolean }) {
  return (
    <span title={TIER_TITLE[tier]} className={`px-2 py-0.5 rounded font-semibold text-xs whitespace-nowrap ${TIER_STYLE[tier] ?? ''}`}>
      {long ? TIER_TITLE[tier] : tier}
    </span>
  );
}

const FLAG_STYLE = {
  c: 'bg-red-50 text-red-700 border-red-200',
  b: 'bg-yellow-50 text-yellow-800 border-yellow-200',
  info: 'bg-gray-50 text-gray-600 border-gray-200',
};
type Kind = keyof typeof FLAG_STYLE;

/** Flag badges: tier-C flags red, tier-B yellow, information-only grey. Hover for the meaning. */
export function EvidenceBadges({ c, b, info }: { c?: string[] | null; b?: string[] | null; info?: string[] | null }) {
  const all: [string, Kind][] = [
    ...(c ?? []).map((f): [string, Kind] => [f, 'c']),
    ...(b ?? []).map((f): [string, Kind] => [f, 'b']),
    ...(info ?? []).map((f): [string, Kind] => [f, 'info']),
  ];
  return (
    <>
      {all.map(([f, k]) => (
        <span key={f} title={EVIDENCE_FLAGS[f]?.title ?? f}
          className={`px-1.5 py-0.5 rounded border text-xs whitespace-nowrap ${FLAG_STYLE[k]}`}>
          {EVIDENCE_FLAGS[f]?.label ?? f}
        </span>
      ))}
    </>
  );
}
