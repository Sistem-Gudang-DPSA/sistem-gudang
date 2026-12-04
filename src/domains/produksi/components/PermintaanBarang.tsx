"use client";

import { useRef, useState } from 'react';
import { redirect } from 'next/navigation';
import { useCan } from '@/domains/auth/user-context';
import { getMaterialRequest, listMaterialRequests } from '@/domains/inventory/api';
import { displayDate } from '@/domains/inventory/date';
import { REQUEST_STATUS } from '@/domains/inventory/status';
import type { MaterialRequestDetail, MaterialRequestRow } from '@/domains/inventory/types';
import Modal from '@/shared/components/Modal';
import Pagination from '@/shared/components/Pagination';
import StatusBadge from '@/shared/components/StatusBadge';
import SelectionBanner from '@/shared/components/SelectionBanner';
import { PrintPdfButton } from '@/shared/components/Tombol';
import { useApiData } from '@/shared/lib/use-api-data';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { useClampPage, usePage } from '@/shared/lib/use-page';
import { useSelection } from '@/shared/lib/use-selection';
import { fetchAllPages } from '@/shared/lib/fetch-all';
import { cetakPermintaanBarang } from '../print-permintaan-barang';
import { PERMINTAAN_BARANG_ENABLED, PERMINTAAN_BARANG_PRINT_ENABLED } from '../features';
import PermintaanBarangForm from './PermintaanBarangForm';

const PAGE_SIZE = 20;

export default function PermintaanBarang() {
  if (!PERMINTAAN_BARANG_ENABLED) redirect('/dashboard/produksi');
  return <PermintaanBarangScreen />;
}

function PermintaanBarangScreen() {
  const canView = useCan('material-request.view');
  const canCreate = useCan('material-request.create');
  const canPrint = PERMINTAAN_BARANG_PRINT_ENABLED && canView;
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search.trim());
  const [page, setPage] = usePage(query);
  const { data, loading, error, reload } = useApiData(
    () => canView ? listMaterialRequests({ search: query || undefined, page, pageSize: PAGE_SIZE }) : Promise.resolve(null),
    `produksi-material-requests|${canView}|${query}|${page}`,
    'Gagal memuat permintaan barang.',
  );
  useClampPage(page, data?.total ?? 0, PAGE_SIZE, setPage);
  const [detailId, setDetailId] = useState<number | null>(null);
  const detail = useApiData(
    () => canView && detailId !== null ? getMaterialRequest(detailId) : Promise.resolve(null),
    `produksi-material-request|${canView}|${detailId}`,
    'Gagal memuat detail permintaan barang.',
  );
  const selection = useSelection<MaterialRequestRow>(String(canView));
  const [printing, setPrinting] = useState(false);
  const printingRef = useRef(false);
  const [printNotice, setPrintNotice] = useState<{ error: boolean; text: string } | null>(null);
  const rows = data?.rows ?? [];
  const searchPending = search.trim() !== query;
  const requestLabel = (request: { id: number; spk: string }) => `${request.spk} (#${request.id})`;

  const handlePrint = async () => {
    if (!canPrint || printingRef.current || (selection.size === 0 && (loading || error || searchPending))) return;
    printingRef.current = true;
    setPrinting(true);
    setPrintNotice(null);
    try {
      const chosen = selection.size > 0 ? selection.rows : await fetchAllPages((page, pageSize) => listMaterialRequests({ search: query || undefined, page, pageSize }));
      if (chosen.length === 0) {
        setPrintNotice({ error: false, text: 'Tidak ada permintaan barang untuk dicetak.' });
        return;
      }
      const loaded: MaterialRequestDetail[] = [];
      const failed: string[] = [];
      for (let start = 0; start < chosen.length; start += 4) {
        const group = chosen.slice(start, start + 4);
        const results = await Promise.allSettled(group.map((request) => getMaterialRequest(request.id)));
        results.forEach((result, index) => {
          if (result.status === 'fulfilled') loaded.push(result.value);
          else failed.push(`${requestLabel(group[index])}: ${result.reason instanceof Error ? result.reason.message : 'Gagal memuat detail.'}`);
        });
      }
      if (failed.length > 0) {
        setPrintNotice({ error: true, text: `Cetak dibatalkan; belum ada dialog cetak yang dibuka. Berhasil dimuat (${loaded.length}): ${loaded.map(requestLabel).join(', ') || 'tidak ada'}. Gagal dimuat (${failed.length}): ${failed.join('; ')}. Pilihan tetap tersimpan.` });
        return;
      }
      await cetakPermintaanBarang(loaded);
      setPrintNotice({ error: false, text: `Dialog cetak dibuka untuk ${loaded.length} permintaan: ${loaded.map(requestLabel).join(', ')}.` });
    } catch (err) {
      setPrintNotice({ error: true, text: `Gagal menyiapkan cetak permintaan. ${err instanceof Error ? err.message : ''} Pilihan tetap tersimpan; silakan coba lagi.` });
    } finally {
      printingRef.current = false;
      setPrinting(false);
    }
  };

  return (
    <div className="pb-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Permintaan Barang</h1>
        <p className="text-sm text-gray-500 mt-1">Permintaan bahan dan barang dari gudang untuk produksi.</p>
        </div>
        {canCreate && <button type="button" onClick={() => { setNotice(''); setActionError(''); setShowForm(true); }} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold">Buat Permintaan</button>}
      </div>
      {notice && <p role="status" className="p-4 rounded-lg bg-green-50 text-green-700 text-sm">{notice}</p>}
      {actionError && <p role="alert" className="text-sm text-red-600">{actionError}</p>}
      {!canView ? <p role="alert" className="text-sm text-gray-600">Anda tidak memiliki izin untuk melihat permintaan barang.</p> : (
        <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
          <div className="p-5 flex flex-wrap items-center justify-between gap-4">
            <input type="search" aria-label="Cari permintaan barang" placeholder="Cari SPK, klien, item produksi, atau group tukang" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} className="w-full max-w-lg px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg" />
            {canPrint && <PrintPdfButton onClick={() => void handlePrint()} disabled={printing || (selection.size === 0 && (loading || !!error || searchPending || rows.length === 0))} label={printing ? 'Menyiapkan cetak...' : 'Print'} />}
          </div>
          {canPrint && <SelectionBanner count={selection.size} unit="permintaan" disabled={printing} onClear={() => { selection.clear(); setPrintNotice(null); }} />}
          {canPrint && printNotice && <p role={printNotice.error ? 'alert' : 'status'} className={`mx-5 my-4 p-3 rounded-lg text-sm ${printNotice.error ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>{printNotice.text}</p>}
          {error && <div role="alert" className="px-5 pb-4 text-sm text-red-600">{error} <button type="button" onClick={reload} className="underline">Coba lagi</button></div>}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-800 whitespace-nowrap">
              <thead className="bg-gray-50 border-y border-gray-100"><tr>
                {canPrint && <th scope="col" className="px-5 py-3"><input type="checkbox" aria-label="Centang semua permintaan di halaman ini" checked={selection.allSelected(rows)} disabled={printing || loading || searchPending || !!error || rows.length === 0} onChange={() => { selection.toggleMany(rows); setPrintNotice(null); }} className="w-4 h-4 accent-orange-500" /></th>}
                {['No', 'Tanggal', 'SPK', 'Klien', 'Item Produksi', 'Group Tukang', 'Status', 'Aksi'].map((label) => <th key={label} scope="col" className="px-5 py-3">{label}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? <tr><td colSpan={canPrint ? 9 : 8} className="px-5 py-6 text-center">Memuat permintaan barang...</td></tr> : error ? null : !data?.rows.length ? <tr><td colSpan={canPrint ? 9 : 8} className="px-5 py-6 text-center text-gray-500">Belum ada permintaan barang.</td></tr> : data.rows.map((request, index) => (
                  <tr key={request.id}>
                    {canPrint && <td className="px-5 py-3"><input type="checkbox" aria-label={`Centang permintaan ${request.id} (${request.spk})`} checked={selection.isSelected(request.id)} disabled={printing || searchPending} onChange={() => { selection.toggle(request); setPrintNotice(null); }} className="w-4 h-4 accent-orange-500" /></td>}
                    <td className="px-5 py-3">{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td className="px-5 py-3">{displayDate(request.requestDate)}</td>
                    <td className="px-5 py-3">{request.spk}</td>
                    <td className="px-5 py-3">{request.clientName}</td>
                    <td className="px-5 py-3">{request.productionItem}</td>
                    <td className="px-5 py-3">{request.toolGroup}</td>
                    <td className="px-5 py-3"><StatusBadge tone={REQUEST_STATUS[request.status].tone}>{REQUEST_STATUS[request.status].label}</StatusBadge></td>
                    <td className="px-5 py-3"><button type="button" onClick={() => setDetailId(request.id)} className="text-blue-700 font-medium">Lihat Detail</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />
        </div>
      )}
      {canView && detailId !== null && (
        <Modal title="Detail Permintaan Barang" onClose={() => setDetailId(null)} size="lg">
          {detail.loading ? <p role="status">Memuat detail permintaan...</p> : detail.error ? <p role="alert" className="text-red-600">{detail.error} <button type="button" onClick={detail.reload} className="underline">Coba lagi</button></p> : detail.data && (
            <div className="space-y-5 text-sm text-gray-800">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  ['Tanggal', displayDate(detail.data.requestDate)], ['SPK', detail.data.spk],
                  ['Klien', detail.data.clientName], ['Item Produksi', detail.data.productionItem],
                  ['Group Tukang', detail.data.toolGroup], ['Status', REQUEST_STATUS[detail.data.status].label],
                ].map(([label, value]) => <div key={label}><dt className="text-gray-500">{label}</dt><dd className="font-medium">{value}</dd></div>)}
              </dl>
              <div className="overflow-x-auto">
                <table className="w-full text-left"><thead className="bg-gray-50"><tr>{['Kode Barang', 'Nama Barang', 'Lokasi', 'Jumlah', 'Satuan'].map((label) => <th key={label} scope="col" className="p-3">{label}</th>)}</tr></thead>
                  <tbody>{detail.data.lines.map((line, index) => <tr key={`${line.itemId}-${index}`} className="border-b border-gray-100"><td className="p-3">{line.itemCode ?? '-'}</td><td className="p-3">{line.itemName}</td><td className="p-3">{line.locationCode ?? '-'}</td><td className="p-3">{line.qty}</td><td className="p-3">{line.unit}</td></tr>)}</tbody>
                </table>
              </div>
              {detail.data.notes && <div><p className="text-gray-500">Catatan</p><p>{detail.data.notes}</p></div>}
            </div>
          )}
        </Modal>
      )}
      {canCreate && showForm && <PermintaanBarangForm onCancel={() => setShowForm(false)} onActionError={setActionError} onSaved={(request) => {
        setShowForm(false);
        setNotice(`Permintaan barang untuk ${request.spk} berhasil diajukan.`);
        setPage(1);
        reload();
      }} />}
    </div>
  );
}
