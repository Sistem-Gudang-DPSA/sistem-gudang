"use client";

import React, { useState } from 'react';
import { useCan, useAuthUser } from '@/domains/auth/user-context';
import { Search, Plus, Calendar } from 'lucide-react';
import Link from 'next/link';
import { listApprovals } from '@/domains/ppic/api';
import { displayDate, toDateRange } from '@/domains/inventory/date';
import type { ApprovalRequest, ApprovalStatus } from '@/domains/ppic/types';
import { PURCHASING_STEP, permintaan_pembelian_path, statusTampilanPermintaan } from '@/domains/ppic/data/pembelian';
import { useApiData } from '@/shared/lib/use-api-data';
import Pagination from '@/shared/components/Pagination';
import ActionMenu from '@/shared/components/ActionMenu';
import ActionIcon from '@/shared/components/ActionIcon';
import BatalkanPermintaan from './BatalkanPermintaan';
import { cetakFormPermintaanPembelian } from '@/domains/ppic/print-permintaan-pembelian';
import { gudang_permintaan_pembelian_path } from '@/domains/inventory/permintaan-pembelian';
import { usePoPermintaan } from '@/domains/purchasing/use-po-permintaan';

const STATUS_LABEL: Record<ApprovalStatus, { label: string; cls: string }> = {
  pending: { label: 'Menunggu', cls: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  approved: { label: 'Disetujui', cls: 'bg-green-100 text-green-800 border-green-200' },
  rejected: { label: 'Ditolak', cls: 'bg-red-100 text-red-800 border-red-200' },
  revision_requested: { label: 'Perlu Revisi', cls: 'bg-orange-100 text-orange-800 border-orange-200' },
  cancelled: { label: 'Dibatalkan', cls: 'bg-gray-100 text-gray-600 border-gray-200' },
};

const purchaseLabel = (request: ApprovalRequest) => request.purchaseStatus === 'PURCHASED' ? 'Sudah dibeli' : request.purchaseStatus === 'PARTIALLY_PURCHASED' ? 'Sebagian dibeli' : request.purchaseStatus === 'NOT_PURCHASED' ? 'Belum dibeli' : 'Status belum tersedia';

// Satu status untuk kolom Status Permintaan: progres pembelian dipakai setelah disetujui.
const statusPermintaan = (request: ApprovalRequest) => {
  const status = statusTampilanPermintaan(request.status, request.payload?.bagian);
  if (status === 'approved' || (status === 'pending' && request.currentStepOrder === PURCHASING_STEP)) {
    if (request.purchaseStatus === 'PURCHASED') return { label: 'Sudah dibeli', cls: 'bg-green-100 text-green-800 border-green-200' };
    if (request.purchaseStatus === 'PARTIALLY_PURCHASED') return { label: 'Sebagian dibeli', cls: 'bg-amber-100 text-amber-800 border-amber-200' };
    return STATUS_LABEL.approved;
  }
  if (status === 'pending') return { label: 'Diajukan', cls: STATUS_LABEL.pending.cls };
  return STATUS_LABEL[status];
};

const projectNames = (req: ApprovalRequest) => [...new Set((req.payload?.items ?? []).map((item) => item.proyek?.trim()).filter((name): name is string => !!name && name !== '-'))];

// `basePath` keeps the Tambah link inside the division that shows this list (Gudang reuses it).
export default function DaftarPermintaanPembelianPPIC() {
  return <DaftarPermintaanPembelian reviewMode />;
}

export function DaftarPermintaanPembelian({ basePath = permintaan_pembelian_path, reviewMode = false }: { basePath?: string; reviewMode?: boolean }) {
  const user = useAuthUser();
  const canCreate = useCan('purchase-request.create');
  const canView = useCan('approval.view');
  const canApprove = useCan('purchase-request.approve');
  const [printingId, setPrintingId] = useState<number | null>(null);
  const [printError, setPrintError] = useState('');
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDay, setFilterDay] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterYear, setFilterYear] = useState("");

  const [detail, setDetail] = useState<ApprovalRequest | null>(null);
  const isGudang = basePath === gudang_permintaan_pembelian_path;
  const canViewPo = useCan('purchase-order.view');
  const { pos, loading: poLoading, error: poError, reload: reloadPo } = usePoPermintaan(detail?.id ?? 0, isGudang && !!detail?.payload && canViewPo);
  const qtyBeli = new Map<number, number>();
  for (const po of pos) {
    for (const line of po.barang) {
      if (line.lineIndex != null) qtyBeli.set(line.lineIndex, (qtyBeli.get(line.lineIndex) ?? 0) + line.jumlah);
    }
  }

  const dateRange = toDateRange(filterDay, filterMonth, filterYear);

  const filterKey = JSON.stringify([searchQuery, dateRange]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (next: number) => setPageState({ key: filterKey, page: next });
  const { data: result, loading, error, reload } = useApiData(
    () => listApprovals({ page, pageSize: 20, type: 'purchase-request', search: searchQuery.trim() || undefined, ...dateRange }),
    `${filterKey}|${page}`,
    'Gagal memuat permintaan pembelian.',
  );
  const rows = result?.rows ?? [];
  const total = result?.total ?? 0;

  const filteredData = rows;
  const canEditRequest = (item: ApprovalRequest) => !reviewMode && canCreate && ['pending', 'revision_requested'].includes(item.status) && (!user || user.isSuperadmin || user.id === item.requestedBy);

  const handleCetak = async (request: ApprovalRequest) => {
    if (!request.payload || printingId !== null) return;
    setPrintingId(request.id);
    setPrintError('');
    const payload = request.payload;
    try {
      await cetakFormPermintaanPembelian({
        bagian: payload.bagian ?? '',
        namaPemohon: payload.namaPemohon ?? '',
        jabatan: payload.jabatan ?? '',
        tanggalPengajuan: payload.tanggalPengajuan ?? request.createdAt.slice(0, 10),
        periode: payload.periode ?? '',
      }, (payload.items ?? []).map((item) => ({ ...item, qty: String(item.qty), dikirimTanggal: item.deadlineTanggal })));
    } catch (err) {
      setPrintError(err instanceof Error ? err.message : 'Gagal mencetak permintaan pembelian.');
    } finally {
      setPrintingId(null);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      <div className="flex flex-col justify-start mb-8 gap-2">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900 mb-1 uppercase">DAFTAR PERMINTAAN PEMBELIAN</h1>
        <p className="text-gray-500 text-sm">{reviewMode ? 'Kelola dan tinjau permintaan pembelian sebelum diteruskan ke Purchasing.' : 'Kelola pengajuan permintaan pembelian barang.'}</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
        {/* Table Toolbar */}
        <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 w-full lg:w-auto">
            <div className="relative w-full max-w-xs">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
              </div>
              <input 
                type="text" 
                value={searchQuery}
                maxLength={100}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FF8A00]/20 focus:border-[#FF8A00] sm:text-sm transition-all shadow-sm"
                placeholder="Cari rincian permintaan..." 
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <select
                  value={filterDay}
                  onChange={(e) => setFilterDay(e.target.value)}
                  className="appearance-none w-[70px] border border-gray-200 rounded-xl py-2.5 pl-3 pr-8 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#FF8A00]/20 focus:border-orange-500 text-sm text-gray-700 bg-white transition-all duration-200 cursor-pointer"
                >
                  <option value="">Tgl</option>
                  {Array.from({ length: 31 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>{(i + 1).toString().padStart(2, '0')}</option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-2 flex items-center pointer-events-none">
                  <Calendar className="h-4 w-4 text-gray-400" />
                </div>
              </div>

              <div className="relative">
                <select
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  className="appearance-none w-[110px] border border-gray-200 rounded-xl py-2.5 pl-3 pr-8 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#FF8A00]/20 focus:border-orange-500 text-sm text-gray-700 bg-white transition-all duration-200 cursor-pointer"
                >
                  <option value="">Bulan</option>
                  {[
                    { v: '01', l: 'Januari' }, { v: '02', l: 'Februari' }, { v: '03', l: 'Maret' },
                    { v: '04', l: 'April' }, { v: '05', l: 'Mei' }, { v: '06', l: 'Juni' },
                    { v: '07', l: 'Juli' }, { v: '08', l: 'Agustus' }, { v: '09', l: 'September' },
                    { v: '10', l: 'Oktober' }, { v: '11', l: 'November' }, { v: '12', l: 'Desember' }
                  ].map(m => (
                    <option key={m.v} value={m.v}>{m.l}</option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-2 flex items-center pointer-events-none">
                  <Calendar className="h-4 w-4 text-gray-400" />
                </div>
              </div>

              <div className="relative">
                <select
                  value={filterYear}
                  onChange={(e) => setFilterYear(e.target.value)}
                  className="appearance-none w-[90px] border border-gray-200 rounded-xl py-2.5 pl-3 pr-8 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#FF8A00]/20 focus:border-orange-500 text-sm text-gray-700 bg-white transition-all duration-200 cursor-pointer"
                >
                  <option value="">Tahun</option>
                  {["2024", "2025", "2026"].map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-2 flex items-center pointer-events-none">
                  <Calendar className="h-4 w-4 text-gray-400" />
                </div>
              </div>

              {(filterDay || filterMonth || filterYear) && (
                <button 
                  onClick={() => { setFilterDay(""); setFilterMonth(""); setFilterYear(""); }}
                  className="text-xs text-orange-600 font-bold hover:underline ml-1"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {canCreate && (
            <Link href={`${basePath}/tambah`} className="w-full lg:w-auto">
              <button className="flex items-center justify-center gap-2 px-5 py-2.5 bg-[#FF8A00] text-white font-semibold rounded-xl hover:bg-orange-600 shadow-sm shadow-orange-500/20 transition-all text-sm shrink-0 w-full">
                <Plus className="w-4 h-4" />
                <span>Ajukan Permintaan Pembelian</span>
              </button>
            </Link>
          )}
        </div>

        {printError && <p role="alert" className="px-6 pt-4 text-sm text-red-600">{printError}</p>}

        {/* Table Container */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-300 table-fixed text-left text-sm">
            <colgroup>{[4, 10, 12, 11, 15, 25, 15, 8].map((width, index) => <col key={index} style={{ width: `${width}%` }} />)}</colgroup>
            <thead className="bg-gray-50/80 text-gray-600 font-semibold border-b border-gray-100">
              <tr>
                <th scope="col" className="px-4 py-4 text-center">No</th>
                <th scope="col" className="px-4 py-4">Tanggal</th>
                <th scope="col" className="px-4 py-4">Bagian / Sub Bagian</th>
                <th scope="col" className="px-4 py-4">Nama Pengaju</th>
                <th scope="col" className="px-4 py-4">Proyek / Client</th>
                <th scope="col" className="px-4 py-4 text-center">Rincian Permintaan</th>
                <th scope="col" className="px-4 py-4 text-center">Status Permintaan</th>
                <th scope="col" className="px-4 py-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading && (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-400">Memuat data...</td></tr>
              )}
              {!loading && error && (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-red-500">{error}</td></tr>
              )}
              {!loading && !error && filteredData.map((item, index) => (
                <tr key={item.id} className="hover:bg-[#FF8A00]/5 transition-colors group">
                  <td className="px-4 py-4 text-gray-500 text-center font-medium">{(page - 1) * 20 + index + 1}.</td>
                  <td className="px-4 py-4 text-gray-500 font-bold whitespace-nowrap">{displayDate(item.payload?.tanggalPengajuan ?? item.createdAt)}</td>
                  <td className="px-4 py-4 text-gray-700 whitespace-normal wrap-break-word">{item.payload?.bagian?.trim() || '-'}</td>
                  <td className="px-4 py-4 text-gray-700 whitespace-normal wrap-break-word">{item.payload?.namaPemohon?.trim() || '-'}</td>
                  <td className="px-4 py-4 text-gray-700 whitespace-normal wrap-break-word">
                    {projectNames(item).length ? <ul className="space-y-1">{projectNames(item).map((name) => <li key={name}>{name}</li>)}</ul> : '-'}
                  </td>
                  <td className="px-4 py-4 text-gray-700 whitespace-normal wrap-break-word">
                    <p className="mb-2 text-xs text-gray-500">{item.payload?.items?.length ?? 0} barang</p>
                    <ul className="space-y-2">
                      {(item.payload?.items ?? []).map((barang, i) => (
                        <li key={i}>
                          {`${barang.namaBarang || '-'} — ${barang.qty ?? '-'} ${barang.satuan || '-'}`}
                          {projectNames(item).length > 1 && <p className="text-xs text-gray-500">Proyek / Client: {barang.proyek?.trim() || '-'}</p>}
                          {barang.noSpk && <p className="text-xs text-gray-500">No. SPK: {barang.noSpk}</p>}
                          {barang.keterangan && <p className="text-xs text-gray-500">{barang.keterangan}</p>}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusPermintaan(item).cls}`}>{statusPermintaan(item).label}</span>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <div className="flex justify-center">
                      <BatalkanPermintaan id={item.id} onDone={reload} renderTrigger={(openCancel) => (
                        <ActionMenu label={`Aksi permintaan ${item.id}`} iconOnly showItemLabels items={[
                          { key: 'edit', label: 'Edit', href: `${basePath}/${item.id}/edit`, icon: <ActionIcon action="edit" />, hidden: !canEditRequest(item) },
                          { key: 'cancel', label: 'Batalkan', onClick: openCancel, icon: <ActionIcon action="cancel" />, danger: true, hidden: !canEditRequest(item) },
                          { key: 'detail', label: reviewMode ? 'Tinjau Permintaan' : 'Detail', ...(reviewMode ? { href: `${permintaan_pembelian_path}/${item.id}` } : { onClick: () => setDetail(item) }), icon: <ActionIcon action="detail" /> },
                          { key: 'print', label: printingId === item.id ? 'Mencetak...' : 'Cetak', onClick: () => { void handleCetak(item); }, icon: <ActionIcon action="print" />, disabled: !item.payload || printingId !== null, hidden: basePath !== permintaan_pembelian_path || !(canCreate || canView || canApprove) },
                        ]} />
                      )} />
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && !error && filteredData.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-gray-400 italic">
                    Data tidak ditemukan untuk filter tersebut.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination page={page} pageSize={20} total={total} onPageChange={setPage} />
      </div>
      {detail && detail.payload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-md p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-[800px] max-h-[90vh] overflow-y-auto p-8">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-[20px] font-extrabold text-gray-900 uppercase">Permintaan Pembelian</h2>
              <button onClick={() => setDetail(null)} className="text-gray-400 hover:text-gray-600 font-bold text-xl px-2">✕</button>
            </div>
            <div className="space-y-2 text-sm mb-6">
              <p><span className="text-gray-500 inline-block w-40">Bagian</span>{detail.payload.bagian ?? detail.requester?.department ?? '-'}</p>
              <p><span className="text-gray-500 inline-block w-40">Nama</span>{detail.payload.namaPemohon ?? detail.requester?.name ?? '-'}</p>
              <p><span className="text-gray-500 inline-block w-40">Jabatan</span>{detail.payload.jabatan ?? detail.requester?.position ?? '-'}</p>
              <p><span className="text-gray-500 inline-block w-40">Tanggal Pengajuan</span>{displayDate(detail.payload.tanggalPengajuan ?? detail.createdAt)}</p>
              <p><span className="text-gray-500 inline-block w-40">Status</span>{STATUS_LABEL[detail.status === 'pending' && detail.currentStepOrder === PURCHASING_STEP ? 'approved' : statusTampilanPermintaan(detail.status, detail.payload.bagian ?? detail.requester?.department ?? undefined)].label}</p>
              <p><span className="text-gray-500 inline-block w-40">Periode</span>{detail.payload.periode || '-'}</p>
              <p><span className="text-gray-500 inline-block w-40">Status Pembelian</span>{purchaseLabel(detail)}</p>
              {detail.payload.notes && <p><span className="text-gray-500 inline-block w-40">Catatan</span>{detail.payload.notes}</p>}
            </div>
            {isGudang && poError && <p role="alert" className="mb-3 text-sm text-red-600">{poError} <button type="button" onClick={reloadPo} className="font-semibold underline">Coba lagi muat Qty Beli</button></p>}
            {isGudang && !canViewPo && <p className="mb-3 text-sm text-gray-500">Qty Beli tidak tersedia karena akun tidak memiliki izin melihat PO.</p>}
            <div className="overflow-x-auto border border-gray-200 rounded-lg">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-4 py-3">Nama Barang</th>
                    <th className="px-4 py-3 text-center">QTY</th>
                    {isGudang && <th className="px-4 py-3 text-center">Qty Beli</th>}
                    <th className="px-4 py-3 text-center">Satuan</th>
                    <th className="px-4 py-3">Proyek</th>
                    <th className="px-4 py-3">No SPK</th>
                    <th className="px-4 py-3">Keterangan</th>
                    <th className="px-4 py-3">Tanggal Kirim</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(detail.payload.items ?? []).map((it, i) => (
                    <tr key={i}>
                      <td className="px-4 py-3">{it.tanggal ? displayDate(it.tanggal) : '-'}</td>
                      <td className="px-4 py-3">{it.supplier || '-'}</td>
                      <td className="px-4 py-3 font-medium text-gray-900">{it.namaBarang}</td>
                      <td className="px-4 py-3 text-center">{it.qty}</td>
                      {isGudang && <td className="px-4 py-3 text-center">{!canViewPo || poError ? 'Tidak tersedia' : poLoading ? 'Memuat...' : qtyBeli.get(i) ?? '-'}</td>}
                      <td className="px-4 py-3 text-center">{it.satuan}</td>
                      <td className="px-4 py-3">{it.proyek}</td>
                      <td className="px-4 py-3">{it.noSpk || '-'}</td>
                      <td className="px-4 py-3">{it.keterangan || '-'}</td>
                      <td className="px-4 py-3">{it.deadlineTanggal ? displayDate(it.deadlineTanggal) : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-6 text-right">
              <button onClick={() => setDetail(null)} className="bg-slate-700 hover:bg-slate-800 text-white px-4 py-2 rounded-md text-sm font-medium">Tutup</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
