/**
 * Types and vocabulary for the pLM F-candidates curation tab (fgroup_plm_2027 spec4, Phase 8).
 * Data lives in ecod_curation.plm_fcand_* (loaded by the pipeline); decisions are append-only.
 */

export const DECISIONS = ['new_f', 'existing_f', 'split', 'problem', 'unsure'] as const;
export type Decision = (typeof DECISIONS)[number];

export const MEMBER_LABELS = ['fragment', 'wrong_t', 'belongs_elsewhere'] as const;
export type MemberLabel = (typeof MEMBER_LABELS)[number];

export interface MemberOverride {
  label: MemberLabel;
  target_f?: string | null; // required for belongs_elsewhere
}

export interface PlmRun {
  id: number;
  run_id: string;
  stage: string;
  git_commit: string;
  loaded_at: string;
}

export interface PlmGroupRow {
  id: number;
  group_key: string;
  t_group: string;
  t_name: string | null;
  size: number;
  n_pdb: number;
  n_afdb: number;
  f40_domains: number;
  atlas_support: number;
  atlas_support_distinct: number;
  nearest_f: string | null;
  nearest_f_name: string | null;
  nearest_f_share: number | null;
  median_s1: number | null;
  near_existing: boolean;
  flags: string[];
  n_curators: number;
  decisions: string[];       // latest decision per curator
  agreement: boolean | null; // all curators agree (null if none)
}

export interface PlmMember {
  id: number;
  unit_id: string;
  uid: string;
  ecod_domain_id: string | null;
  source: 'pdb' | 'afdb';
  range: string | null;
  domain_len: number | null;
  len_ratio: number | null;
  review_flags: string[];
  s1: number | null;
  margin: number | null;
  vote_f: string | null;
  vote_share: number | null;
  f40_members: number | null;
  atlas_attached: number | null;
  structure_ref: string | null;
  domain_seq: string | null;
}

export interface PlmDecisionRow {
  id: number;
  group_fk: number;
  curator_id: number;
  curator: string;
  decision: Decision;
  target_f: string | null;
  member_overrides: Record<string, MemberOverride>;
  notes: string | null;
  created_at: string;
}
