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

export const TIERS = ['A', 'B', 'C'] as const;
export type Tier = (typeof TIERS)[number];

/** Pre-curation flags (spec5 9A-9E): curator-facing label and one-line meaning. */
export const EVIDENCE_FLAGS: Record<string, { label: string; title: string }> = {
  divergent_known: { label: 'probably known', title: 'ECOD and Pfam profile hits both point to the same existing F-group (HHsearch)' },
  t_group_suspect: { label: 'T-group suspect', title: 'Most members hit an F-group in another T-group (HHsearch)' },
  boundary_suspect: { label: 'boundary', title: 'TED does not call the region, or members span or sit inside larger TED domains' },
  pfam_existing_f: { label: 'Pfam → existing F', title: 'The dominant same-T Pfam family defines an existing ECOD F-group' },
  structurally_heterogeneous: { label: 'structure varies', title: 'Within-group TM-scores are low for the members\' sequence identity (Foldseek)' },
  extent_atypical: { label: 'length atypical', title: 'Median length or length spread is outside the range of existing F-groups' },
  narrow_taxa: { label: 'narrow taxa', title: 'Members come from one genus, or one organism holds >= 75% of them' },
  cath_known: { label: 'CATH known', title: 'Most members match a TED domain with a CATH superfamily label' },
  pfam_named: { label: 'Pfam named', title: 'The dominant Pfam family (hmmscan or HHsearch) is not an ECOD F-group yet: a possible name for a new F-group' },
};

export interface PlmEvidenceGroup {
  evidence_version: string;
  tier: Tier;
  flags_c: string[];
  flags_b: string[];
  flags_info: string[];
  ecod_same_t_dominant: string | null;
  ecod_same_t_dominant_name: string | null;
  ecod_same_t_share: number | null;
  pfam_same_t_acc: string | null;
  pfam_same_t_f: string | null;
  pfam_same_t_f_name: string | null;
  cath_dominant: string | null;
  tm_core_resid: number | null;
  detail: Record<string, any>;
}

export interface PlmEvidenceMember {
  member_fk: number;
  ted_status: string | null;
  best_ted_chopping: string | null;
  best_cath: string | null;
  organism: string | null;
  ecod_best_f: string | null;
  ecod_best_prob: number | null;
  pfam_hh_best: string | null;
  pfam_hh_best_prob: number | null;
  pdb70_best: string | null;
  pdb70_best_prob: number | null;
  struct_outlier: boolean | null;
  len_atypical: boolean | null;
  detail: Record<string, any>;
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
  batch: 'pilot' | 'b2' | null; // spec6 batch (combined runs, Phase 10E); null before
  n_curators: number;
  decisions: string[];       // latest decision per curator
  agreement: boolean | null; // all curators agree (null if none)
  // pre-curation evidence (spec5, Phase 9F); null when the group has no evidence pass
  tier: Tier | null;
  flags_c: string[] | null;
  flags_b: string[] | null;
  flags_info: string[] | null;
  evidence_version: string | null;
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
