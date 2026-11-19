/**
 * POST /api/curation/plm-candidates/:id/decision
 *
 * Records a curator decision for one candidate group (append-only: a changed decision is a new row).
 * The curator comes from the session cookie, never from the request body. 401 without a session.
 *
 * Body: { decision: 'new_f'|'existing_f'|'split'|'problem'|'unsure', target_f?: string,
 *         member_overrides?: { [uid]: { label: 'fragment'|'wrong_t'|'belongs_elsewhere', target_f?: string } },
 *         notes?: string }
 * Checks: vocabulary; target_f required for existing_f (and only then) and must be a live F-group of the group's
 * T-group; override keys must be member uids of the group; belongs_elsewhere needs a live target_f in the T-group.
 * Nothing is applied to ECOD.
 */

import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getCurrentSession } from '@/lib/auth';
import { DECISIONS, MEMBER_LABELS, MemberOverride } from '@/lib/plm-types';

const MAX_NOTES = 4000;

async function liveFInT(f: string, t: string): Promise<boolean> {
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(f) || !f.startsWith(`${t}.`) || f.endsWith('.0')) return false;
  const r = await query(
    `SELECT 1 FROM ecod_rep.cluster WHERE id = $1 AND type = 'F' AND NOT coalesce(is_deprecated, false)`,
    [f]
  );
  return r.rows.length > 0;
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const { id } = await params;
    const groupId = parseInt(id);
    if (isNaN(groupId)) {
      return NextResponse.json({ error: 'Invalid group id' }, { status: 400 });
    }

    let body: { decision?: string; target_f?: string | null; member_overrides?: unknown; notes?: string | null };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const g = await query<{ t_group: string; run_active: boolean }>(
      `SELECT g.t_group, r.is_active AS run_active FROM ecod_curation.plm_fcand_group g
       JOIN ecod_curation.plm_fcand_run r ON r.id = g.run_fk WHERE g.id = $1`,
      [groupId]
    );
    if (g.rows.length === 0) {
      return NextResponse.json({ error: 'Group not found' }, { status: 404 });
    }
    const { t_group, run_active } = g.rows[0];
    if (!run_active) {
      return NextResponse.json({ error: 'Group belongs to an inactive run' }, { status: 409 });
    }

    const decision = body.decision ?? '';
    if (!(DECISIONS as readonly string[]).includes(decision)) {
      return NextResponse.json({ error: `decision must be one of: ${DECISIONS.join(', ')}` }, { status: 400 });
    }
    const targetF = typeof body.target_f === 'string' && body.target_f.trim() ? body.target_f.trim() : null;
    if (decision === 'existing_f') {
      if (!targetF || !(await liveFInT(targetF, t_group))) {
        return NextResponse.json(
          { error: `existing_f needs target_f: a live F-group of T-group ${t_group}` },
          { status: 400 }
        );
      }
    } else if (targetF) {
      return NextResponse.json({ error: 'target_f is only allowed with existing_f' }, { status: 400 });
    }

    const overrides: Record<string, MemberOverride> = {};
    const raw = body.member_overrides ?? {};
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      return NextResponse.json({ error: 'member_overrides must be an object keyed by member uid' }, { status: 400 });
    }
    const entries = Object.entries(raw as Record<string, unknown>);
    if (entries.length) {
      const m = await query<{ uid: string }>(
        `SELECT uid::text AS uid FROM ecod_curation.plm_fcand_member WHERE group_fk = $1`,
        [groupId]
      );
      const uids = new Set(m.rows.map((r) => r.uid));
      for (const [uid, v] of entries) {
        const o = v as { label?: string; target_f?: string | null };
        if (!uids.has(uid)) {
          return NextResponse.json({ error: `member_overrides: ${uid} is not a member of this group` }, { status: 400 });
        }
        if (!o || !(MEMBER_LABELS as readonly string[]).includes(o.label ?? '')) {
          return NextResponse.json(
            { error: `member_overrides[${uid}].label must be one of: ${MEMBER_LABELS.join(', ')}` },
            { status: 400 }
          );
        }
        const tf = typeof o.target_f === 'string' && o.target_f.trim() ? o.target_f.trim() : null;
        if (o.label === 'belongs_elsewhere') {
          if (!tf || !(await liveFInT(tf, t_group))) {
            return NextResponse.json(
              { error: `member_overrides[${uid}]: belongs_elsewhere needs a live target_f in ${t_group}` },
              { status: 400 }
            );
          }
        } else if (tf) {
          return NextResponse.json(
            { error: `member_overrides[${uid}]: target_f only with belongs_elsewhere` },
            { status: 400 }
          );
        }
        overrides[uid] = tf ? { label: o.label as MemberOverride['label'], target_f: tf } : { label: o.label as MemberOverride['label'] };
      }
    }

    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    if (notes.length > MAX_NOTES) {
      return NextResponse.json({ error: `notes longer than ${MAX_NOTES} characters` }, { status: 400 });
    }

    const ins = await query(
      `INSERT INTO ecod_curation.plm_fcand_decision (group_fk, curator_id, decision, target_f, member_overrides, notes)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)
       RETURNING id, group_fk, curator_id, decision, target_f, member_overrides, notes, created_at`,
      [groupId, session.curator.id, decision, targetF, JSON.stringify(overrides), notes || null]
    );

    return NextResponse.json({ success: true, decision: { ...ins.rows[0], curator: session.curator.display_name } });
  } catch (error) {
    console.error('pLM candidate decision API error:', error);
    return NextResponse.json(
      { error: 'Failed to record decision', message: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
