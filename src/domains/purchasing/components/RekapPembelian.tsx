"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { Filter, Search } from 'lucide-react';
import DateFilter from '@/shared/components/DateFilter';
import { toDateRange } from '@/domains/inventory/date';
import Pagination from '@/shared/components/Pagination';
import { useApiData } from '@/shared/lib/use-api-data';
import { usePage } from '@/shared/lib/use-page';
import { formatTanggal } from '@/domains/ppic/data/dokubah';
import { fetchPermintaanList, type StatusPermintaan } from '@/domains/ppic/data/pembelian';
import { lihatPermintaanPath } from '@/domains/purchasing/data/pembelian';
import { listPurchaseOrders } from '@/domains/purchasing/api';
import type { PurchaseOrder } from '@/domains/purchasing/types';
import { fetchAllPages } from '@/shared/lib/fetch-all';
import { mapConcurrent } from '@/shared/lib/map-concurrent';
import StatusBadge, { type BadgeTone } from '@/shared/components/StatusBadge';
import type { ApprovalStatus } from '@/domains/ppic/types';

const STATUS_TONE: Record<ApprovalStatus, BadgeTone> = {
  pending: 'amber',
  approved: 'green',
  rejected: 'red',
  revision_requested: 'blue',
  cancelled: 'gray',
};

export default function RekapPembelian() {
  return <RekapPembelianReport showKedatangan splitRequestColumns showFilters />;
}

// Label seperti yang tampil di kolom Status.
const STATUS_OPTIONS: StatusPermintaan[] = ['Belum Disetujui', 'Menunggu PPIC', 'Menunggu Purchasing', 'Disetujui', 'Perlu Revisi', 'Ditolak', 'Dibatalkan'];
const KEDATANGAN_OPTIONS = ['Belum dipesan', 'Belum datang semua', 'Sudah datang semua'];
const selectClass = 'px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 bg-white';

// Kedatangan dihitung dari status PO: semua PO aktif harus RECEIVED.
function kedatangan(pos: PurchaseOrder[] | undefined) {
  if (!pos) return { label: '-', tone: 'gray' as BadgeTone };
  const aktif = pos.filter((po) => po.status !== 'CANCELLED');
  if (aktif.length === 0) return { label: 'Belum dipesan', tone: 'gray' as BadgeTone };
  return aktif.every((po) => po.status === 'RECEIVED')
    ? { label: 'Sudah datang semua', tone: 'green' as BadgeTone }
    : { label: 'Belum datang semua', tone: 'amber' as BadgeTone };
}

export function RekapPembelianReport({
  lihatPath = lihatPermintaanPath,
  showKedatangan = false,
  splitRequestColumns = false,
  showFilters = false,
}: {
  lihatPath?: (id: number | string) => string;
  showKedatangan?: boolean;
  splitRequestColumns?: boolean;
  showFilters?: boolean;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [arrivalFilter, setArrivalFilter] = useState('');
  const range = toDateRange(day, month, year);
  const activeCount = [day, month, year, statusFilter, arrivalFilter].filter(Boolean).length;
  const search = searchQuery.trim();
  const filterKey = JSON.stringify([search, range, statusFilter, arrivalFilter]);
  const [page, setPage] = usePage(filterKey);
  // API tidak bisa menyaring kedatangan, dan status mentahnya beda dengan label tampilan,
  // jadi kedua filter itu memuat semua permintaan lalu disaring di sini.
  // shortcut: semua halaman dimuat; pindahkan ke query API bila datanya sudah ribuan.
  const localFilter = Boolean(statusFilter || arrivalFilter);
  const { data: result, loading, error } = useApiData(
    async () => {
      if (!localFilter) return fetchPermintaanList({ page, search, ...range });
      let rows = await fetchAllPages((p, pageSize) => fetchPermintaanList({ page: p, pageSize, search, ...range }));
      if (statusFilter) rows = rows.filter((item) => item.status === statusFilter);
      if (arrivalFilter) {
        const pos = await fetchAllPages((p, pageSize) => listPurchaseOrders({ page: p, pageSize }));
        rows = rows.filter((item) => kedatangan(pos.filter((po) => po.approvalRequestId === item.id)).label === arrivalFilter);
      }
      return { rows, total: rows.length };
    },
    `${filterKey}|${localFilter ? 'all' : page}`,
    'Gagal memuat rekap pembelian.',
  );
  const total = result?.total ?? 0;
  const filteredData = (localFilter ? result?.rows.slice((page - 1) * 20, page * 20) : result?.rows) ?? [];
  const columnCount = 5 + Number(showKedatangan) + Number(splitRequestColumns);

  const idKey = filteredData.map((item) => item.id).join(',');
  const { data: kedatanganMap } = useApiData(
    async () => {
      if (!showKedatangan || filteredData.length === 0) return new Map<number, PurchaseOrder[]>();
      const entries = await mapConcurrent(filteredData, 4, async (item) => {
        const pos = await fetchAllPages((p, pageSize) => listPurchaseOrders({ page: p, pageSize, approvalRequestId: item.id }));
        return [item.id, pos] as const;
      });
      return new Map(entries);
    },
    showKedatangan ? `${filterKey}|${page}|${idKey}` : 'off',
    'Gagal memuat status kedatangan.',
  );

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900 mb-1 uppercase">DAFTAR PERMINTAAN PEMBELIAN</h1>
        <p className="text-gray-500 text-sm">Kelola pengajuan permintaan pembelian barang.</p>
      </div>

      <div className="w-full bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        {/* Pencarian */}
        <div className="relative w-full max-w-md mb-6">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            maxLength={100}
            placeholder="Cari"
            aria-label="Cari pembelian"
            className="w-full pl-3 pr-10 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-colors"
          />
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-800 pointer-events-none" />
        </div>

        {showFilters && (
          <div className="mb-4">
            <button
              type="button"
              onClick={() => setShowFilter((v) => !v)}
              aria-expanded={showFilter}
              className={`flex items-center gap-2 px-3 py-2 border rounded-lg text-sm font-medium ${showFilter || activeCount > 0 ? 'bg-orange-50 border-orange-300 text-orange-700' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}
            >
              <Filter className="w-4 h-4" />
              <span>Filter{activeCount > 0 ? ` (${activeCount})` : ''}</span>
            </button>
            {showFilter && <>
              <DateFilter
                day={day}
                month={month}
                year={year}
                onDayChange={setDay}
                onMonthChange={setMonth}
                onYearChange={setYear}
                onReset={() => { setDay(''); setMonth(''); setYear(''); setStatusFilter(''); setArrivalFilter(''); }}
              />
              <div className="mt-3 flex flex-wrap gap-3">
                <select aria-label="Filter status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectClass}>
                  <option value="">Semua status</option>
                  {STATUS_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
                <select aria-label="Filter kedatangan" value={arrivalFilter} onChange={(e) => setArrivalFilter(e.target.value)} className={selectClass}>
                  <option value="">Semua kedatangan</option>
                  {KEDATANGAN_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            </>}
          </div>
        )}

        {/* Tabel */}
        <div className="overflow-x-auto">
          <table className={`w-full ${splitRequestColumns ? 'min-w-[80rem]' : showKedatangan ? 'min-w-[60rem]' : 'min-w-[52rem]'} table-fixed text-left text-sm whitespace-nowrap`}>
            <colgroup>
              <col className="w-16" />
              <col className={splitRequestColumns ? 'w-[12%]' : 'w-[20%]'} />
              {splitRequestColumns && <col className="w-[12%]" />}
              <col className={splitRequestColumns ? 'w-[24%]' : 'w-[26%]'} />
              <col className={splitRequestColumns ? 'w-[14%]' : 'w-[26%]'} />
              {showKedatangan && <col className={splitRequestColumns ? 'w-[18%]' : 'w-[16%]'} />}
              <col />
            </colgroup>
            <thead className="bg-gray-50/80 text-gray-600 font-semibold border-b border-gray-100">
              <tr>
                <th scope="col" className="px-6 py-4 w-16 text-center">No</th>
                <th scope="col" className="px-6 py-4">Tanggal</th>
                {splitRequestColumns && <th scope="col" className="px-6 py-4 whitespace-normal">Divisi Pengajuan</th>}
                <th scope="col" className="px-6 py-4">{splitRequestColumns ? 'Detail Barang' : 'Permintaan'}</th>
                <th scope="col" className="px-6 py-4">Status</th>
                {showKedatangan && <th scope="col" className="px-6 py-4">Kedatangan</th>}
                <th scope="col" className="px-6 py-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredData.map((item, index) => (
                <tr key={item.id} className="hover:bg-[#FF8A00]/5 transition-colors">
                  <td className="px-6 py-4 text-gray-500 text-center font-medium">{(page - 1) * 20 + index + 1}.</td>
                  <td className="px-6 py-4 text-gray-500 font-bold">{formatTanggal(item.tanggal)}</td>
                  {splitRequestColumns && <td className="px-6 py-4 text-gray-700 whitespace-normal break-words">{item.bagian.trim() || '-'}</td>}
                  <td className="px-6 py-4 text-gray-700 whitespace-normal break-words">{splitRequestColumns ? <>
                    <p className="mb-1 text-xs text-gray-500">{item.barang.length} barang</p>
                    <ul className="space-y-1">{item.barang.map((barang, i) => <li key={i}>{`${barang.namaBarang || '-'} — ${barang.qty ?? '-'} ${barang.satuan || '-'}`}</li>)}</ul>
                    {item.catatan && <p className="mt-1 text-xs text-gray-500">{item.catatan}</p>}
                  </> : item.permintaan}</td>
                  <td className="px-6 py-4">
                    <StatusBadge tone={STATUS_TONE[item.statusApi]}>{item.status}</StatusBadge>
                  </td>
                  {showKedatangan && (() => {
                    const status = kedatangan(kedatanganMap?.get(item.id));
                    return <td className="px-6 py-4"><StatusBadge tone={status.tone}>{status.label}</StatusBadge></td>;
                  })()}
                  <td className="px-6 py-4">
                    <Link
                      href={lihatPath(item.id)}
                      className="inline-block px-3 py-1 bg-[#FF8A00] text-white text-xs font-semibold rounded-md hover:bg-orange-600 transition-colors"
                    >
                      Lihat Permintaan
                    </Link>
                  </td>
                </tr>
              ))}
              {(loading || error) && (
                <tr>
                  <td colSpan={columnCount} className={`px-6 py-10 text-center ${error ? 'text-red-500' : 'text-gray-400 italic'}`}>
                    {error || 'Memuat data...'}
                  </td>
                </tr>
              )}
              {!loading && !error && filteredData.length === 0 && (
                <tr>
                  <td colSpan={columnCount} className="px-6 py-10 text-center text-gray-400 italic">
                    Data tidak ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={20} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
