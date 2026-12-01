/**
 * GET /api/archaea/novel-folds
 *
 * Returns paginated list of novel archaeal fold clusters with filters.
 * These are well-folded proteins (pLDDT >= 90) with zero ECOD/PDB homologs,
 * clustered by foldseek structural comparison.
 */

import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface NovelFoldCluster {
  cluster_id: string;
  cluster_size: number;
  cross_phylum: boolean;
  min_plddt: number;
  max_plddt: number;
  avg_plddt: number;
  min_length: number;
  max_length: number;
  avg_length: number;
  phylum_count: number;
  phyla: string;
  genome_count: number;
  pfam_family_count: number;
  duf_count: number;
  pfam_families: string | null;
}

const VALID_SORT_COLUMNS = [
  'cluster_size',
  'avg_plddt',
  'phylum_count',
  'cluster_id',
  'avg_length',
  'pfam_family_count',
  'genome_count',
];

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;

    const sortBy = searchParams.get('sort_by') || 'cluster_size';
    const sortOrder = searchParams.get('sort_order')?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const minSize = parseInt(searchParams.get('min_size') || '1');
    const crossPhylum = searchParams.get('cross_phylum') || 'all';
    const phylum = searchParams.get('phylum') || '';
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 200);
    const offset = parseInt(searchParams.get('offset') || '0');

    const validatedSort = VALID_SORT_COLUMNS.includes(sortBy) ? sortBy : 'cluster_size';

    // Build WHERE clause
    const conditions: string[] = [];
    const params: (string | number)[] = [];
    let paramIdx = 1;

    if (minSize > 1) {
      conditions.push(`cluster_size >= $${paramIdx++}`);
      params.push(minSize);
    }

    if (crossPhylum === 'yes') {
      conditions.push(`cross_phylum = true`);
    } else if (crossPhylum === 'no') {
      conditions.push(`cross_phylum = false`);
    }

    if (phylum) {
      conditions.push(`phyla ILIKE $${paramIdx++}`);
      params.push(`%${phylum}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get total count
    const countSql = `SELECT COUNT(*) as total FROM archaea.v_novel_fold_cluster_summary ${whereClause}`;
    const countResult = await query<{ total: string }>(countSql, params);
    const total = parseInt(countResult.rows[0]?.total || '0');

    // Get clusters
    const sql = `
      SELECT *
      FROM archaea.v_novel_fold_cluster_summary
      ${whereClause}
      ORDER BY ${validatedSort} ${sortOrder} NULLS LAST
      LIMIT $${paramIdx++} OFFSET $${paramIdx++}
    `;
    params.push(limit, offset);

    const result = await query<NovelFoldCluster>(sql, params);

    // Get summary stats (unfiltered)
    const summaryResult = await query<{
      total_clusters: string;
      multi_member: string;
      singletons: string;
      cross_phylum_count: string;
      total_proteins: string;
    }>(`
      SELECT
        COUNT(*) as total_clusters,
        COUNT(*) FILTER (WHERE cluster_size > 1) as multi_member,
        COUNT(*) FILTER (WHERE cluster_size = 1) as singletons,
        COUNT(*) FILTER (WHERE cross_phylum = true) as cross_phylum_count,
        SUM(cluster_size) as total_proteins
      FROM archaea.v_novel_fold_cluster_summary
    `);

    const summary = summaryResult.rows[0];

    return NextResponse.json({
      clusters: result.rows.map(c => ({
        ...c,
        avg_plddt: c.avg_plddt ? parseFloat(String(c.avg_plddt)) : null,
        min_plddt: c.min_plddt ? parseFloat(String(c.min_plddt)) : null,
        max_plddt: c.max_plddt ? parseFloat(String(c.max_plddt)) : null,
      })),
      total,
      limit,
      offset,
      summary: {
        total_clusters: parseInt(summary.total_clusters),
        multi_member: parseInt(summary.multi_member),
        singletons: parseInt(summary.singletons),
        cross_phylum: parseInt(summary.cross_phylum_count),
        total_proteins: parseInt(summary.total_proteins),
      },
    });
  } catch (error) {
    console.error('Novel Folds API error:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch novel fold clusters',
        message: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
