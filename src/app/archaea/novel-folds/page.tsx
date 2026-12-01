'use client';

/**
 * Novel Archaeal Fold Clusters List
 *
 * Lists ~130 novel fold clusters: well-folded archaeal proteins (pLDDT >= 90)
 * with zero detectable ECOD/PDB homologs, clustered by foldseek structural comparison.
 */

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';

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

interface Summary {
  total_clusters: number;
  multi_member: number;
  singletons: number;
  cross_phylum: number;
  total_proteins: number;
}

interface ApiResponse {
  clusters: NovelFoldCluster[];
  total: number;
  limit: number;
  offset: number;
  summary: Summary;
}

const PAGE_SIZE = 50;

export default function NovelFoldsPage() {
  const [clusters, setClusters] = useState<NovelFoldCluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null);

  // Pagination
  const [page, setPage] = useState(1);

  // Filters
  const [minSize, setMinSize] = useState(1);
  const [crossPhylum, setCrossPhylum] = useState('all');
  const [phylumFilter, setPhylumFilter] = useState('');
  const [sortBy, setSortBy] = useState('cluster_size');
  const [sortOrder, setSortOrder] = useState('desc');

  const fetchClusters = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        sort_by: sortBy,
        sort_order: sortOrder,
        min_size: String(minSize),
        cross_phylum: crossPhylum,
        limit: String(PAGE_SIZE),
        offset: String((page - 1) * PAGE_SIZE),
      });

      if (phylumFilter) {
        params.set('phylum', phylumFilter);
      }

      const response = await fetch(`/api/archaea/novel-folds?${params}`);
      if (!response.ok) throw new Error('Failed to fetch clusters');

      const data: ApiResponse = await response.json();
      setClusters(data.clusters);
      setTotal(data.total);
      setSummary(data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load clusters');
    } finally {
      setLoading(false);
    }
  }, [sortBy, sortOrder, minSize, crossPhylum, phylumFilter, page]);

  useEffect(() => {
    fetchClusters();
  }, [fetchClusters]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [minSize, crossPhylum, phylumFilter, sortBy, sortOrder]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const handleSortClick = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('desc');
    }
  };

  const SortIcon = ({ column }: { column: string }) => {
    if (sortBy !== column) return <span className="text-gray-300 ml-1">&#8597;</span>;
    return <span className="ml-1">{sortOrder === 'asc' ? '\u2191' : '\u2193'}</span>;
  };

  const plddtColor = (plddt: number) => {
    if (plddt >= 95) return 'text-blue-700';
    if (plddt >= 92) return 'text-cyan-700';
    return 'text-green-700';
  };

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Header */}
      <div className="mb-6">
        <Link href="/archaea" className="text-blue-600 hover:underline text-sm mb-2 inline-block">
          &larr; Archaea Dashboard
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">Novel Archaeal Folds</h1>
        <p className="text-gray-600 mt-1">
          Well-folded archaeal proteins (pLDDT &ge; 90) with no detectable ECOD/PDB homologs
        </p>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow border p-4">
            <div className="text-2xl font-bold text-gray-900">{summary.total_clusters}</div>
            <div className="text-sm text-gray-500">Total Clusters</div>
          </div>
          <div className="bg-purple-50 rounded-lg shadow border p-4">
            <div className="text-2xl font-bold text-purple-700">{summary.multi_member}</div>
            <div className="text-sm text-purple-600">Multi-member</div>
          </div>
          <div className="bg-gray-50 rounded-lg shadow border p-4">
            <div className="text-2xl font-bold text-gray-700">{summary.singletons}</div>
            <div className="text-sm text-gray-500">Singletons</div>
          </div>
          <div className="bg-green-50 rounded-lg shadow border p-4">
            <div className="text-2xl font-bold text-green-700">{summary.cross_phylum}</div>
            <div className="text-sm text-green-600">Cross-phylum</div>
          </div>
          <div className="bg-blue-50 rounded-lg shadow border p-4">
            <div className="text-2xl font-bold text-blue-700">{summary.total_proteins}</div>
            <div className="text-sm text-blue-600">Total Proteins</div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-lg shadow border p-4 mb-6">
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Min Size</label>
            <select
              value={minSize}
              onChange={(e) => setMinSize(parseInt(e.target.value))}
              className="border border-gray-300 rounded px-3 py-1.5"
            >
              <option value="1">&ge; 1 (all)</option>
              <option value="2">&ge; 2</option>
              <option value="5">&ge; 5</option>
              <option value="10">&ge; 10</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Cross-phylum</label>
            <select
              value={crossPhylum}
              onChange={(e) => setCrossPhylum(e.target.value)}
              className="border border-gray-300 rounded px-3 py-1.5"
            >
              <option value="all">All</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phylum</label>
            <select
              value={phylumFilter}
              onChange={(e) => setPhylumFilter(e.target.value)}
              className="border border-gray-300 rounded px-3 py-1.5"
            >
              <option value="">All phyla</option>
              <option value="Asgardarchaeota">Asgardarchaeota</option>
              <option value="Thermoplasmatota">Thermoplasmatota</option>
              <option value="Halobacteriota">Halobacteriota</option>
              <option value="Korarchaeota">Korarchaeota</option>
              <option value="Hydrothermarchaeota">Hydrothermarchaeota</option>
              <option value="Hadarchaeota">Hadarchaeota</option>
              <option value="Aenigmatarchaeota">Aenigmatarchaeota</option>
              <option value="Thermoproteota">Thermoproteota</option>
              <option value="JACRDV01">JACRDV01</option>
              <option value="B1Sed10-29">B1Sed10-29</option>
            </select>
          </div>
          <div className="flex-1" />
          <div className="text-sm text-gray-500">
            Showing {clusters.length} of {total} clusters
          </div>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg mb-6">
          {error}
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-3 text-gray-600">Loading clusters...</span>
        </div>
      )}

      {/* Clusters Table */}
      {!loading && !error && (
        <div className="bg-white rounded-lg shadow border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th
                    className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSortClick('cluster_id')}
                  >
                    Cluster <SortIcon column="cluster_id" />
                  </th>
                  <th
                    className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSortClick('cluster_size')}
                  >
                    Size <SortIcon column="cluster_size" />
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                    Cross-phylum
                  </th>
                  <th
                    className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSortClick('phylum_count')}
                  >
                    Phyla <SortIcon column="phylum_count" />
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Length
                  </th>
                  <th
                    className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSortClick('avg_plddt')}
                  >
                    Avg pLDDT <SortIcon column="avg_plddt" />
                  </th>
                  <th
                    className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSortClick('pfam_family_count')}
                  >
                    Pfam <SortIcon column="pfam_family_count" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {clusters.map((cluster) => (
                  <tr key={cluster.cluster_id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <Link
                        href={`/archaea/novel-folds/${cluster.cluster_id}`}
                        className="text-blue-600 hover:underline font-mono"
                      >
                        {cluster.cluster_id}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right font-medium">{cluster.cluster_size}</td>
                    <td className="px-4 py-3 text-center">
                      {cluster.cross_phylum ? (
                        <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">Yes</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">No</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span title={cluster.phyla}>{cluster.phylum_count}</span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {cluster.min_length === cluster.max_length
                        ? `${cluster.min_length} aa`
                        : `${cluster.min_length}\u2013${cluster.max_length} aa`}
                    </td>
                    <td className={`px-4 py-3 text-right font-medium ${plddtColor(cluster.avg_plddt)}`}>
                      {cluster.avg_plddt?.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm">
                      {cluster.pfam_family_count > 0 ? (
                        <span title={cluster.pfam_families || ''}>
                          {cluster.pfam_family_count}
                          {cluster.duf_count > 0 && (
                            <span className="text-orange-600 ml-1">({cluster.duf_count} DUF)</span>
                          )}
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {clusters.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              No clusters found matching your filters
            </div>
          )}
        </div>
      )}

      {/* Pagination */}
      {!loading && !error && totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <div className="text-sm text-gray-600">
            Page {page} of {totalPages}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(1)}
              disabled={page === 1}
              className="px-3 py-1.5 border rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              First
            </button>
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1.5 border rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Previous
            </button>
            <span className="px-3 py-1.5 text-sm">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-3 py-1.5 border rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Next
            </button>
            <button
              onClick={() => setPage(totalPages)}
              disabled={page === totalPages}
              className="px-3 py-1.5 border rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Last
            </button>
          </div>
        </div>
      )}

      {/* Info Box */}
      <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="font-medium text-blue-800 mb-2">About Novel Archaeal Folds</h3>
        <div className="text-sm text-blue-700 space-y-2">
          <p>
            These 301 proteins have <strong>zero detectable homologs</strong> in ECOD or PDB by any method
            (hhsearch, foldseek, DALI). All have mean pLDDT &ge; 90, confirming well-folded structures.
          </p>
          <p>
            Foldseek all-vs-all comparison groups them into ~130 structural clusters.
            <strong> 79% of multi-member clusters span multiple archaeal phyla</strong>,
            indicating ancient, widely-conserved folds absent from current structural databases.
          </p>
        </div>
      </div>
    </div>
  );
}
