"use client";

import { escapeHtml } from '@/shared/lib/escape-html';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, ChevronDown } from 'lucide-react';
import { getStatusBadge, STATUS_OPTIONS } from '@/domains/ppic/components/Dokubah';
import { formatRupiah, type StatusDokubah } from '@/domains/ppic/data/dokubah';
import { listDokubahRows, STATUS_TO_UI, statusToApi } from '@/domains/ppic/api';
import Pagination from '@/shared/components/Pagination';
import { useApiData } from '@/shared/lib/use-api-data';
import { ExportExcellButton, PrintPdfButton } from '@/shared/components/Tombol';
import { cetakHtml } from '@/shared/lib/print-html';
import { useSelection } from '@/shared/lib/use-selection';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import SelectionBanner from '@/shared/components/SelectionBanner';

const cellClass = 'px-4 py-3 border-b border-r border-gray-300';
const cardClass = 'bg-white rounded-sm border border-gray-100 shadow-md p-6 min-h-32';
const labelClass = 'shrink-0 text-sm font-medium text-gray-800';
const fieldClass = 'w-full pl-3 pr-9 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-colors';
const checkboxClass = 'w-4 h-4 accent-[#FF8A00] cursor-pointer disabled:cursor-not-allowed';

type Props = {
  detailPath: (id: number) => string;
  // PPIC shows Anggaran / Realisasi / Sisa Anggaran; Gudang shows only SPK, client and status.
  showAnggaran?: boolean;
  // Gudang: header kolom bisa diurutkan.
  sortable?: boolean;
};

export default function RekapDokubahView({ detailPath, showAnggaran = false, sortable = false }: Props) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<StatusDokubah | ''>('');
  const [filterDari, setFilterDari] = useState('');
  const [filterSampai, setFilterSampai] = useState('');

  const filters = {
    search: searchQuery.trim() || undefined,
    status: filterStatus ? statusToApi(filterStatus) : undefined,
    startDate: filterDari || undefined,
    endDate: filterSampai || undefined,
  };
  const { sort, toggle, params: sortParams } = useSort();
  const sortQuery = sortable ? sortParams : {};
  const filterKey = JSON.stringify({ ...filters, ...sortQuery });
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (next: number) => setPageState({ key: filterKey, page: next });
  // The list rows already carry the rupiah realisation, so no per-row detail calls.
  const { data: result, loading, error } = useApiData(
    () => listDokubahRows({ ...filters, ...sortQuery, page, pageSize: 20 }),
    `${filterKey}|${page}`,
    'Gagal memuat rekap Dokubah.',
  );
  const total = result?.total ?? 0;
  const summary = result?.summary;
  const filteredData = (result?.rows ?? []).map((row) => ({
    ...row,
    status: STATUS_TO_UI[row.status],
    realisasi: row.totalRealisasiNilai,
    sisa: row.totalAnggaran - row.totalRealisasiNilai,
  }));

  // Ringkasan dari API, dihitung atas semua SPK yang cocok dengan filter (bukan hanya halaman ini)
  const totalSpkAktif = summary?.totalApproved ?? 0;
  const totalSpkOverbudget = summary?.overbudgetCount ?? 0;
  // Satuan bahan berbeda-beda, jadi pemakaian material dibandingkan dalam nilai rupiah
  const nilaiKuota = summary?.nilaiKuota ?? 0;
  const nilaiRealisasi = summary?.nilaiRealisasi ?? 0;
  const persenMaterial = nilaiKuota === 0 ? 0 : Math.round((nilaiRealisasi / nilaiKuota) * 100);

  // Pilihan bertahan lintas pencarian/filter/urutan; hilang saat layar ditutup.
  const selection = useSelection<(typeof filteredData)[number]>();
  // Export/cetak memakai seluruh baris terpilih, termasuk yang sedang tidak tampak.
  const checkedRows = selection.rows;
  const allChecked = selection.allSelected(filteredData);

  // Export & cetak pakai baris yang dicentang; kalau tidak ada yang dicentang, semua baris di halaman ini
  const rowsToExport = checkedRows.length > 0 ? checkedRows : filteredData;

  const toggleAll = () => selection.toggleMany(filteredData);

  const handleExportExcel = async () => {
    const XLSX = await import('xlsx');
    const rows = rowsToExport.map((item, index) => ({
      'No.': index + 1,
      'No. SPK': item.noSpk,
      'Klien & Proyek': item.client,
      ...(showAnggaran ? { 'Anggaran': item.totalAnggaran, 'Realisasi': item.realisasi, 'Sisa Anggaran': item.sisa } : {}),
      'Status': item.status,
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Rekap Dokubah');
    XLSX.writeFile(book, 'Rekap_Dokubah_PPIC.xlsx');
  };

  // Buka jendela berisi tabel saja lalu panggil dialog print (pilih "Save as PDF")
  const handlePrintPdf = async () => {
    const bodyRows = rowsToExport.map((item, index) => `
      <tr>
        <td class="center">${index + 1}</td>
        <td>${escapeHtml(item.noSpk)}</td>
        <td>${escapeHtml(item.client)}</td>
        ${showAnggaran ? `<td class="right">${formatRupiah(item.totalAnggaran)}</td>
        <td class="right">${formatRupiah(item.realisasi)}</td>
        <td class="right">${formatRupiah(item.sisa)}</td>` : ''}
        <td>${escapeHtml(item.status)}</td>
      </tr>`).join('');
    const html = `<!doctype html>
      <html>
        <head>
          <title>Rekap Dokubah PPIC</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
            h1 { font-size: 18px; margin: 0 0 16px; }
            table { width: calc(100% - 2mm); border-collapse: collapse; font-size: 12px; }
            th, td { border: 1px solid #999; padding: 6px 8px; text-align: left; }
            th { background: #eee; }
            .center { text-align: center; }
            .right { text-align: right; }
          </style>
        </head>
        <body>
          <h1>Rekapitulasi Dokubah per SPK</h1>${checkedRows.length === 0 && total > filteredData.length ? `<p>Halaman ini (${filteredData.length} dari ${total} data)</p>` : ''}
          <table>
            <thead>
              <tr><th class="center">No.</th><th>No. SPK</th><th>Klien &amp; Proyek</th>${showAnggaran ? '<th>Anggaran</th><th>Realisasi</th><th>Sisa Anggaran</th>' : ''}<th>Status</th></tr>
            </thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </body>
      </html>`;
    try {
      await cetakHtml(html, 'rekap dokubah');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mencetak PDF.');
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-xl font-extrabold text-black tracking-wide uppercase">REKAP DOKUBAH</h1>
      </div>

      {/* Kontainer konten */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        {/* Ringkasan */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          <div className={cardClass}>
            <h2 className="text-lg font-bold text-gray-900 mb-3">Total SPK Aktif</h2>
            <p className="text-base font-bold text-gray-900">{totalSpkAktif} Proyek</p>
          </div>
          <div className={cardClass}>
            <h2 className="text-lg font-bold text-gray-900 mb-3">Penggunaan Material Total</h2>
            <p className="text-base font-bold text-gray-900">{persenMaterial} % dari total material</p>
          </div>
          <div className={cardClass}>
            <h2 className="text-lg font-bold text-gray-900 mb-3">Peringatan SPK Overbudget</h2>
            <p className={`text-base font-bold ${totalSpkOverbudget > 0 ? 'text-red-600' : 'text-gray-900'}`}>{totalSpkOverbudget} Proyek</p>
          </div>
        </div>

        {/* Pencarian & filter */}
        <h2 className="text-base font-bold text-gray-900 mb-3">Cari Proyek</h2>
        <div className="grid grid-cols-1 md:grid-cols-[auto_auto] md:justify-start gap-x-16 gap-y-3 mb-8">
          <div className="flex items-center gap-2">
            <label htmlFor="rekap-status" className={`${labelClass} w-20`}>Status SPK</label>
            <span className="text-gray-800">:</span>
            <div className="relative w-56">
              <select
                id="rekap-status"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as StatusDokubah | '')}
                className={`${fieldClass} appearance-none cursor-pointer`}
              >
                <option value="">Semua Status</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={labelClass}>Periode</span>
            <span className="text-gray-800">:</span>
            <div className="flex items-center gap-2">
              <input type="date" aria-label="Periode dari" value={filterDari} onChange={(e) => setFilterDari(e.target.value)} className={`${fieldClass} pr-3`} />
              <span className="text-xs text-gray-500">s/d</span>
              <input type="date" aria-label="Periode sampai" value={filterSampai} onChange={(e) => setFilterSampai(e.target.value)} className={`${fieldClass} pr-3`} />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="rekap-cari" className={`${labelClass} w-20`}>Cari Data</label>
            <span className="text-gray-800">:</span>
            <div className="relative w-56">
              <input
                id="rekap-cari"
                type="text"
                value={searchQuery}
                maxLength={100}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="No. SPK atau klien"
                className={fieldClass}
              />
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-800 pointer-events-none" />
            </div>
          </div>
        </div>

        <SelectionBanner count={selection.size} onClear={selection.clear} className="mx-0 mt-0 mb-4" />

        {/* Tabel rekapitulasi */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <h2 className="text-base font-bold text-gray-900">Tabel Rekapitulasi Dokubah per SPK</h2>
          <div className="flex gap-2 items-end m-2 print:hidden">
              <ExportExcellButton onClick={handleExportExcel} disabled={loading || filteredData.length === 0} />
                <PrintPdfButton onClick={handlePrintPdf} disabled={loading || filteredData.length === 0} />
          </div>
        </div>
        <div className="overflow-x-auto border-t border-l border-gray-300 rounded-sm">
          <table className="w-full text-left text-sm whitespace-nowrap border-collapse">
            <thead className="bg-gray-100 text-gray-800 font-semibold text-xs">
              <tr>
                <th scope="col" className={`${cellClass} w-14`}>No.</th>
                {sortable ? (
                  <>
                    <SortableTh label="No. SPK" sortKey="noSpk" sort={sort} onSort={toggle} className={cellClass} />
                    <SortableTh label="Klien & Proyek" sortKey="client" sort={sort} onSort={toggle} className={cellClass} />
                  </>
                ) : (
                  <>
                    <th scope="col" className={cellClass}>No. SPK</th>
                    <th scope="col" className={cellClass}>Klien &amp; Proyek</th>
                  </>
                )}
                {showAnggaran && (
                  <>
                    <th scope="col" className={cellClass}>Anggaran</th>
                    <th scope="col" className={cellClass}>Realisasi</th>
                    <th scope="col" className={cellClass}>Sisa Anggaran</th>
                  </>
                )}
                {sortable
                  ? <SortableTh label="Status" sortKey="status" sort={sort} onSort={toggle} className={cellClass} />
                  : <th scope="col" className={cellClass}>Status</th>}
                <th scope="col" className={`${cellClass} w-24`}>
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span>Check</span>
                    <input
                      type="checkbox"
                      checked={allChecked}
                      onChange={toggleAll}
                      disabled={filteredData.length === 0}
                      aria-label="Centang semua"
                      className={checkboxClass}
                    />
                  </label>
                </th>
              </tr>
            </thead>
            <tbody className="text-gray-600">
              {filteredData.map((item, index) => (
                <tr
                  key={item.id}
                  onClick={() => router.push(detailPath(item.id))}
                  className={`cursor-pointer transition-colors ${selection.isSelected(item.id) ? 'bg-orange-50/60' : 'hover:bg-orange-50/20'}`}
                >
                  <td className={cellClass}>{(page - 1) * 20 + index + 1}</td>
                  <td className={`${cellClass} font-semibold text-gray-900`}>
                    {/* Link supaya baris tetap bisa dibuka lewat keyboard; klik di sel lain ditangani onClick baris */}
                    <Link href={detailPath(item.id)} onClick={(e) => e.stopPropagation()} className="hover:underline">
                      {item.noSpk}
                    </Link>
                  </td>
                  <td className={cellClass}>{item.client}</td>
                  {showAnggaran && (
                    <>
                      <td className={cellClass}>{formatRupiah(item.totalAnggaran)}</td>
                      <td className={cellClass}>{formatRupiah(item.realisasi)}</td>
                      <td className={`${cellClass} ${item.sisa < 0 ? 'text-red-600 font-semibold' : ''}`}>{formatRupiah(item.sisa)}</td>
                    </>
                  )}
                  <td className={cellClass}>{getStatusBadge(item.status)}</td>
                  {/* Sel centang tidak ikut membuka halaman detail */}
                  <td className={`${cellClass} text-right cursor-default`} onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selection.isSelected(item.id)}
                      onChange={() => selection.toggle(item)}
                      aria-label={`Centang ${item.noSpk}`}
                      className={`${checkboxClass} align-middle`}
                    />
                  </td>
                </tr>
              ))}
              {filteredData.length === 0 && (
                <tr>
                  <td colSpan={showAnggaran ? 8 : 5} className={`${cellClass} px-6 py-10 text-center text-gray-400 italic`}>
                    {loading ? 'Memuat data...' : error || 'Data tidak ditemukan.'}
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
