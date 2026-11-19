/**
 * GET /api/curation/plm-candidates/structure/:uid
 *
 * Serves the ECOD domain structure file (PDB format, already cut to the domain) for a uid that is a member or a
 * nearest reference of a pLM candidate group. Read-only.
 *
 * Location: $PLM_DOMAIN_STRUCTURE_ROOT/<uid/100, 5 digits>/<uid, 9 digits>/<uid, 9 digits>.pdb
 * (the per-domain layout used to build the v296 structure tarballs). Set PLM_DOMAIN_STRUCTURE_ROOT in .env.local.
 */

import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { query } from '@/lib/db';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  try {
    const { uid } = await params;
    if (!/^\d{1,12}$/.test(uid)) {
      return NextResponse.json({ error: 'Invalid uid' }, { status: 400 });
    }
    const root = process.env.PLM_DOMAIN_STRUCTURE_ROOT;
    if (!root) {
      return NextResponse.json({ error: 'PLM_DOMAIN_STRUCTURE_ROOT is not configured' }, { status: 503 });
    }

    // only uids that appear in the curation data
    const known = await query(
      `SELECT 1 FROM ecod_curation.plm_fcand_member WHERE uid = $1
       UNION ALL SELECT 1 FROM ecod_curation.plm_fcand_nearest_ref WHERE uid = $1 LIMIT 1`,
      [uid]
    );
    if (known.rows.length === 0) {
      return NextResponse.json({ error: 'uid is not part of a pLM candidate group' }, { status: 404 });
    }

    const n = parseInt(uid, 10);
    const id9 = String(n).padStart(9, '0');
    const dir = String(Math.floor(n / 100)).padStart(5, '0');
    const base = path.resolve(root);
    const file = path.resolve(base, dir, id9, `${id9}.pdb`);
    if (!file.startsWith(base + path.sep)) {
      return NextResponse.json({ error: 'Invalid path' }, { status: 400 });
    }

    let text: string;
    try {
      text = await fs.readFile(file, 'utf8');
    } catch {
      return NextResponse.json({ error: 'Structure file not available for this domain' }, { status: 404 });
    }
    return new NextResponse(text, {
      headers: { 'Content-Type': 'chemical/x-pdb', 'Cache-Control': 'private, max-age=3600' },
    });
  } catch (error) {
    console.error('pLM candidate structure API error:', error);
    return NextResponse.json(
      { error: 'Failed to load structure', message: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
