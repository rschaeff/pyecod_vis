/**
 * GET /api/curation/plm-candidates/export
 *
 * Latest decision per curator and group, for read-back into fgroup_plm_2027 (spec4 Phase 8E). Read-only.
 * Query params: run_id (default: the active run), format: 'tsv' (default) or 'json'.
 */

import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

const COLS = ['run_id', 'group_key', 't_group', 'size', 'near_existing', 'nearest_f', 'flags', 'curator', 'decision',
  'target_f', 'member_overrides', 'notes', 'created_at'] as const;

function tsvCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'object' && !(v instanceof Date) ? JSON.stringify(v) : v instanceof Date ? v.toISOString() : String(v);
  return s.replace(/[\t\r\n]+/g, ' ');
}

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const runId = sp.get('run_id');
    const format = sp.get('format') === 'json' ? 'json' : 'tsv';

    const run = await query<{ id: number; run_id: string }>(
      runId
        ? `SELECT id, run_id FROM ecod_curation.plm_fcand_run WHERE run_id = $1`
        : `SELECT id, run_id FROM ecod_curation.plm_fcand_run WHERE is_active`,
      runId ? [runId] : []
    );
    if (run.rows.length === 0) {
      return NextResponse.json({ error: 'Run not found' }, { status: 404 });
    }

    const rows = await query(
      `SELECT r.run_id, g.group_key, g.t_group, g.size, g.near_existing, g.nearest_f, g.flags,
              c.username AS curator, ld.decision, ld.target_f, ld.member_overrides, ld.notes, ld.created_at
       FROM ecod_curation.plm_fcand_v_latest_decision ld
       JOIN ecod_curation.plm_fcand_group g ON g.id = ld.group_fk
       JOIN ecod_curation.plm_fcand_run r ON r.id = g.run_fk
       JOIN ecod_curation.curator c ON c.id = ld.curator_id
       WHERE g.run_fk = $1
       ORDER BY g.t_group, g.group_key, c.username`,
      [run.rows[0].id]
    );

    if (format === 'json') {
      return NextResponse.json({ run_id: run.rows[0].run_id, decisions: rows.rows });
    }
    const lines = [COLS.join('\t'), ...rows.rows.map((r) => COLS.map((c) => tsvCell(r[c])).join('\t'))];
    return new NextResponse(lines.join('\n') + '\n', {
      headers: {
        'Content-Type': 'text/tab-separated-values; charset=utf-8',
        'Content-Disposition': `attachment; filename="plm_fcand_decisions_${run.rows[0].run_id}.tsv"`,
      },
    });
  } catch (error) {
    console.error('pLM candidate export API error:', error);
    return NextResponse.json(
      { error: 'Failed to export decisions', message: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
