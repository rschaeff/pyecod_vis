'use client';

/**
 * Novel Archaeal Fold Cluster Detail View
 *
 * Three-column layout:
 * - Left: cluster stats, phylum distribution, Pfam summary
 * - Center: 3Dmol.js structure viewer with pLDDT coloring, Pfam annotation bar
 * - Right: scrollable members table
 */

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

interface PfamHit {
  pfam_name: string;
  pfam_acc: string;
  pfam_description: string;
  evalue: number;
  score: number;
  ali_from: number;
  ali_to: number;
}

interface ClusterMember {
  protein_id: string;
  db_protein_id: string;
  mean_plddt: number;
  seq_length: number;
  phylum: string;
  major_group: string;
  organism: string;
  genome_accession: string;
  quality_tier: string;
  batch_num: number;
  pfam_hits: PfamHit[];
}

interface ClusterInfo {
  cluster_id: string;
  cluster_size: number;
  cross_phylum: boolean;
  avg_plddt: number;
  min_plddt: number;
  max_plddt: number;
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

interface PhylumDist {
  phylum: string;
  count: number;
}

interface PfamSummary {
  pfam_name: string;
  pfam_acc: string;
  description: string;
  hit_count: number;
  is_duf: boolean;
}

export default function NovelFoldDetailPage() {
  const params = useParams();
  const clusterId = params.id as string;

  const [cluster, setCluster] = useState<ClusterInfo | null>(null);
  const [members, setMembers] = useState<ClusterMember[]>([]);
  const [phylumDist, setPhylumDist] = useState<PhylumDist[]>([]);
  const [pfamSummary, setPfamSummary] = useState<PfamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Structure viewer state
  const [selectedMember, setSelectedMember] = useState<ClusterMember | null>(null);
  const [structureLoading, setStructureLoading] = useState(false);
  const [structureError, setStructureError] = useState<string | null>(null);
  const [viewerElement, setViewerElement] = useState<HTMLDivElement | null>(null);

  const viewerRef = useCallback((element: HTMLDivElement | null) => {
    setViewerElement(element);
  }, []);

  useEffect(() => {
    if (!clusterId) return;
    fetchClusterDetail();
  }, [clusterId]);

  // Load structure for selected member
  useEffect(() => {
    if (!viewerElement || !selectedMember) return;

    let isMounted = true;
    setStructureLoading(true);
    setStructureError(null);

    async function loadStructure() {
      try {
        // @ts-ignore
        const module = await import('3dmol/build/3Dmol.js');
        const $3Dmol = (module as any).default || module;

        if (!isMounted || !viewerElement) return;

        // Fetch CIF from existing archaea structure API
        const structureUrl = `/api/archaea/structure/${encodeURIComponent(selectedMember!.db_protein_id)}`;
        const response = await fetch(structureUrl);

        if (!response.ok) {
          throw new Error('Structure not available');
        }

        const cifData = await response.text();
        if (!isMounted || !viewerElement) return;

        // Clear previous viewer content
        viewerElement.innerHTML = '';

        const viewer = $3Dmol.createViewer(viewerElement, {
          backgroundColor: 'white',
        });

        viewer.addModel(cifData, 'cif');

        // Color by pLDDT (B-factor) - standard AlphaFold coloring
        viewer.setStyle({}, {
          cartoon: {
            colorfunc: function(atom: any) {
              const bfactor = atom.b;
              if (bfactor >= 90) return '#1E88E5';      // blue - very high
              if (bfactor >= 70) return '#00ACC1';      // cyan - confident
              if (bfactor >= 50) return '#FDD835';      // yellow - low
              return '#FF7043';                          // orange - very low
            }
          }
        });

        viewer.zoomTo();
        viewer.render();
        setStructureLoading(false);
      } catch (err) {
        if (isMounted) {
          setStructureLoading(false);
          setStructureError(err instanceof Error ? err.message : 'Failed to load structure');
        }
      }
    }

    loadStructure();

    return () => {
      isMounted = false;
    };
  }, [viewerElement, selectedMember]);

  const fetchClusterDetail = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/archaea/novel-folds/${clusterId}`);
      if (!response.ok) {
        if (response.status === 404) throw new Error('Cluster not found');
        throw new Error('Failed to fetch cluster');
      }

      const data = await response.json();
      setCluster(data.cluster);
      setMembers(data.members);
      setPhylumDist(data.phylum_distribution);
      setPfamSummary(data.pfam_summary || []);

      // Auto-select first member
      if (data.members.length > 0) {
        setSelectedMember(data.members[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load cluster');
    } finally {
      setLoading(false);
    }
  };

  const plddtColor = (plddt: number) => {
    if (plddt >= 95) return 'text-blue-700';
    if (plddt >= 92) return 'text-cyan-700';
    return 'text-green-700';
  };

  const truncateId = (id: string, maxLen: number = 30) => {
    if (id.length <= maxLen) return id;
    return id.substring(0, maxLen) + '\u2026';
  };

  // Color palette for Pfam domain bars
  const pfamColors = [
    '#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6',
    '#EC4899', '#06B6D4', '#F97316',
  ];

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-gray-600">Loading cluster...</span>
      </div>
    );
  }

  if (error || !cluster) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg">
          {error || 'Cluster not found'}
        </div>
        <Link href="/archaea/novel-folds" className="mt-4 inline-block text-blue-600 hover:underline">
          &larr; Back to Novel Folds
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Header */}
      <div className="mb-6">
        <Link href="/archaea/novel-folds" className="text-blue-600 hover:underline text-sm mb-2 inline-block">
          &larr; Back to Novel Folds
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 font-mono">{cluster.cluster_id}</h1>
        <div className="flex items-center gap-4 mt-2">
          <span className="text-gray-600">{cluster.cluster_size} member{cluster.cluster_size !== 1 ? 's' : ''}</span>
          {cluster.cross_phylum ? (
            <span className="px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">Cross-phylum</span>
          ) : (
            <span className="px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-600">Single-phylum</span>
          )}
          <span className="text-gray-500">{cluster.phylum_count} phyla, {cluster.genome_count} genomes</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Stats, Phylum Distribution, Pfam */}
        <div className="space-y-6">
          {/* Cluster Stats */}
          <div className="bg-white rounded-lg shadow border">
            <div className="px-4 py-3 border-b bg-gray-50">
              <h2 className="font-medium text-gray-900">Cluster Statistics</h2>
            </div>
            <div className="p-4 space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-600">Members:</span>
                <span className="font-medium">{cluster.cluster_size}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Phyla:</span>
                <span className="font-medium">{cluster.phylum_count} distinct</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Genomes:</span>
                <span className="font-medium">{cluster.genome_count} distinct</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Length range:</span>
                <span className="font-medium">
                  {cluster.min_length === cluster.max_length
                    ? `${cluster.min_length} aa`
                    : `${cluster.min_length}\u2013${cluster.max_length} aa`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Avg pLDDT:</span>
                <span className={`font-medium ${plddtColor(cluster.avg_plddt)}`}>
                  {cluster.avg_plddt?.toFixed(1)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Pfam families:</span>
                <span className="font-medium">
                  {cluster.pfam_family_count}
                  {cluster.duf_count > 0 && (
                    <span className="text-orange-600 ml-1">({cluster.duf_count} DUF)</span>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Phylum Distribution */}
          <div className="bg-white rounded-lg shadow border">
            <div className="px-4 py-3 border-b bg-gray-50">
              <h2 className="font-medium text-gray-900">Phylum Distribution</h2>
            </div>
            <div className="p-4">
              {phylumDist.length === 0 ? (
                <p className="text-gray-500 text-sm">No taxonomy data</p>
              ) : (
                <div className="space-y-2">
                  {phylumDist.map((pd) => (
                    <div key={pd.phylum} className="flex items-center gap-2">
                      <div className="w-20 h-4 bg-gray-200 rounded overflow-hidden flex-shrink-0">
                        <div
                          className="h-full bg-green-500"
                          style={{ width: `${(pd.count / cluster.cluster_size) * 100}%` }}
                        />
                      </div>
                      <span className="text-sm truncate" title={pd.phylum}>{pd.phylum}</span>
                      <span className="text-gray-500 text-sm">({pd.count})</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Pfam Summary */}
          {pfamSummary.length > 0 && (
            <div className="bg-white rounded-lg shadow border">
              <div className="px-4 py-3 border-b bg-gray-50">
                <h2 className="font-medium text-gray-900">Pfam Families</h2>
              </div>
              <div className="p-4">
                <div className="space-y-3">
                  {pfamSummary.map((pf) => (
                    <div key={pf.pfam_acc} className="text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-medium font-mono">{pf.pfam_name}</span>
                        {pf.is_duf && (
                          <span className="px-1.5 py-0.5 rounded text-xs bg-orange-100 text-orange-700">DUF</span>
                        )}
                        <span className="text-gray-500">({pf.hit_count} hit{pf.hit_count !== 1 ? 's' : ''})</span>
                      </div>
                      <div className="text-gray-500 text-xs mt-0.5">
                        {pf.pfam_acc} &mdash; {pf.description}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Middle Column: Structure Viewer */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow border overflow-hidden">
            <div className="px-4 py-3 border-b bg-gray-50">
              <h2 className="font-medium text-gray-900 truncate">
                Structure: {selectedMember ? truncateId(selectedMember.protein_id) : 'Select a member'}
              </h2>
            </div>
            <div className="relative">
              <div
                ref={viewerRef}
                style={{ width: '100%', height: '400px', position: 'relative' }}
              />
              {structureLoading && (
                <div className="absolute inset-0 bg-gray-100 flex items-center justify-center">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-3"></div>
                    <div className="text-gray-600">Loading structure...</div>
                  </div>
                </div>
              )}
              {!selectedMember && !structureLoading && (
                <div className="absolute inset-0 bg-gray-100 flex items-center justify-center">
                  <div className="text-gray-500">Select a member to view structure</div>
                </div>
              )}
              {structureError && !structureLoading && (
                <div className="absolute inset-0 bg-red-50 flex items-center justify-center">
                  <div className="text-center text-red-600">
                    <div className="mb-2">{structureError}</div>
                    <div className="text-sm text-gray-500">{selectedMember?.protein_id}</div>
                  </div>
                </div>
              )}
            </div>
            {selectedMember && (
              <div className="p-3 border-t bg-gray-50">
                <div className="flex justify-between text-sm">
                  <span>pLDDT: {selectedMember.mean_plddt?.toFixed(1)}</span>
                  <span>{selectedMember.seq_length} aa</span>
                  <span className="text-gray-500">{selectedMember.phylum}</span>
                </div>
                {/* Pfam annotation bar */}
                {selectedMember.pfam_hits.length > 0 && (
                  <div className="mt-2">
                    <div className="text-xs text-gray-500 mb-1">Pfam domains:</div>
                    <div className="relative h-4 bg-gray-200 rounded overflow-hidden">
                      {selectedMember.pfam_hits.map((hit, idx) => {
                        const left = (hit.ali_from / selectedMember!.seq_length) * 100;
                        const width = ((hit.ali_to - hit.ali_from) / selectedMember!.seq_length) * 100;
                        return (
                          <div
                            key={idx}
                            className="absolute h-full"
                            style={{
                              left: `${left}%`,
                              width: `${width}%`,
                              backgroundColor: pfamColors[idx % pfamColors.length],
                              opacity: 0.8,
                            }}
                            title={`${hit.pfam_name} (${hit.ali_from}-${hit.ali_to})`}
                          />
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {selectedMember.pfam_hits.map((hit, idx) => (
                        <span key={idx} className="text-xs flex items-center gap-1">
                          <span
                            className="inline-block w-2 h-2 rounded-full"
                            style={{ backgroundColor: pfamColors[idx % pfamColors.length] }}
                          />
                          {hit.pfam_name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* pLDDT color legend */}
          <div className="bg-white rounded-lg shadow border p-3">
            <div className="text-xs text-gray-500 mb-1">pLDDT coloring:</div>
            <div className="flex gap-3 text-xs">
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded" style={{ backgroundColor: '#1E88E5' }}></span>
                &ge; 90
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded" style={{ backgroundColor: '#00ACC1' }}></span>
                70&ndash;90
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded" style={{ backgroundColor: '#FDD835' }}></span>
                50&ndash;70
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded" style={{ backgroundColor: '#FF7043' }}></span>
                &lt; 50
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Members Table */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow border overflow-hidden">
            <div className="px-4 py-3 border-b bg-gray-50">
              <h2 className="font-medium text-gray-900">Members ({members.length})</h2>
            </div>
            <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Protein</th>
                    <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">pLDDT</th>
                    <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">Length</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Phylum</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Pfam</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {members.map((member) => (
                    <tr
                      key={member.protein_id}
                      className={`cursor-pointer hover:bg-gray-50 ${
                        selectedMember?.protein_id === member.protein_id ? 'bg-blue-50' : ''
                      }`}
                      onClick={() => setSelectedMember(member)}
                    >
                      <td className="px-3 py-2">
                        <div className="font-mono text-xs truncate max-w-[140px]" title={member.protein_id}>
                          {truncateId(member.protein_id, 20)}
                        </div>
                      </td>
                      <td className={`px-3 py-2 text-right font-medium ${plddtColor(member.mean_plddt)}`}>
                        {member.mean_plddt?.toFixed(1)}
                      </td>
                      <td className="px-3 py-2 text-right text-gray-600">
                        {member.seq_length}
                      </td>
                      <td className="px-3 py-2">
                        <span className="text-xs truncate max-w-[100px] inline-block" title={member.phylum}>
                          {member.phylum.length > 12 ? member.phylum.substring(0, 12) + '\u2026' : member.phylum}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {member.pfam_hits.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {member.pfam_hits.map((hit, idx) => (
                              <span
                                key={idx}
                                className={`px-1.5 py-0.5 rounded text-xs ${
                                  hit.pfam_name.startsWith('DUF') || hit.pfam_name.startsWith('UPF')
                                    ? 'bg-orange-100 text-orange-700'
                                    : 'bg-blue-100 text-blue-700'
                                }`}
                                title={hit.pfam_description}
                              >
                                {hit.pfam_name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
