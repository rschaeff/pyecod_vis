'use client';

/**
 * pLM F-candidates: one candidate group (spec4, Phase 8D). Members, the nearest existing F-group's closest reps,
 * ATLAS supporters, a structure viewer, the decision form (with per-member overrides) and the decision history.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import DomainStructureViewer from '@/components/DomainStructureViewer';
import ExtLinks from '@/components/ExtLinks';
import SequencePanel from '@/components/SequencePanel';
import { domainLinks, uniprotLinks } from '@/lib/plm-links';
import { DECISIONS, MEMBER_LABELS, MemberOverride, PlmDecisionRow, PlmMember } from '@/lib/plm-types';

interface Detail {
  group: Record<string, any>;
  members: PlmMember[];
  nearest_refs: { rank: number; uid: string; f_id: string; similarity: number; ecod_domain_id: string | null; f_name: string | null; sequence: string | null }[];
  atlas_examples: { rank: number; cluster_name: string; uniprot_acc: string | null; range: string | null; similarity: number; same_protein_in_production: boolean }[];
  decisions: PlmDecisionRow[];
  previous_run_decisions: { jaccard: number; prev_group_key: string; prev_run_id: string; decision: string; target_f: string | null; notes: string | null; created_at: string; curator: string }[];
}

const LABEL: Record<string, string> = {
  new_f: 'New F-group', existing_f: 'Belongs to an existing F-group', split: 'Should be split', problem: 'Problem (fragments, boundaries)', unsure: 'Unsure',
};
const MLABEL: Record<string, string> = { fragment: 'Fragment', wrong_t: 'Wrong T-group', belongs_elsewhere: 'Belongs to another F' };
const f3 = (x: number | null | undefined) => (x == null ? '–' : x.toFixed(3));
const memberView = (m: PlmMember) => ({
  uid: m.uid, label: `member ${m.ecod_domain_id ?? m.uid}`,
  header: `${m.ecod_domain_id ?? m.uid} uid=${m.uid} range=${m.range ?? ''}`, seq: m.domain_seq,
});

export default function PlmCandidateDetail() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [curator, setCurator] = useState<{ display_name: string } | null>(null);
  const [view, setView] = useState<{ uid: string; label: string; header: string; seq: string | null } | null>(null);
  // form
  const [decision, setDecision] = useState('');
  const [targetF, setTargetF] = useState('');
  const [overrides, setOverrides] = useState<Record<string, MemberOverride>>({});
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/curation/plm-candidates/${id}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      setD(j);
      setError(null);
      setView((v) => v ?? (j.members[0] ? memberView(j.members[0]) : null));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    fetch('/api/auth/me').then((r) => r.json()).then((j) => setCurator(j.authenticated ? j.curator : null)).catch(() => setCurator(null));
  }, []);

  const g = d?.group;
  const latestByCurator = useMemo(() => {
    const seen = new Set<number>();
    return (d?.decisions ?? []).filter((x) => (seen.has(x.curator_id) ? false : (seen.add(x.curator_id), true)));
  }, [d]);

  const setOverride = (uid: string, label: string) => {
    setOverrides((o) => {
      const n = { ...o };
      if (!label) delete n[uid];
      else n[uid] = { label: label as MemberOverride['label'], target_f: label === 'belongs_elsewhere' ? (o[uid]?.target_f ?? '') : undefined };
      return n;
    });
  };

  const submit = async () => {
    setSaving(true);
    setSaveMsg(null);
    const mo: Record<string, MemberOverride> = {};
    for (const [uid, o] of Object.entries(overrides)) mo[uid] = o.label === 'belongs_elsewhere' ? o : { label: o.label };
    try {
      const r = await fetch(`/api/curation/plm-candidates/${id}/decision`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, target_f: decision === 'existing_f' ? targetF : null, member_overrides: mo, notes }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      setSaveMsg({ ok: true, text: 'Decision recorded.' });
      setOverrides({}); setNotes('');
      await load();
    } catch (e) {
      setSaveMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setSaving(false);
    }
  };

  if (error) return <div className="container mx-auto px-4 py-6"><div className="bg-red-50 border border-red-200 text-red-700 rounded p-3">{error}</div></div>;
  if (!d || !g) return <div className="container mx-auto px-4 py-6 text-gray-400">Loading…</div>;

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div>
        <Link href="/plm-candidates" className="text-sm text-blue-600 hover:underline">← Candidate groups</Link>
        <Link href="/plm-candidates/methods" className="text-sm text-blue-600 hover:underline ml-4">Methods</Link>
        <h1 className="text-2xl font-bold mt-1 font-mono">{g.group_key}</h1>
        <p className="text-gray-600">T-group {g.t_group}{g.t_name ? ` · ${g.t_name}` : ''}</p>
        <div className="flex flex-wrap gap-2 mt-2 text-xs">
          {(g.flags as string[]).includes('novel_shortlist') && <span className="px-2 py-1 rounded bg-purple-100 text-purple-800">Novel shortlist: far from every known F-group, with independent ATLAS support</span>}
          {g.near_existing && <span className="px-2 py-1 rounded bg-amber-100 text-amber-800">Close to an existing F-group: possible missed assignment</span>}
          {(g.flags as string[]).filter((f) => f.startsWith('t_flagged')).map((f) => (
            <span key={f} className="px-2 py-1 rounded bg-red-100 text-red-800">Flagged T-group: v296 new families here were often matched to existing F-groups</span>))}
          {!g.run_active && <span className="px-2 py-1 rounded bg-gray-200">Inactive run {g.run_id}</span>}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[['Member reps', `${g.size} (${g.n_pdb} PDB, ${g.n_afdb} AFDB)`], ['.0 domains incl. F40 members', g.f40_domains],
          ['ATLAS support', `${g.atlas_support_distinct.toLocaleString()} distinct`],
          ['Nearest existing F', `${g.nearest_f ?? '–'}${g.nearest_f_name ? ` ${g.nearest_f_name}` : ''}`],
          ['Members pointing to it · median similarity', `${g.nearest_f_share != null ? Math.round(g.nearest_f_share * 100) + '%' : '–'} · ${f3(g.median_s1)}`]]
          .map(([k, v]) => (
            <div key={k as string} className="bg-white rounded-lg shadow border p-3">
              <div className="text-xs text-gray-500">{k}</div><div className="font-semibold">{v as any}</div>
            </div>))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white rounded-lg shadow border">
            <h2 className="px-4 py-2 border-b font-semibold">Members</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-gray-600"><tr>
                  <th className="px-3 py-2 text-left">Domain</th><th className="px-3 py-2 text-left">Source</th>
                  <th className="px-3 py-2 text-left">Range</th><th className="px-3 py-2 text-right">Length (× H median)</th>
                  <th className="px-3 py-2 text-right">Similarity</th><th className="px-3 py-2 text-left">Nearest F</th>
                  <th className="px-3 py-2 text-left">Flags</th><th className="px-3 py-2 text-left">Override</th>
                </tr></thead>
                <tbody>
                  {d.members.map((m) => (
                    <tr key={m.uid} className={`border-t ${view?.uid === m.uid ? 'bg-blue-50' : 'hover:bg-gray-50'}`}>
                      <td className="px-3 py-1.5 font-mono">
                        <button className="text-blue-700 hover:underline" onClick={() => setView(memberView(m))}>
                          {m.ecod_domain_id ?? m.uid}</button>
                        <div className="text-xs text-gray-400">uid {m.uid}{m.f40_members && m.f40_members > 1 ? ` · F40 cluster of ${m.f40_members}` : ''}</div>
                        <ExtLinks links={domainLinks(m.ecod_domain_id)} />
                      </td>
                      <td className="px-3 py-1.5">{m.source.toUpperCase()}</td>
                      <td className="px-3 py-1.5 font-mono text-xs">{m.range}</td>
                      <td className="px-3 py-1.5 text-right">{m.domain_len} <span className="text-gray-400">({m.len_ratio != null ? m.len_ratio.toFixed(2) : '–'})</span></td>
                      <td className="px-3 py-1.5 text-right">{f3(m.s1)}</td>
                      <td className="px-3 py-1.5 font-mono text-xs">{m.vote_f}</td>
                      <td className="px-3 py-1.5 text-xs">{m.review_flags.join(', ')}</td>
                      <td className="px-3 py-1.5">
                        <select className="border rounded px-1 py-0.5 text-xs" value={overrides[m.uid]?.label ?? ''}
                          onChange={(e) => setOverride(m.uid, e.target.value)} disabled={!curator}>
                          <option value="">–</option>
                          {MEMBER_LABELS.map((l) => <option key={l} value={l}>{MLABEL[l]}</option>)}
                        </select>
                        {overrides[m.uid]?.label === 'belongs_elsewhere' && (
                          <input className="border rounded px-1 py-0.5 text-xs w-28 ml-1 font-mono" placeholder={`${g.t_group}.N`}
                            value={overrides[m.uid]?.target_f ?? ''}
                            onChange={(e) => setOverrides((o) => ({ ...o, [m.uid]: { label: 'belongs_elsewhere', target_f: e.target.value } }))} />
                        )}
                      </td>
                    </tr>))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid md:grid-cols-2 gap-6">
            <section className="bg-white rounded-lg shadow border">
              <h2 className="px-4 py-2 border-b font-semibold">Closest reps of the nearest existing F-group</h2>
              <ul className="divide-y text-sm">
                {d.nearest_refs.map((r) => (
                  <li key={r.rank} className={`px-4 py-1.5 ${view?.uid === r.uid ? 'bg-blue-50' : ''}`}>
                    <div className="flex justify-between">
                      <button className="font-mono text-blue-700 hover:underline" onClick={() => setView({
                        uid: r.uid, label: `reference ${r.ecod_domain_id ?? r.uid} (${r.f_id})`,
                        header: `${r.ecod_domain_id ?? r.uid} uid=${r.uid} F=${r.f_id}`, seq: r.sequence })}>
                        {r.ecod_domain_id ?? r.uid}</button>
                      <span className="text-gray-500">{r.f_id} · {f3(r.similarity)}</span>
                    </div>
                    <ExtLinks links={domainLinks(r.ecod_domain_id)} />
                  </li>))}
                {d.nearest_refs.length === 0 && <li className="px-4 py-2 text-gray-400">None</li>}
              </ul>
            </section>
            <section className="bg-white rounded-lg shadow border">
              <h2 className="px-4 py-2 border-b font-semibold">Top ATLAS supporters</h2>
              <ul className="divide-y text-sm">
                {d.atlas_examples.map((a) => (
                  <li key={a.rank} className="px-4 py-1.5">
                    <div className="flex justify-between">
                      <span className="font-mono">{a.uniprot_acc}{a.same_protein_in_production && <span title="Same protein is already a production chain" className="text-amber-600">*</span>} <span className="text-gray-500">{a.range}</span></span>
                      <span className="text-gray-500">{f3(a.similarity)}</span>
                    </div>
                    <ExtLinks links={uniprotLinks(a.uniprot_acc)} />
                  </li>))}
                {d.atlas_examples.length === 0 && <li className="px-4 py-2 text-gray-400">No ATLAS support</li>}
              </ul>
              {d.atlas_examples.some((a) => a.same_protein_in_production) && <p className="px-4 py-2 text-xs text-gray-500">* protein already in production (not independent support)</p>}
            </section>
          </div>
        </div>

        <div className="space-y-6">
          {view && (
            <div className="space-y-3">
              <DomainStructureViewer url={`/api/curation/plm-candidates/structure/${view.uid}`} label={view.label} />
              <SequencePanel header={view.header} sequence={view.seq} />
            </div>
          )}

          <section className="bg-white rounded-lg shadow border p-4 space-y-3">
            <h2 className="font-semibold">Your decision</h2>
            {!curator ? <p className="text-sm text-gray-500">Log in (top right) to record a decision.</p> : (
              <>
                <p className="text-xs text-gray-500">Recording as {curator.display_name}. A new decision replaces your earlier one in the counts; all are kept.</p>
                {DECISIONS.map((x) => (
                  <label key={x} className="flex items-center gap-2 text-sm">
                    <input type="radio" name="decision" value={x} checked={decision === x} onChange={() => setDecision(x)} />{LABEL[x]}
                  </label>))}
                {decision === 'existing_f' && (
                  <input className="border rounded px-2 py-1 w-full font-mono text-sm" placeholder={`F-group id, e.g. ${g.nearest_f ?? g.t_group + '.1'}`}
                    value={targetF} onChange={(e) => setTargetF(e.target.value)} />)}
                <textarea className="border rounded px-2 py-1 w-full text-sm" rows={3} maxLength={4000} placeholder="Notes (optional)"
                  value={notes} onChange={(e) => setNotes(e.target.value)} />
                {Object.keys(overrides).length > 0 && <p className="text-xs text-gray-500">{Object.keys(overrides).length} member override(s) will be saved with this decision.</p>}
                <button className="px-4 py-2 rounded bg-blue-600 text-white disabled:opacity-40" disabled={!decision || saving || (decision === 'existing_f' && !targetF.trim())} onClick={submit}>
                  {saving ? 'Saving…' : 'Record decision'}</button>
                {saveMsg && <p className={`text-sm ${saveMsg.ok ? 'text-green-700' : 'text-red-700'}`}>{saveMsg.text}</p>}
              </>
            )}
          </section>

          <section className="bg-white rounded-lg shadow border">
            <h2 className="px-4 py-2 border-b font-semibold">Decisions</h2>
            <ul className="divide-y text-sm">
              {latestByCurator.map((x) => (
                <li key={x.id} className="px-4 py-2">
                  <div><b>{x.curator}</b>: {LABEL[x.decision] ?? x.decision}{x.target_f ? ` → ${x.target_f}` : ''}</div>
                  {Object.keys(x.member_overrides || {}).length > 0 && <div className="text-xs text-gray-500">{Object.keys(x.member_overrides).length} member override(s)</div>}
                  {x.notes && <div className="text-gray-600">{x.notes}</div>}
                  <div className="text-xs text-gray-400">{new Date(x.created_at).toLocaleString()}</div>
                </li>))}
              {latestByCurator.length === 0 && <li className="px-4 py-2 text-gray-400">No decisions yet</li>}
            </ul>
            {d.previous_run_decisions.length > 0 && (
              <div className="border-t px-4 py-2 text-sm">
                <div className="font-medium text-gray-600 mb-1">On overlapping groups of earlier runs</div>
                {d.previous_run_decisions.map((p, i) => (
                  <div key={i} className="text-gray-600">{p.curator}: {LABEL[p.decision] ?? p.decision}{p.target_f ? ` → ${p.target_f}` : ''}
                    <span className="text-xs text-gray-400"> ({p.prev_group_key}, run {p.prev_run_id}, overlap {Math.round(p.jaccard * 100)}%)</span></div>))}
              </div>)}
          </section>
        </div>
      </div>
    </div>
  );
}
