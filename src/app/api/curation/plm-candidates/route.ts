/**
 * GET /api/curation/plm-candidates
 *
 * Candidate new F-groups of the active pLM run (fgroup_plm_2027 spec4), with filters, sort, paging and
 * summary counts. Read-only. T- and F-group names joined from ecod_rep.cluster.
 *
 * Query params: shortlist (true|false: the novel shortlist, flag novel_shortlist), batch (pilot|b2), t_group, status (all | undecided | decided | disagreement | <decision>), near_existing (true|false),
 * flagged (true), min_size, min_atlas, search (group_key / nearest_f), tier (A|B|C|none), sort_by, sort_order, limit, offset
 *
 * Pre-curation evidence (spec5, Phase 9F): tier and flags from the latest evidence pass per group
 * (ecod_curation.plm_fcand_evidence_v_latest_group). Before that view exists the columns are null and tier filters
 * match nothing.
 *
 * Batches (spec6, Phase 10E): plm_fcand_group.batch (pilot / b2) on combined runs. Before that column exists, or for
 * runs loaded before 10E (batch NULL), batch is null and the batch filter matches nothing.
 */

import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { DECISIONS, PlmGroupRow, PlmRun } from '@/lib/plm-types';

const SORTS: Record<string, string> = {
  priority: 'g.near_existing DESC, g.size * (1 + g.atlas_support_distinct) DESC, g.group_key',
  size: 'g.size',
  atlas_support: 'g.atlas_support_distinct',
  median_s1: 'g.median_s1',
  nearest_f_share: 'g.nearest_f_share',
  group_key: 'g.group_key',
  t_group: 'g.t_group',
  n_curators: 'n_curators',
  tier: 'e.tier',
};

const EVIDENCE_VIEW = 'ecod_curation.plm_fcand_evidence_v_latest_group';

async function hasEvidence(): Promise<boolean> {
  const r = await query<{ ok: boolean }>(`SELECT to_regclass($1) IS NOT NULL AS ok`, [EVIDENCE_VIEW]);
  return r.rows[0]?.ok ?? false;
}

async function hasBatch(): Promise<boolean> {
  const r = await query<{ ok: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'ecod_curation' AND table_name = 'plm_fcand_group' AND column_name = 'batch') AS ok`
  );
  return r.rows[0]?.ok ?? false;
}

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const runRes = await query<PlmRun>(
      `SELECT id, run_id, stage, git_commit, loaded_at FROM ecod_curation.plm_fcand_run WHERE is_active`
    );
    if (runRes.rows.length === 0) {
      return NextResponse.json({ error: 'No active pLM candidate run loaded' }, { status: 404 });
    }
    const run = runRes.rows[0];
    const evidence = await hasEvidence();
    const batched = await hasBatch();

    const cond: string[] = ['g.run_fk = $1'];
    const params: (string | number | boolean)[] = [run.id];
    const add = (sql: string, v: string | number | boolean) => {
      params.push(v);
      cond.push(sql.replace('?', `$${params.length}`));
    };

    const b = sp.get('batch');
    if (b === 'pilot' || b === 'b2') {
      if (batched) add('g.batch = ?', b); else cond.push('false');
    }
    const t = sp.get('t_group');
    if (t) add('g.t_group = ?', t);
    const ne = sp.get('near_existing');
    if (ne === 'true' || ne === 'false') add('g.near_existing = ?', ne === 'true');
    if (sp.get('flagged') === 'true') cond.push(`EXISTS (SELECT 1 FROM unnest(g.flags) f WHERE f LIKE 't_flagged:%')`);
    const sl = sp.get('shortlist');
    if (sl === 'true') cond.push(`'novel_shortlist' = ANY(g.flags)`);
    else if (sl === 'false') cond.push(`NOT ('novel_shortlist' = ANY(g.flags))`);
    const minSize = parseInt(sp.get('min_size') || '0');
    if (minSize > 0) add('g.size >= ?', minSize);
    const minAtlas = parseInt(sp.get('min_atlas') || '0');
    if (minAtlas > 0) add('g.atlas_support_distinct >= ?', minAtlas);
    const search = (sp.get('search') || '').trim();
    if (search) {
      params.push(`%${search}%`);
      cond.push(`(g.group_key ILIKE $${params.length} OR g.nearest_f ILIKE $${params.length})`);
    }
    const tier = sp.get('tier');
    if (tier && ['A', 'B', 'C'].includes(tier)) {
      if (evidence) add('e.tier = ?', tier); else cond.push('false');
    } else if (tier === 'none') {
      if (evidence) cond.push('e.tier IS NULL');
    }
    const status = sp.get('status') || 'all';
    if (status === 'undecided') cond.push('d.n_curators IS NULL');
    else if (status === 'decided') cond.push('d.n_curators > 0');
    else if (status === 'disagreement') cond.push('d.n_distinct > 1');
    else if ((DECISIONS as readonly string[]).includes(status)) add('? = ANY(d.decisions)', status);

    const sortKey = SORTS[sp.get('sort_by') || 'priority'] ? sp.get('sort_by') || 'priority' : 'priority';
    const dir = sp.get('sort_order') === 'asc' ? 'ASC' : 'DESC';
    // tier sorts C first on "desc" (most to check first), A first on "asc"
    const sortCol = sortKey === 'tier' ? (evidence ? `e.tier` : 'NULL') : SORTS[sortKey];
    const order = sortKey === 'priority' ? SORTS.priority : `${sortCol} ${dir} NULLS LAST, g.group_key`;
    const limit = Math.min(Math.max(parseInt(sp.get('limit') || '50'), 1), 200);
    const offset = Math.max(parseInt(sp.get('offset') || '0'), 0);

    const from = `
      FROM ecod_curation.plm_fcand_group g
      LEFT JOIN (
        SELECT group_fk, count(*)::int AS n_curators, array_agg(decision ORDER BY curator_id) AS decisions,
               count(DISTINCT decision || coalesce(':' || target_f, ''))::int AS n_distinct
        FROM ecod_curation.plm_fcand_v_latest_decision GROUP BY group_fk
      ) d ON d.group_fk = g.id
      LEFT JOIN ecod_rep.cluster tc ON tc.id = g.t_group AND tc.type = 'T'
      LEFT JOIN ecod_rep.cluster fc ON fc.id = g.nearest_f AND fc.type = 'F'
      ${evidence ? `LEFT JOIN ${EVIDENCE_VIEW} e ON e.group_fk = g.id` : ''}
      WHERE ${cond.join(' AND ')}`;
    const evCols = evidence
      ? 'e.tier, e.flags_c, e.flags_b, e.flags_info, e.evidence_version'
      : 'NULL::text AS tier, NULL::text[] AS flags_c, NULL::text[] AS flags_b, NULL::text[] AS flags_info, NULL::text AS evidence_version';

    const rows = await query<PlmGroupRow>(
      `SELECT g.id, g.group_key, g.t_group, tc.name AS t_name, g.size, g.n_pdb, g.n_afdb, g.f40_domains,
              g.atlas_support, g.atlas_support_distinct, g.nearest_f, fc.name AS nearest_f_name, g.nearest_f_share,
              g.median_s1, g.near_existing, g.flags, ${batched ? 'g.batch' : 'NULL::text AS batch'},
              coalesce(d.n_curators, 0) AS n_curators, coalesce(d.decisions, '{}') AS decisions,
              CASE WHEN d.n_curators IS NULL THEN NULL ELSE d.n_distinct = 1 END AS agreement, ${evCols}
       ${from}
       ORDER BY ${order}
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    const total = await query<{ n: number }>(`SELECT count(*)::int AS n ${from}`, params);

    const summary = await query<{ t_group: string; batch: string | null; groups: number; decided: number; near_existing: number; shortlist: number; shortlist_decided: number; flagged: number }>(
      `SELECT g.t_group, ${batched ? 'max(g.batch)' : 'NULL::text'} AS batch, count(*)::int AS groups, count(d.group_fk)::int AS decided,
              count(*) FILTER (WHERE g.near_existing)::int AS near_existing,
              count(*) FILTER (WHERE 'novel_shortlist' = ANY(g.flags))::int AS shortlist,
              count(d.group_fk) FILTER (WHERE 'novel_shortlist' = ANY(g.flags))::int AS shortlist_decided,
              count(*) FILTER (WHERE EXISTS (SELECT 1 FROM unnest(g.flags) f WHERE f LIKE 't_flagged:%'))::int AS flagged
       FROM ecod_curation.plm_fcand_group g
       LEFT JOIN (SELECT DISTINCT group_fk FROM ecod_curation.plm_fcand_decision) d ON d.group_fk = g.id
       WHERE g.run_fk = $1 GROUP BY g.t_group ORDER BY g.t_group`,
      [run.id]
    );

    // Tier counts follow the batch filter (the other summary cards are filtered by batch on the page).
    const tierBatch = (b === 'pilot' || b === 'b2') ? b : null;
    const tiers = evidence && !(tierBatch && !batched)
      ? (await query<{ tier: string; groups: number; decided: number }>(
          `SELECT e.tier, count(*)::int AS groups, count(d.group_fk)::int AS decided
           FROM ecod_curation.plm_fcand_group g
           JOIN ${EVIDENCE_VIEW} e ON e.group_fk = g.id
           LEFT JOIN (SELECT DISTINCT group_fk FROM ecod_curation.plm_fcand_decision) d ON d.group_fk = g.id
           WHERE g.run_fk = $1 ${tierBatch ? 'AND g.batch = $2' : ''} GROUP BY e.tier ORDER BY e.tier`,
          tierBatch ? [run.id, tierBatch] : [run.id]
        )).rows
      : [];

    return NextResponse.json({
      run,
      groups: rows.rows,
      total: total.rows[0]?.n ?? 0,
      limit,
      offset,
      summary: summary.rows,
      tiers,
    });
  } catch (error) {
    console.error('pLM candidates list API error:', error);
    return NextResponse.json(
      { error: 'Failed to load pLM candidate groups', message: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
