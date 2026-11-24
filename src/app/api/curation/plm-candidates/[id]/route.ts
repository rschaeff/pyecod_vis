/**
 * GET /api/curation/plm-candidates/:id
 *
 * One candidate group: members, the nearest existing F-group's closest reps, top ATLAS supporters, all decisions
 * (with curator names), and decisions on overlapping groups of earlier runs (lineage; shown, never copied).
 * Read-only.
 */

import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { PlmDecisionRow, PlmMember } from '@/lib/plm-types';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const groupId = parseInt(id);
    if (isNaN(groupId)) {
      return NextResponse.json({ error: 'Invalid group id' }, { status: 400 });
    }

    const g = await query(
      `SELECT g.*, r.run_id, r.is_active AS run_active, tc.name AS t_name, fc.name AS nearest_f_name
       FROM ecod_curation.plm_fcand_group g
       JOIN ecod_curation.plm_fcand_run r ON r.id = g.run_fk
       LEFT JOIN ecod_rep.cluster tc ON tc.id = g.t_group AND tc.type = 'T'
       LEFT JOIN ecod_rep.cluster fc ON fc.id = g.nearest_f AND fc.type = 'F'
       WHERE g.id = $1`,
      [groupId]
    );
    if (g.rows.length === 0) {
      return NextResponse.json({ error: 'Group not found' }, { status: 404 });
    }

    const members = await query<PlmMember>(
      `SELECT id, unit_id, uid::text AS uid, ecod_domain_id, source, range, domain_len, len_ratio, review_flags, s1,
              margin, vote_f, vote_share, f40_members, atlas_attached, structure_ref, domain_seq
       FROM ecod_curation.plm_fcand_member WHERE group_fk = $1 ORDER BY s1 DESC NULLS LAST, uid`,
      [groupId]
    );

    const refs = await query(
      `SELECT n.rank, n.uid::text AS uid, n.f_id, n.similarity, d.domain_id AS ecod_domain_id, fc.name AS f_name,
              ds.sequence
       FROM ecod_curation.plm_fcand_nearest_ref n
       LEFT JOIN ecod_commons.domains d ON d.ecod_uid = n.uid AND NOT d.is_obsolete
       LEFT JOIN ecod_commons.domain_sequences ds ON ds.domain_id = d.id
       LEFT JOIN ecod_rep.cluster fc ON fc.id = n.f_id AND fc.type = 'F'
       WHERE n.group_fk = $1 ORDER BY n.rank`,
      [groupId]
    );

    const atlas = await query(
      `SELECT rank, cluster_name, uniprot_acc, range, similarity, same_protein_in_production
       FROM ecod_curation.plm_fcand_atlas_example WHERE group_fk = $1 ORDER BY rank`,
      [groupId]
    );

    const decisions = await query<PlmDecisionRow>(
      `SELECT d.id, d.group_fk, d.curator_id, c.display_name AS curator, d.decision, d.target_f, d.member_overrides,
              d.notes, d.created_at
       FROM ecod_curation.plm_fcand_decision d
       JOIN ecod_curation.curator c ON c.id = d.curator_id
       WHERE d.group_fk = $1 ORDER BY d.created_at DESC, d.id DESC`,
      [groupId]
    );

    const previous = await query(
      `SELECT l.jaccard, pg.group_key AS prev_group_key, pr.run_id AS prev_run_id, ld.decision, ld.target_f, ld.notes,
              ld.created_at, c.display_name AS curator
       FROM ecod_curation.plm_fcand_lineage l
       JOIN ecod_curation.plm_fcand_group pg ON pg.id = l.prev_group_fk
       JOIN ecod_curation.plm_fcand_run pr ON pr.id = pg.run_fk
       JOIN ecod_curation.plm_fcand_v_latest_decision ld ON ld.group_fk = l.prev_group_fk
       JOIN ecod_curation.curator c ON c.id = ld.curator_id
       WHERE l.group_fk = $1 ORDER BY l.jaccard DESC, ld.created_at DESC`,
      [groupId]
    );

    return NextResponse.json({
      group: g.rows[0],
      members: members.rows,
      nearest_refs: refs.rows,
      atlas_examples: atlas.rows,
      decisions: decisions.rows,
      previous_run_decisions: previous.rows,
    });
  } catch (error) {
    console.error('pLM candidate detail API error:', error);
    return NextResponse.json(
      { error: 'Failed to load group', message: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
