"use client";

import React, { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AlertCircle, AlertTriangle, Filter, FolderKanban, Inbox, Info, Loader2, Search, Wallet, X } from 'lucide-react';
import { formatRupiah } from '@/domains/ppic/data/dokubah';
import { toDateRange } from '@/domains/inventory/date';
import { SUMBER_DATA_NOTICE, loadRealisasiList, periodeLabel, type RealisasiListRow, type StatusRealisasi } from '@/domains/inventory/components/RealisasiSPK';
import { exportRealisasiExcel, printRealisasiPdf } from '@/domains/inventory/export/realisasi';
import { useApiData } from '@/shared/lib/use-api-data';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { usePage } from '@/shared/lib/use-page';
import Pagination from '@/shared/components/Pagination';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import DateFilter from '@/shared/components/DateFilter';
import { ExportExcellButton, PrintPdfButton } from '@/shared/components/Tombol';

const PAGE_SIZE = 20;
const cellClass = 'px-4 py-3';
const checkboxClass = 'w-4 h-4 accent-[#FF8A00] rounded cursor-pointer disabled:cursor-not-allowed';

const statusBadge = (s: StatusRealisasi | null) => s === null ? <span className="text-gray-400">-</span> : (
  <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${s === 'Untung' ? 'bg-green-100 text-green-700 border-green-200' : 'bg-red-100 text-red-700 border-red-200'}`}>
    {s}
  </span>
);

// Layar Gudang, PPIC, dan Purchasing: rincian dibuka di divisi sendiri.
export default function RealisasiSpk() {
  const pathname = usePathname();
  return <RealisasiSpkReport rowHref={(id) => `${pathname}/${encodeURIComponent(id)}`} />;
}

// rowHref: when given, rows are clickable and open the detail page.
export function RealisasiSpkReport({ rowHref }: { rowHref?: (id: string) => string }) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebouncedValue(searchQuery);
  const [showFilter, setShowFilter] = useState(false);
  const [filterDay, setFilterDay] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [selected, setSelected] = useState(() => new Map<string, RealisasiListRow>()); // lintas halaman
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const { sort, toggle, params: sortParams } = useSort();
  const activeCount = [filterDay, filterMonth, filterYear].filter(Boolean).length;
  const periode = periodeLabel(filterDay, filterMonth, filterYear);

  // Data diambil sekali per periode, lalu dicari, diurutkan, dan dipaginasi di sini (jumlah SPK kecil).
  const range = toDateRange(filterDay, filterMonth, filterYear);
  const { data: semua, loading, error } = useApiData(
    () => loadRealisasiList(range),
    `realisasi-outbound|${JSON.stringify(range)}`,
    'Gagal memuat realisasi Dokubah.',
  );
  const q = debouncedSearch.trim().toLowerCase();
  const filtered = (semua ?? [])
    .filter((r) => !q || r.noSpk.toLowerCase().includes(q) || r.client.toLowerCase().includes(q))
    .sort((a, b) => {
      if (!sort) return 0;
      const by = sort.by as 'noSpk' | 'client' | 'realisasi';
      const d = by === 'realisasi' ? a.realisasi - b.realisasi : a[by].localeCompare(b[by]);
      return sort.dir === 'asc' ? d : -d;
    });
  const total = filtered.length;
  const [page, setPage] = usePage(`${JSON.stringify(range)}|${q}|${sortParams.sortBy ?? ''}${sortParams.sortDir ?? ''}`);
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Ringkasan atas semua SPK yang cocok dengan pencarian dan filter, bukan hanya halaman ini
  const realisasiTotal = filtered.reduce((s, r) => s + r.realisasi, 0);

  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Map(prev);
      rows.forEach((r) => (allChecked ? next.delete(r.id) : next.set(r.id, r)));
      return next;
    });
  const toggleOne = (row: RealisasiListRow) =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(row.id)) next.delete(row.id);
      else next.set(row.id, row);
      return next;
    });

  // Ada yang dicentang: hanya itu. Tidak ada: semua SPK sesuai pencarian dan filter, dari semua halaman.
  const jalankan = async (aksi: (data: RealisasiListRow[]) => void | Promise<void>, gagalMessage = 'Gagal menyiapkan data export.') => {
    setExporting(true);
    setExportError('');
    try {
      await aksi(selected.size > 0 ? [...selected.values()] : filtered);
    } catch {
      setExportError(gagalMessage);
    } finally {
      setExporting(false);
    }
  };
  const handleExcel = () => jalankan((data) => exportRealisasiExcel(data, periode));
  const handlePdf = () => void jalankan((data) => printRealisasiPdf(data, periode), 'Gagal mencetak PDF.');

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10 space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-gray-900 uppercase">REALISASI SPK</h1>
        <p className="text-gray-500 text-sm mt-1">Ringkasan realisasi biaya dan pemakaian material per SPK.</p>
      </div>

      <div role="note" className="flex items-start gap-2.5 p-3.5 bg-amber-50/80 border border-amber-200/80 text-amber-800 text-sm rounded-xl">
        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p>{SUMBER_DATA_NOTICE}</p>
      </div>

      {/* Ringkasan global */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 border border-gray-100 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <FolderKanban className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Total SPK Aktif</h2>
            <p className="text-lg font-bold text-gray-900 mt-0.5 tabular-nums">{total.toLocaleString('id-ID')} Proyek</p>
            <p className="text-xs text-gray-400 mt-0.5">Sesuai filter yang aktif</p>
          </div>
        </div>

        <div className="bg-white p-5 border border-gray-100 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Anggaran vs Realisasi</h2>
            <p className="text-lg font-bold text-gray-900 mt-0.5 tabular-nums">{formatRupiah(realisasiTotal)}</p>
            <p className="text-xs text-gray-400 mt-0.5">Dari anggaran (belum tersedia)</p>
          </div>
        </div>

        <div className="bg-white p-5 border border-gray-100 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">SPK Rugi (Overbudget)</h2>
            <p className="text-lg font-bold text-gray-400 mt-0.5">-</p>
            <p className="text-xs text-gray-400 mt-0.5">Butuh anggaran dokubah</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="p-4 sm:p-5 border-b border-gray-100 bg-gray-50/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative w-full max-w-xs">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text" value={searchQuery} maxLength={100} onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari No. SPK atau klien..." aria-label="Cari SPK"
              className="block w-full pl-9 pr-8 py-2 border border-gray-200 rounded-xl bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FF8A00]/20 focus:border-[#FF8A00] text-sm transition-all shadow-xs"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selected.size > 0 && (
              <button type="button" onClick={() => setSelected(new Map())} className="text-xs font-semibold text-orange-600 bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-lg transition-colors">
                {selected.size} dicentang · Reset
              </button>
            )}
            <button
              type="button" onClick={() => setShowFilter((v) => !v)} aria-expanded={showFilter}
              className={`flex items-center gap-2 px-3 py-2 border rounded-lg transition-colors text-sm font-medium ${showFilter || activeCount > 0 ? 'bg-orange-50 border-orange-300 text-orange-700' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}
            >
              <Filter className="w-4 h-4" />
              <span>Filter{activeCount > 0 ? ` (${activeCount})` : ''}</span>
            </button>
            <ExportExcellButton onClick={handleExcel} disabled={exporting || loading || total === 0} />
            <PrintPdfButton onClick={handlePdf} disabled={exporting || loading || total === 0} />
          </div>
        </div>

        {showFilter && (
          <DateFilter
            day={filterDay} month={filterMonth} year={filterYear}
            onDayChange={setFilterDay} onMonthChange={setFilterMonth} onYearChange={setFilterYear}
            onReset={() => { setFilterDay(''); setFilterMonth(''); setFilterYear(''); }}
          />
        )}
        {exportError && (
          <div role="alert" className="mx-5 mt-4 p-3 bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{exportError}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap divide-y divide-gray-100">
            <thead className="bg-gray-50/95 text-xs font-semibold uppercase tracking-wider text-gray-500 border-b border-gray-100">
              <tr>
                <th scope="col" className={`${cellClass} text-center w-14`}>No</th>
                <SortableTh label="No. SPK" sortKey="noSpk" sort={sort} onSort={toggle} className={cellClass} />
                <SortableTh label="Klien & Proyek" sortKey="client" sort={sort} onSort={toggle} className={cellClass} />
                <th scope="col" className={`${cellClass} text-right`}>Anggaran</th>
                <SortableTh label="Realisasi" sortKey="realisasi" sort={sort} onSort={toggle} className={cellClass} align="right" />
                <th scope="col" className={`${cellClass} text-right`}>Sisa Anggaran</th>
                <th scope="col" className={`${cellClass} text-center`}>Status</th>
                <th scope="col" className={`${cellClass} text-center w-24`}>
                  <label className="inline-flex items-center justify-center gap-1.5 cursor-pointer">
                    <span>Check</span>
                    <input type="checkbox" checked={allChecked} onChange={toggleAll} disabled={rows.length === 0} aria-label="Centang semua" className={checkboxClass} />
                  </label>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white text-gray-600">
              {rows.map((r, i) => (
                <tr
                  key={r.id}
                  onClick={rowHref ? () => router.push(rowHref(r.id)) : undefined}
                  className={`${rowHref ? 'cursor-pointer' : ''} transition-colors ${selected.has(r.id) ? 'bg-orange-50/50' : 'hover:bg-blue-50/30'}`}
                >
                  <td className={`${cellClass} text-center text-gray-400 tabular-nums`}>{(page - 1) * PAGE_SIZE + i + 1}</td>
                  <td className={`${cellClass} font-mono font-semibold text-blue-600`}>{r.noSpk}</td>
                  <td className={`${cellClass} font-medium text-gray-900`}>{r.client}</td>
                  <td className={`${cellClass} text-right tabular-nums`}>{r.anggaran === null ? '-' : formatRupiah(r.anggaran)}</td>
                  <td className={`${cellClass} text-right font-semibold text-gray-900 tabular-nums`}>{formatRupiah(r.realisasi)}</td>
                  <td className={`${cellClass} text-right tabular-nums ${(r.sisa ?? 0) < 0 ? 'text-red-600 font-semibold' : ''}`}>{r.sisa === null ? '-' : formatRupiah(r.sisa)}</td>
                  <td className={`${cellClass} text-center`}>{statusBadge(r.status)}</td>
                  {/* Sel centang tidak ikut membuka rincian */}
                  <td className={`${cellClass} text-center cursor-default`} onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggleOne(r)} aria-label={`Centang ${r.noSpk}`} className={`${checkboxClass} align-middle`} />
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    {loading ? (
                      <div className="flex items-center justify-center gap-2.5 text-gray-500">
                        <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                        <span>Memuat data...</span>
                      </div>
                    ) : error ? (
                      <div className="flex flex-col items-center justify-center gap-2 text-red-500">
                        <AlertCircle className="w-6 h-6" />
                        <span className="font-semibold">{error}</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center">
                          <Inbox className="w-6 h-6" />
                        </div>
                        <p className="text-sm font-medium text-gray-700">Data tidak ditemukan.</p>
                        <p className="text-xs text-gray-400">Coba ubah filter tanggal atau kata kunci pencarian.</p>
                      </div>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}