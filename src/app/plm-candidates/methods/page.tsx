/**
 * pLM F-candidates: methods (fgroup_plm_2027, spec3 Phase 7, spec4 Phase 8 and spec5 Phase 9).
 * Static explanation for curators of how the candidate groups were made and how to read and judge them.
 * Numbers refer to run 20261120-cedfefb-30bcb012; sources are the fgroup_plm_2027 reports 13-16 and 18 (evidence
 * 20261129-458bb4d).
 */

import Link from 'next/link';
import { EvidenceBadges, TierBadge } from '@/components/PlmEvidence';

const T_GROUPS = ['101.1.2', '11.1.1', '2004.1.1', '223.1.1', '2008.1.1', '219.1.1', '2498.1.1'];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="bg-white rounded-lg shadow border p-6 space-y-3 scroll-mt-4">
      <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
      <div className="space-y-3 text-gray-700 leading-relaxed">{children}</div>
    </section>
  );
}

function Stat({ n, label }: { n: string; label: string }) {
  return (
    <div className="bg-white rounded-lg shadow border p-4">
      <div className="text-2xl font-bold text-gray-900">{n}</div>
      <div className="text-sm text-gray-500">{label}</div>
    </div>
  );
}

export default function PlmMethodsPage() {
  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl space-y-6">
      <div>
        <Link href="/plm-candidates" className="text-sm text-blue-600 hover:underline">← Candidate groups</Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-1">pLM F-group candidates: methods</h1>
        <p className="text-gray-600 mt-2">
          How the candidate groups in this tab were produced, what each number means, and what to look for when you
          decide. Your decisions are recorded only: nothing here changes ECOD.
        </p>
        <nav className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-sm text-blue-600">
          {[['glance', 'At a glance'], ['data', 'Data'], ['embed', 'Embeddings'], ['problem', 'Problem filter'],
            ['assign', 'Assignment'], ['group', 'Grouping'], ['atlas', 'ATLAS support'], ['shortlist', 'Shortlist'],
            ['tiers', 'Evidence and tiers'],             ['read', 'Reading a group'], ['decide', 'Deciding'], ['limits', 'Limitations'], ['source', 'Provenance']]
            .map(([id, t]) => <a key={id} href={`#${id}`} className="hover:underline">{t}</a>)}
        </nav>
      </div>

      <div id="glance" className="grid grid-cols-2 md:grid-cols-4 gap-4 scroll-mt-4">
        <Stat n="15,502" label=".0 F40 representatives (v296) in 7 pilot T-groups" />
        <Stat n="2,126" label="assigned to an existing F-group (not in this tab)" />
        <Stat n="1,224" label="candidate groups of ≥ 3 unassigned reps (7,245 reps)" />
        <Stat n="68" label="on the novel shortlist (the default view)" />
      </div>

      <Section id="data" title="1. Data">
        <p>
          The pilot covers seven T-groups: {T_GROUPS.join(', ')}. Every comparison is made <b>within the domain&apos;s
          T-group</b>; the T assignment is taken as given.
        </p>
        <ul className="list-disc pl-6 space-y-1">
          <li><b>Queries:</b> the unclassified (<code>.0</code>) domains of ECOD v296 (Pfam 39.0), PDB and ECOD-AFDB,
            one representative per F40 cluster (15,502 reps; 29,437 domains with their cluster members).</li>
          <li><b>Reference (training) set:</b> F40 representatives of assigned F-groups in v295.2. 27,241 serve as the
            search index. For F-groups with at least 20 reps, whole F40 clusters (4,326 reps) were held out to measure
            accuracy and set thresholds.</li>
          <li><b>Temporal check:</b> domains that were <code>.0</code> in v295.2 and got an F-group in v296 (1,910),
            93% of them into F-groups that did not exist before. They show how the method treats genuinely new families.</li>
          <li><b>AlphaFold ATLAS:</b> 288,803 AFDB cluster representatives with a T-group but no F-group, kept separate
            from production. Reps shorter than half the typical length of their H-group were removed first.</li>
        </ul>
      </Section>

      <Section id="embed" title="2. Embeddings and similarity">
        <p>
          Each domain was embedded with two protein language models, run on TACC Lonestar6: <b>ProtT5-XL</b> (encoder)
          and <b>ESM-2 650M</b>. A domain&apos;s vector is the mean of its residue embeddings, computed from the full chain
          (so the domain is seen in context) and, for ESM-2, also from the domain sequence alone. Chains longer than
          1,022 residues were cut into windows around the domain.
        </p>
        <p>
          Similarity is <b>centred cosine</b>: the mean vector of the training reps is subtracted before the cosine.
          Without this, ESM-2 scores almost any two domains near 0.93 because of one dominant dimension. A similarity of
          about 0.85 is typical between a held-out domain and its closest training rep of the same F-group.
        </p>
      </Section>

      <Section id="problem" title="3. Problem filter (applied first)">
        <p>A domain is called a <b>problem</b>, and kept out of assignment and grouping, if any of these holds:</p>
        <ul className="list-disc pl-6 space-y-1">
          <li><b>Short:</b> under 0.5 × the median length of assigned domains in its H-group.</li>
          <li><b>Boundary:</b> its ESM-2 embedding changes unusually much between full-chain and excised mode (below the
            1st percentile of held-out reps), a sign that the domain boundaries cut into a larger unit.</li>
          <li><b>Short and out of place:</b> under 0.7 × the H-group median <i>and</i> further from every training rep of
            its T-group than 99% of held-out reps.</li>
        </ul>
        <p>
          Tested on synthetic truncations of held-out domains, this catches 94% of domains cut to 30% of their length,
          62% at 50% and 18% at 70%, while flagging 1.6% of intact domains and 2.3% of held-out reps. Being far from
          every known family is <i>not</i> a problem on its own: it fires on real new families too. Very long domains
          (over 2 × the H median) and low pLDDT are shown as review flags only.
        </p>
      </Section>

      <Section id="assign" title="4. Assignment to existing F-groups">
        <p>
          For each remaining domain, the five most similar training reps in its T-group (ProtT5) vote for their F-group,
          weighted by similarity. The domain is assigned only if its best similarity is at least <b>0.789</b> and the
          winning F-group holds at least <b>80%</b> of the vote. These thresholds were fitted on half of the held-out
          reps and checked on the other half:
        </p>
        <ul className="list-disc pl-6 space-y-1">
          <li>95.8% of assignments are correct (94.5–100% per T-group); 49% of held-out reps are assigned.</li>
          <li>When a domain&apos;s true F-group is removed from the index, it is wrongly assigned elsewhere 9.2% of the time.</li>
          <li>Of the v296 domains that went into brand-new F-groups, 8.4% would have been wrongly assigned to an existing
            one: under 6% in every T-group except <b>2008.1.1 (28%)</b>, whose assignments are flagged.</li>
        </ul>
        <p>
          Assigned domains are not in this tab. Everything here is a domain the method declined to assign with that
          confidence: either a new family or one it could not place.
        </p>
      </Section>

      <Section id="group" title="5. Grouping into candidate F-groups">
        <p>
          Unassigned, non-problem reps were clustered within each T-group by <b>average linkage</b> on centred cosine
          (ProtT5). The cut is set per T-group from the training data: the 10th percentile of the similarity between
          each training rep and its nearest rep of the same F-group (0.634–0.677). Clusters of at least 3 reps are
          candidate F-groups; the rest are left unresolved (4,632 reps, not in this tab).
        </p>
        <p>
          The same procedure, run blind on the v296 new families, recovers them well: adjusted Rand index 0.72–0.96,
          purity 0.86–0.97 and completeness 0.87–0.98 per T-group (weakest in 11.1.1 and 223.1.1). Average linkage was
          chosen over single linkage, which chained families together in those two T-groups.
        </p>
      </Section>

      <Section id="atlas" title="6. ATLAS support">
        <p>
          ATLAS reps that pass the same problem filter and are not assigned attach to their most similar candidate rep,
          if the similarity clears the group&apos;s grouping cut. A group&apos;s <b>ATLAS support</b> counts these. ATLAS
          and ECOD-AFDB both derive from AlphaFold DB, so ATLAS reps whose UniProt protein is already a production chain
          are not counted as independent support (marked * on the group page). Support shows that the family recurs
          across many proteins; it is not evidence about F-group membership by itself.
        </p>
      </Section>

      <Section id="shortlist" title="7. The novel shortlist">
        <p>
          The default view shows 68 groups that are more likely to be <b>new families</b> than missed assignments. A
          group is on it if all of these hold:
        </p>
        <ul className="list-disc pl-6 space-y-1">
          <li>it is not &quot;close to an existing F-group&quot; (below);</li>
          <li>it has at least 5 reps and at least 10 independent ATLAS supporters;</li>
          <li>its median similarity to the nearest training rep is below the 5th percentile of held-out reps in its
            T-group (0.660–0.714), i.e. its members are further from every known F-group than 95% of known members are.</li>
        </ul>
        <p>
          <b>Close to an existing F-group</b> (272 groups): the median similarity is at least the 25th percentile of
          held-out reps, i.e. as close to a known F-group as a typical member. These are the likeliest missed
          assignments; use the card on the queue page to review them separately.
        </p>
      </Section>

      <Section id="tiers" title="8. Pre-curation evidence and tiers">
        <p>
          Before review, each shortlist group was checked with methods independent of the embeddings: TED domain calls
          and taxonomy for the AlphaFold models, a Pfam 39 search, profile-profile searches (HHsearch) against the ECOD
          F-group library, Pfam 39 and the PDB (pdb70), and structural comparison of the members with each other
          (Foldseek, TM-align). The results set a <b>tier</b> that orders the work. It is a guide to what to check, not
          a decision: tier A does not mean the group is a new F-group, and tier C does not mean it is not.
        </p>
        <p className="text-sm text-gray-500">
          Evidence exists so far for the 68 shortlist groups only. Other groups show no tier (filter &quot;No evidence
          yet&quot;).
        </p>
        <div className="grid md:grid-cols-3 gap-3 text-sm">
          <div className="rounded border p-3 space-y-1"><TierBadge tier="A" /> <b>39 groups</b>
            <div>No concern flag. Start with the usual checks in &quot;Deciding&quot;.</div></div>
          <div className="rounded border p-3 space-y-1"><TierBadge tier="B" /> <b>26 groups</b>
            <div>A boundary, Pfam, structure or length concern. Check the flagged point first; most will still be fine.</div></div>
          <div className="rounded border p-3 space-y-1"><TierBadge tier="C" /> <b>3 groups</b>
            <div>Probably an existing F-group (or the wrong T-group). All three match F-groups created in v296:
              101.1.2.985, 11.1.1.1458 and 2008.1.1.239.</div></div>
        </div>
        <p>
          A group&apos;s tier is the highest one any of its flags reaches. Grey flags are information only and never change
          the tier. Hover a badge in the queue or on the group page for a one-line meaning.
        </p>
        <table className="w-full text-sm">
          <thead className="text-left text-gray-500"><tr><th className="py-1 pr-3">Flag</th><th className="py-1 pr-3">Raised when</th><th className="py-1">How it was calibrated</th></tr></thead>
          <tbody className="divide-y align-top">
            {([
              [['divergent_known'], [], [], 'At least half the members hit (HHsearch probability ≥ 90) the same existing F-group of the T-group, and the group’s dominant Pfam family defines that same F-group.',
                'Run on v296 new F-groups against the v295 library (before they existed): raised on 4% of them. ECOD hits alone would have been raised on 62%, because new F-groups are commonly remote homologs of existing ones, so hits alone are not used.'],
              [['t_group_suspect'], [], [], 'At least half the members hit ECOD F-groups only outside the T-group.', 'Raised on no shortlist group.'],
              [[], ['boundary_suspect'], [], 'Fewer than half the AFDB members match a TED domain, or most members span several TED domains or are not called by TED.', 'TED match: ≥ 70% reciprocal overlap.'],
              [[], ['pfam_existing_f'], [], 'The dominant Pfam family hit in the T-group (HHsearch) defines an existing ECOD F-group.', 'Raised on 8% of v296 new F-groups: a shared Pfam family is a reason to compare, not proof.'],
              [[], ['structurally_heterogeneous'], [], 'Members are structurally less alike than existing F-groups whose members share the same sequence identity: median TM-score more than 0.05 below the expected value.',
                'Expected TM-score per identity bin from 150 existing F-groups; the cut is their 10th percentile (raised on 11% of v296 new F-groups). Identity matters: candidate members share a median 9% identity, against 18% within existing F-groups.'],
              [[], ['extent_atypical'], [], 'The group’s median length is outside 0.69–2.04 × its H-group median, or its longest member is more than 3.9 × its shortest.',
                '5th–95th and 90th percentiles over 1,398 existing F-groups (raised on 19% of them).'],
              [[], [], ['narrow_taxa'], 'All members come from one genus, or one organism holds ≥ 75% of them: support is less independent than the member count suggests.', 'Information only.'],
              [[], [], ['cath_known'], 'At least half the members’ TED domains carry a CATH superfamily label. Generic labels often just restate the T-group.', 'Information only.'],
              [[], [], ['pfam_named'], 'The dominant Pfam family is not an ECOD F-group yet: a possible name for a new F-group.', 'Information only.'],
            ] as [string[], string[], string[], string, string][]).map(([c, b, i, when, cal]) => (
              <tr key={[...c, ...b, ...i][0]}>
                <td className="py-2 pr-3 whitespace-nowrap"><EvidenceBadges c={c} b={b} info={i} /></td>
                <td className="py-2 pr-3">{when}</td>
                <td className="py-2 text-gray-600">{cal}</td>
              </tr>))}
          </tbody>
        </table>
        <h3 className="font-semibold text-gray-900 pt-2">On the group page</h3>
        <ul className="list-disc pl-6 space-y-1">
          <li>The <b>Evidence</b> panel summarises TED and CATH, taxonomy, profile hits and structure and length. The most-hit
            ECOD F-group is marked <i>new in v296</i> when it was created in the current release: such a group may
            already have been made by a curator.</li>
          <li>The <b>Evidence</b> column for each member gives its TED status (<i>match</i>; <i>partial</i>; <i>part_of</i>:
            inside a larger TED domain; <i>spans</i>: covers several TED domains; <i>uncalled</i>: TED calls no domain
            there), the best ECOD, Pfam and PDB hits with their HHsearch probability, and marks structural or length outliers.</li>
          <li>When ECOD and Pfam point to different F-groups (as in 101.1.2.cand012), the evidence conflicts: compare the
            structures of both F-groups before deciding.</li>
        </ul>
      </Section>

      <Section id="read" title="How to read a group">
        <table className="w-full text-sm">
          <tbody className="divide-y">
            {[
              ['Reps', 'F40 representatives in the group (PDB / AFDB). Each may stand for further .0 domains in its F40 cluster.'],
              ['.0 domains incl. F40 members', 'All live .0 domains the group covers once F40 cluster members are counted.'],
              ['ATLAS support', 'Independent ATLAS reps attached to the group (section 6).'],
              ['Nearest existing F', 'The F-group most members vote for, with its name.'],
              ['Consistency', 'Share of members whose vote goes to that nearest F-group. Low consistency in a large group means its members point to several different F-groups.'],
              ['Similarity (s1)', 'Centred cosine to the closest training rep in the T-group. About 0.85 is typical within a known F-group; below about 0.7 is far.'],
              ['Length (× H median)', 'Domain length relative to the median of assigned domains in the H-group.'],
              ['Nearest F (per member)', 'The F-group that member alone votes for.'],
              ['Closest reps of the nearest F-group', 'The training reps of the nearest F-group most similar to the group: open them in the viewer to compare.'],
              ['Flags', 'Shortlist; close to an existing F-group; flagged T-group (2008.1.1); review flags such as long; pre-curation flags (section 8).'],
              ['Tier', 'Pre-curation tier A, B or C from independent evidence (section 8).'],
            ].map(([k, v]) => (
              <tr key={k}><td className="py-2 pr-4 font-medium align-top whitespace-nowrap">{k}</td><td className="py-2">{v}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="text-sm text-gray-500">
          Structures are the ECOD domain files (coloured N to C, blue to red). Click a member or a reference rep to load it.
        </p>
      </Section>

      <Section id="decide" title="Deciding">
        <ul className="list-disc pl-6 space-y-2">
          <li><b>New F-group:</b> the members look like one coherent family that does not belong to any existing F-group
            in the T-group (compare with the closest reps of the nearest F-group).</li>
          <li><b>Belongs to an existing F-group:</b> the group is a missed assignment; give the F-group id (it must be a
            live F-group of the same T-group).</li>
          <li><b>Should be split:</b> the members form more than one family. Low consistency and mixed per-member nearest
            F-groups are the usual hint, especially in large 11.1.1 groups.</li>
          <li><b>Problem:</b> the members are mostly fragments, boundary errors or not domains of this T-group.</li>
          <li><b>Unsure:</b> record it with a note; it is counted separately.</li>
          <li><b>Member overrides</b> mark single members as a fragment, in the wrong T-group, or belonging to another F-group,
            without changing the group decision.</li>
        </ul>
        <p className="text-sm text-gray-500">
          Each decision is a new record: changing your mind adds a row and the latest one counts. Several curators can
          decide the same group; the queue shows whether they agree.
        </p>
      </Section>

      <Section id="limits" title="Limitations">
        <ul className="list-disc pl-6 space-y-1">
          <li>Assignment and grouping rest on sequence-embedding similarity only. Structure, HMM and Pfam evidence was added
            afterwards as review flags (section 8), for the shortlist only, and did not change any group.</li>
          <li><b>2008.1.1:</b> its v296 new families sit as close to existing F-groups as known members do; all 53 rest on
            Pfam families new in Pfam 39.0, and Pfam clans do not explain the false assignments. Treat its groups with care.</li>
          <li><b>223.1.1</b> (sensor domains) is the hardest T-group: few domains are assigned and grouping is least
            reliable there.</li>
          <li>The grouping cut is coarse for some large 11.1.1 groups, which may merge neighbouring families.</li>
          <li>Reps without chain context (540) were scored on the domain alone and not grouped.</li>
          <li>ATLAS is T-level only and predates v294; ATLAS-only families (no production rep nearby) are not grouped yet.</li>
        </ul>
      </Section>

      <Section id="source" title="Provenance">
        <p className="text-sm">
          Project <code>fgroup_plm_2027</code>. Run <code>20261120-cedfefb-30bcb012</code> (commit <code>cedfefb</code>).
          Details: reports 13 (embedding checks), 14 (problem signals), 15 (assignment evaluation) and 16 (calls), and
          specs <code>spec3.md</code> (Phase 7) and <code>spec4.md</code> (this tab). Pre-curation evidence <code>20261129-458bb4d</code>:
          report 18 (18b Pfam, 18c HHsearch, 18d structure, 18e tiers) and <code>spec5.md</code> (Phase 9).
        </p>
      </Section>
    </div>
  );
}
