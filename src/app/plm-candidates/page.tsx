'use client';

/**
 * pLM F-candidates: queue of candidate new F-groups from the fgroup_plm_2027 pipeline (spec4, Phase 8D).
 * Groups of .0 domains that the embedding model could not assign to an existing F-group, grouped within their
 * T-group. Default order: groups that sit close to an existing F-group (possible missed assignments) first,
 * then by size x ATLAS support. Pre-curation tier (A/B/C) and evidence flags from spec5 Phase 9F.
 */

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { EvidenceBadges, TIER_TITLE, TierBadge } from '@/components/PlmEvidence';
import { DECISIONS, PlmGroupRow, PlmRun, TIERS } from '@/lib/plm-types';

interface Summary { t_group: string; batch: string | null; groups: number; decided: number; near_existing: number; shortlist: number; shortlist_decided: number; flagged: number }
const BATCH_LABEL: Record<string, string> = { pilot: 'Pilot (7 T-groups)', b2: 'Batch 2 (25 T-groups)' };
interface ApiResponse { run: PlmRun; groups: PlmGroupRow[]; total: number; summary: Summary[]; tiers: { tier: string; groups: number; decided: number }[] }

const PAGE = 50;

const LABEL: Record<string, string> = {
  new_f: 'New F-group', existing_f: 'Existing F-group', split: 'Split', problem: 'Problem', unsure: 'Unsure',
};

export default function PlmCandidatesPage() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [tGroup, setTGroup] = useState('');
  const [batch, setBatch] = useState('');
  const [status, setStatus] = useState('all');
  const [nearExisting, setNearExisting] = useState('');
  const [flagged, setFlagged] = useState(false);
  const [shortlist, setShortlist] = useState(true);
  const [minSize, setMinSize] = useState(3);
  const [search, setSearch] = useState('');
  const [tier, setTier] = useState('');
  const [sortBy, setSortBy] = useState('priority');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const load = useCallback(async () => {
    setLoading(true);
    const q = new URLSearchParams({
      limit: String(PAGE), offset: String((page - 1) * PAGE), status, sort_by: sortBy, sort_order: sortOrder,
    });
    if (batch) q.set('batch', batch);
    if (tGroup) q.set('t_group', tGroup);
    if (nearExisting) q.set('near_existing', nearExisting);
    if (flagged) q.set('flagged', 'true');
    if (shortlist) q.set('shortlist', 'true');
    if (minSize > 3) q.set('min_size', String(minSize));
    if (search.trim()) q.set('search', search.trim());
    if (tier) q.set('tier', tier);
    try {
      const r = await fetch(`/api/curation/plm-candidates?${q}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      setData(j);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [page, batch, tGroup, status, nearExisting, flagged, shortlist, minSize, search, tier, sortBy, sortOrder]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [batch, tGroup, status, nearExisting, flagged, shortlist, minSize, search, tier, sortBy, sortOrder]);

  const sortOn = (col: string) => {
    if (sortBy === col) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    else { setSortBy(col); setSortOrder('desc'); }
  };
  const arrow = (col: string) => (sortBy !== col ? <span className="text-gray-300 ml-1">↕</span>
    : <span className="ml-1">{sortOrder === 'asc' ? '↑' : '↓'}</span>);

  const inBatch = (s: Summary) => !batch || s.batch === batch;
  const sm = data?.summary.filter(inBatch);
  const batches = Array.from(new Set((data?.summary ?? []).map((s) => s.batch).filter((x): x is string => !!x))).sort().reverse();
  const flaggedT = (sm ?? []).filter((s) => s.flagged > 0);
  const totalGroups = sm?.reduce((a, s) => a + s.groups, 0) ?? 0;
  const decided = sm?.reduce((a, s) => a + s.decided, 0) ?? 0;
  const nearTotal = sm?.reduce((a, s) => a + s.near_existing, 0) ?? 0;
  const slTotal = sm?.reduce((a, s) => a + s.shortlist, 0) ?? 0;
  const slDecided = sm?.reduce((a, s) => a + s.shortlist_decided, 0) ?? 0;
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE)) : 1;

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">pLM F-group candidates</h1>
        <p className="text-gray-600 mt-1 max-w-4xl">
          Groups of unclassified (.0) domains that protein-language-model embeddings could not assign to an existing
          F-group with 95% precision, clustered within their T-group. Decide for each group whether it is a new F-group,
          belongs to an existing one, should be split, or is a problem. The view opens on the novel shortlist: groups more
          likely to be new families than missed assignments. Decisions are recorded only; nothing is applied to ECOD.
        </p>
        <p className="mt-1"><Link href="/plm-candidates/methods" className="text-sm text-blue-600 hover:underline">How these candidates were made, and how to judge them →</Link></p>
        {data && <p className="text-xs text-gray-400 mt-1">Run {data.run.run_id} · loaded {new Date(data.run.loaded_at).toLocaleDateString()}</p>}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <button className={`text-left rounded-lg shadow border p-4 ${shortlist ? 'ring-2 ring-purple-500 bg-purple-50' : 'bg-purple-50 hover:ring-2 ring-purple-300'}`}
          onClick={() => setShortlist(!shortlist)}>
          <div className="text-2xl font-bold text-purple-800">{slTotal.toLocaleString()} <span className="text-sm font-normal">({slDecided} decided)</span></div>
          <div className="text-sm text-purple-800">Novel shortlist: far from every known F-group, ≥ 5 reps, ≥ 10 ATLAS supporters</div>
        </button>
        <button className={`text-left rounded-lg shadow border p-4 ${!shortlist ? 'ring-2 ring-gray-400 bg-white' : 'bg-white hover:ring-2 ring-gray-300'}`}
          onClick={() => setShortlist(false)}>
          <div className="text-2xl font-bold">{totalGroups.toLocaleString()} <span className="text-sm font-normal">({decided} decided)</span></div>
          <div className="text-sm text-gray-500">All candidate groups</div>
        </button>
        <button className={`text-left rounded-lg shadow border p-4 ${nearExisting === 'true' ? 'ring-2 ring-amber-400 bg-amber-50' : 'bg-amber-50 hover:ring-2 ring-amber-300'}`}
          onClick={() => { setShortlist(false); setNearExisting(nearExisting === 'true' ? '' : 'true'); }}>
          <div className="text-2xl font-bold text-amber-700">{nearTotal.toLocaleString()}</div>
          <div className="text-sm text-amber-700">Close to an existing F-group (possible missed assignment)</div>
        </button>
        <button className={`text-left rounded-lg shadow border p-4 ${flagged ? 'ring-2 ring-red-400 bg-red-50' : 'bg-red-50 hover:ring-2 ring-red-300'}`}
          onClick={() => { setShortlist(false); setFlagged(!flagged); }}>
          <div className="text-2xl font-bold text-red-700">{flaggedT.reduce((a, s) => a + s.flagged, 0).toLocaleString()}</div>
          <div className="text-sm text-red-700" title={flaggedT.map((s) => s.t_group).join(', ')}>
            In a flagged T-group ({flaggedT.length <= 2 ? flaggedT.map((s) => s.t_group).join(', ') : `${flaggedT.length} T-groups`})
          </div>
        </button>
      </div>

      <div className="bg-white rounded-lg shadow border p-4 mb-4 flex flex-wrap gap-4 items-end">
        {batches.length > 0 && (
          <label className="text-sm" title="Batch of T-groups (spec6): the 7 pilot T-groups or the 25 batch-2 T-groups">Batch<br />
            <select className="border rounded px-2 py-1" value={batch} onChange={(e) => { setBatch(e.target.value); setTGroup(''); }}>
              <option value="">All</option>
              {batches.map((b) => <option key={b} value={b}>{BATCH_LABEL[b] ?? b}</option>)}
            </select>
          </label>
        )}
        <label className="text-sm">T-group<br />
          <select className="border rounded px-2 py-1" value={tGroup} onChange={(e) => setTGroup(e.target.value)}>
            <option value="">All</option>
            {sm?.map((s) => <option key={s.t_group} value={s.t_group}>{s.t_group} ({s.groups})</option>)}
          </select>
        </label>
        <label className="text-sm">Status<br />
          <select className="border rounded px-2 py-1" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All</option>
            <option value="undecided">Undecided</option>
            <option value="decided">Decided</option>
            <option value="disagreement">Curators disagree</option>
            {DECISIONS.map((d) => <option key={d} value={d}>{LABEL[d]}</option>)}
          </select>
        </label>
        <label className="text-sm" title="Pre-curation tier from TED, Pfam, HHsearch and Foldseek evidence (shortlist only so far)">Tier<br />
          <select className="border rounded px-2 py-1" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="">All</option>
            {TIERS.map((t) => {
              const n = data?.tiers?.find((x) => x.tier === t);
              return <option key={t} value={t}>{TIER_TITLE[t].split(':')[0]}{n ? ` (${n.groups})` : ''}</option>;
            })}
            <option value="none">No evidence yet</option>
          </select>
        </label>
        <label className="text-sm">Close to existing F<br />
          <select className="border rounded px-2 py-1" value={nearExisting} onChange={(e) => setNearExisting(e.target.value)}>
            <option value="">Any</option><option value="true">Yes</option><option value="false">No</option>
          </select>
        </label>
        <label className="text-sm">Min size<br />
          <input type="number" min={3} className="border rounded px-2 py-1 w-20" value={minSize}
            onChange={(e) => setMinSize(Math.max(3, parseInt(e.target.value) || 3))} />
        </label>
        <label className="text-sm flex-1 min-w-48">Search (group or nearest F)<br />
          <input className="border rounded px-2 py-1 w-full" value={search} placeholder="e.g. 11.1.1.103"
            onChange={(e) => setSearch(e.target.value)} />
        </label>
        <button className="text-sm text-blue-600 hover:underline" onClick={() => { setSortBy('priority'); setSortOrder('desc'); }}>
          Default order
        </button>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded p-3 mb-4">{error}</div>}

      <div className="bg-white rounded-lg shadow border overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="px-3 py-2 text-left cursor-pointer" onClick={() => sortOn('group_key')}>Group{arrow('group_key')}</th>
              <th className="px-3 py-2 text-left cursor-pointer" title="Pre-curation tier" onClick={() => sortOn('tier')}>Tier{arrow('tier')}</th>
              <th className="px-3 py-2 text-left cursor-pointer" onClick={() => sortOn('t_group')}>T-group{arrow('t_group')}</th>
              <th className="px-3 py-2 text-right cursor-pointer" onClick={() => sortOn('size')}>Reps{arrow('size')}</th>
              <th className="px-3 py-2 text-right cursor-pointer" onClick={() => sortOn('atlas_support')}>ATLAS{arrow('atlas_support')}</th>
              <th className="px-3 py-2 text-left">Nearest existing F-group</th>
              <th className="px-3 py-2 text-right cursor-pointer" onClick={() => sortOn('nearest_f_share')}>Consistency{arrow('nearest_f_share')}</th>
              <th className="px-3 py-2 text-right cursor-pointer" onClick={() => sortOn('median_s1')}>Similarity{arrow('median_s1')}</th>
              <th className="px-3 py-2 text-left">Flags</th>
              <th className="px-3 py-2 text-left cursor-pointer" onClick={() => sortOn('n_curators')}>Decisions{arrow('n_curators')}</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data && <tr><td colSpan={10} className="px-3 py-6 text-center text-gray-400">Loading…</td></tr>}
            {data?.groups.map((g) => (
              <tr key={g.id} className="border-t hover:bg-blue-50">
                <td className="px-3 py-2 font-mono"><Link className="text-blue-700 hover:underline" href={`/plm-candidates/${g.id}`}>{g.group_key}</Link></td>
                <td className="px-3 py-2">{g.tier
                  ? <TierBadge tier={g.tier} />
                  : <span className="text-gray-300">–</span>}</td>
                <td className="px-3 py-2" title={g.t_name ?? ''}>{g.t_group}</td>
                <td className="px-3 py-2 text-right">{g.size}<span className="text-gray-400 text-xs"> ({g.n_pdb} PDB)</span></td>
                <td className="px-3 py-2 text-right">{g.atlas_support_distinct.toLocaleString()}</td>
                <td className="px-3 py-2"><span className="font-mono">{g.nearest_f ?? '–'}</span>
                  {g.nearest_f_name && <span className="text-gray-500"> {g.nearest_f_name}</span>}</td>
                <td className="px-3 py-2 text-right">{g.nearest_f_share != null ? `${Math.round(g.nearest_f_share * 100)}%` : '–'}</td>
                <td className="px-3 py-2 text-right">{g.median_s1 != null ? g.median_s1.toFixed(3) : '–'}</td>
                <td className="px-3 py-2"><div className="flex flex-wrap gap-1">
                  {g.flags.includes('novel_shortlist') && <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-xs">shortlist</span>}
                  {g.near_existing && <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-xs">close to existing</span>}
                  {g.flags.filter((f) => f.startsWith('t_flagged')).map((f) => <span key={f} className="px-2 py-0.5 rounded bg-red-100 text-red-800 text-xs">flagged T</span>)}
                  {g.flags.filter((f) => f.startsWith('low_separation')).map((f) => <span key={f} title="Embeddings barely separate the F-groups of this T-group: treat 'far from every known F-group' with caution" className="px-2 py-0.5 rounded bg-orange-100 text-orange-800 text-xs">low separation</span>)}
                  <EvidenceBadges c={g.flags_c} b={g.flags_b} info={g.flags_info} />
                </div></td>
                <td className="px-3 py-2">
                  {g.n_curators === 0 ? <span className="text-gray-400">–</span> : (
                    <span className={g.agreement ? '' : 'text-red-700'}>
                      {Array.from(new Set(g.decisions)).map((d) => LABEL[d] ?? d).join(' / ')}
                      <span className="text-gray-400 text-xs"> ({g.n_curators})</span>
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {data && data.groups.length === 0 && <tr><td colSpan={10} className="px-3 py-6 text-center text-gray-400">No groups match these filters</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between mt-4 text-sm">
        <span className="text-gray-500">{data ? `${data.total.toLocaleString()} groups` : ''}</span>
        <div className="space-x-2">
          <button className="px-3 py-1 border rounded disabled:opacity-40" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button className="px-3 py-1 border rounded disabled:opacity-40" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
          <a className="ml-4 text-blue-600 hover:underline" href="/api/curation/plm-candidates/export">Export decisions (TSV)</a>
        </div>
      </div>
    </div>
  );
}
