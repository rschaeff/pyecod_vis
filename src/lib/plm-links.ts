/**
 * External database links for the pLM F-candidates pages.
 *
 * ECOD-AFDB domain ids start with the UniProt accession (Q54LT0_F1_nD1, O29350_nD1); PDB domain ids are
 * e<pdb id><chain><n> (e9tgm32 -> 9tgm). ATLAS supporters carry a UniProt accession directly.
 */

export interface ExtLink { label: string; href: string; title: string }

// UniProt accession format (uniprot.org/help/accession_numbers)
const UNIPROT_RE = /^([OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9](?:[A-Z][A-Z0-9]{2}[0-9]){1,2})$/;
const PDB_DOMAIN_RE = /^e([0-9][a-z0-9]{3})/i;

export function uniprotLinks(acc: string | null | undefined): ExtLink[] {
  if (!acc || !UNIPROT_RE.test(acc)) return [];
  const a = encodeURIComponent(acc);
  return [
    { label: 'UniProt', href: `https://www.uniprot.org/uniprotkb/${a}/entry`, title: `UniProt ${acc}` },
    { label: 'AFDB', href: `https://alphafold.ebi.ac.uk/entry/${a}`, title: `AlphaFold DB model of ${acc}` },
    { label: 'InterPro', href: `https://www.ebi.ac.uk/interpro/protein/UniProt/${a}/`, title: `InterPro domains of ${acc}` },
  ];
}

export function pdbLinks(pdbId: string): ExtLink[] {
  const p = encodeURIComponent(pdbId.toLowerCase());
  return [
    { label: 'RCSB', href: `https://www.rcsb.org/structure/${p}`, title: `RCSB PDB ${pdbId}` },
    { label: 'PDBe', href: `https://www.ebi.ac.uk/pdbe/entry/pdb/${p}`, title: `PDBe ${pdbId}` },
    { label: 'InterPro', href: `https://www.ebi.ac.uk/interpro/structure/PDB/${p}/`, title: `InterPro for PDB ${pdbId}` },
  ];
}

/** Links for an ECOD domain id (AFDB-derived or PDB). */
export function domainLinks(ecodDomainId: string | null | undefined): ExtLink[] {
  if (!ecodDomainId) return [];
  const pdb = ecodDomainId.match(PDB_DOMAIN_RE);
  if (pdb) return pdbLinks(pdb[1]);
  return uniprotLinks(ecodDomainId.split('_')[0]);
}

/** Pfam family (now served by InterPro). */
export function pfamLinks(acc: string | null | undefined): ExtLink[] {
  if (!acc || !/^PF\d{5}$/.test(acc)) return [];
  return [{ label: 'Pfam', href: `https://www.ebi.ac.uk/interpro/entry/pfam/${acc}/`, title: `Pfam ${acc} at InterPro` }];
}

/** pdb70 hit name, e.g. 4HF1_B. */
export function pdbChainLinks(hit: string | null | undefined): ExtLink[] {
  const m = hit?.match(/^([0-9][A-Za-z0-9]{3})_/);
  return m ? pdbLinks(m[1]) : [];
}
