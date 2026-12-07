"use client";

import { escapeHtml } from '@/shared/lib/escape-html';
import React, { useState } from 'react';
import { Search, Eye, Loader2, AlertCircle, Inbox, X } from 'lucide-react';
import { exportRequestsReport, getMaterialRequest, getRequestsReport } from '@/domains/inventory/api';
import { displayDate, monthStart, todayIso } from '@/domains/inventory/date';
import type { MaterialRequestDetail, MaterialRequestStatus } from '@/domains/inventory/types';
import { ApiError } from '@/shared/lib/api-client';
import { useApiData } from '@/shared/lib/use-api-data';
import Pagination from '@/shared/components/Pagination';
import StatusBadge from '@/shared/components/StatusBadge';
import { REQUEST_STATUS as STATUS_LABEL } from '@/domains/inventory/status';
import { ExportExcellButton, PrintPdfButton } from '@/shared/components/Tombol';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import { cetakHtml } from '@/shared/lib/print-html';
import Modal from '@/shared/components/Modal';

const PAGE_SIZE = 20;

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex items-start justify-between gap-4 py-2.5 border-b border-gray-100 last:border-b-0">
            <span className="text-gray-500 shrink-0">{label}</span>
            <div className="text-right">{children}</div>
        </div>
    );
}


export default function RekapPermintaan(){
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [filterStatus, setFilterStatus] = useState<'ALL' | MaterialRequestStatus>('ALL');
    const [startDate, setStartDate] = useState<string>(monthStart());
    const [endDate, setEndDate] = useState<string>(todayIso());
    const [detail, setDetail] = useState<MaterialRequestDetail | null>(null);
    const [actionError, setActionError] = useState('');
    const [exporting, setExporting] = useState(false);

    const filters = {
        q: searchQuery || undefined,
        status: filterStatus === 'ALL' ? undefined : filterStatus,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
    };

    const { sort, toggle, params: sortParams } = useSort();
    // a filter or sort change starts again from page 1
    const filterKey = JSON.stringify({ ...filters, ...sortParams });
    const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
    const page = pageState.key === filterKey ? pageState.page : 1;
    // Selection belongs to one filters+page view; any change of either drops it.
    const viewKey = `${filterKey}|${page}`;
    const [selState, setSelState] = useState<{ key: string; ids: Set<number> }>({ key: viewKey, ids: new Set() });
    const selected = selState.key === viewKey ? selState.ids : new Set<number>();
    const setSelected = (ids: Set<number>) => setSelState({ key: viewKey, ids });
    const { data: report, loading, error } = useApiData(
        () => getRequestsReport({ ...filters, ...sortParams, page, pageSize: PAGE_SIZE }),
        `${filterKey}|${page}`,
        'Gagal memuat rekap permintaan.',
    );

    const rows = report?.rows ?? [];
    const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
    const anySelected = selected.size > 0;

    const toggleRow = (id: number) =>
        setSelected((() => {
            const next = new Set(selected);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        })());

    const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)));

    const openDetail = async (id: number) => {
        setActionError('');
        try {
            setDetail(await getMaterialRequest(id));
        } catch (err) {
            setActionError(err instanceof ApiError ? err.message : 'Gagal memuat detail permintaan.');
        }
    };

    // Rows ticked -> export only those; nothing ticked -> export everything matching the filters.
    const handleExport = async () => {
        setExporting(true);
        setActionError('');
        try {
            await exportRequestsReport(anySelected ? { ids: [...selected] } : filters);
        } catch (err) {
            setActionError(err instanceof ApiError ? err.message : 'Gagal mengekspor rekap permintaan.');
        } finally {
            setExporting(false);
        }
    };

    const handlePrintPdf = async () => {
        setActionError('');

        const rowsToPrint = anySelected ? rows.filter((r) => selected.has(r.id)) : rows;
        const statusText = filterStatus === 'ALL' ? 'Semua Status' : STATUS_LABEL[filterStatus].label;
        const periodeText = `${startDate ? displayDate(startDate) : '-'} s/d ${endDate ? displayDate(endDate) : '-'}`;

        const bodyRows = rowsToPrint.map((item) => `
            <tr>
            <td class="center">${(page - 1) * PAGE_SIZE + rows.indexOf(item) + 1}</td>
            <td>${escapeHtml(displayDate(item.requestDate))}</td>
            <td>${escapeHtml(item.spk)}</td>
            <td>${escapeHtml(item.clientName)}</td>
            <td>${escapeHtml(String(item.productionItem))}<div class="sub">${item.lineCount} barang</div></td>
            <td class="center">${escapeHtml(String(item.toolGroup))}</td>
            <td class="center">${escapeHtml(STATUS_LABEL[item.status].label)}</td>
            </tr>`).join('');

        const emptyRow = `<tr><td colspan="7" class="center">Tidak ada data permintaan.</td></tr>`;

        const html = `<!doctype html>
            <html>
            <head>
                <title>Rekap Permintaan</title>
                <style>
                @page { size: A4 landscape; margin: 12mm; }
                body { font-family: Arial, sans-serif; color: #111; }
                h1 { font-size: 18px; margin: 0 0 4px; text-transform: uppercase; }
                .meta { font-size: 12px; margin: 0 0 12px; color: #444; }
                table { width: calc(100% - 2mm); border-collapse: collapse; font-size: 11px; }
                th, td { border: 1px solid #999; padding: 6px 8px; text-align: left; vertical-align: top; }
                th { background: #eee; }
                thead { display: table-header-group; }
                tr { page-break-inside: avoid; }
                .center { text-align: center; }
                .sub { font-size: 10px; color: #555; }
                </style>
            </head>
            <body>
                <h1>Rekap Permintaan</h1>
                <p class="meta">Periode: ${escapeHtml(periodeText)} &nbsp;|&nbsp; Status: ${escapeHtml(statusText)}${
                searchQuery ? ` &nbsp;|&nbsp; Pencarian: ${escapeHtml(searchQuery)}` : ''
                }${anySelected ? ` &nbsp;|&nbsp; ${rowsToPrint.length} baris dipilih` : ''}</p>
                <table>
                <thead>
                    <tr>
                    <th class="center">No</th>
                    <th>Tgl Permintaan</th>
                    <th>SPK</th>
                    <th>Nama Klien</th>
                    <th>Item Produksi</th>
                    <th class="center">Group Tukang</th>
                    <th class="center">Status</th>
                    </tr>
                </thead>
                <tbody>${rowsToPrint.length ? bodyRows : emptyRow}</tbody>
                </table>
            </body>
            </html>`;
        try {
          await cetakHtml(html, 'rekap permintaan');
        } catch (err) {
          setActionError(err instanceof Error ? err.message : 'Gagal mencetak PDF.');
        }
        };

    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10 space-y-6">
            <div>
                <h1 className="text-xl font-bold tracking-tight text-gray-900 uppercase">REKAP PERMINTAAN</h1>
                <p className="text-gray-500 text-sm mt-1">Kelola pengajuan permintaan pengeluaran bahan &amp; barang dari gudang.</p>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-gray-100 bg-gray-50/50 flex flex-col lg:flex-row lg:items-end justify-between gap-4 print:hidden">
                    <div className="flex flex-wrap gap-3 items-end">
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">Cari Permintaan</label>
                            <div className="relative flex items-center w-64 sm:w-72">
                                <Search className="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none" />
                                <input
                                    type="text"
                                    placeholder="Cari SPK, Proyek, Tukang"
                                    value={searchQuery}
                                    maxLength={100}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="border border-gray-200 rounded-xl pl-9 pr-8 py-2 text-sm w-full bg-white text-gray-800 placeholder:text-gray-400 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        aria-label="Hapus pencarian"
                                        onClick={() => setSearchQuery('')}
                                        className="absolute right-2.5 text-gray-400 hover:text-gray-600"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">Status Permintaan</label>
                            <select
                                value={filterStatus}
                                onChange={(e) => setFilterStatus(e.target.value as 'ALL' | MaterialRequestStatus)}
                                className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white text-gray-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            >
                                <option value="ALL">Semua Status</option>
                                <option value="SELESAI">Selesai</option>
                                <option value="PROSES">Menunggu Proses</option>
                                <option value="PENDING">Menunggu PPIC</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">Periode Tanggal</label>
                            <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 shadow-xs focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500">
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="text-sm bg-transparent text-gray-700 focus:outline-none"
                                />
                                <span className="text-xs text-gray-400 font-medium">s/d</span>
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="text-sm bg-transparent text-gray-700 focus:outline-none"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {anySelected && (
                            <button
                                type="button"
                                onClick={() => setSelected(new Set())}
                                className="text-xs font-semibold text-orange-600 bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-lg transition-colors"
                            >
                                {selected.size} dipilih · Reset
                            </button>
                        )}
                        <ExportExcellButton onClick={handleExport} disabled={exporting || loading || rows.length === 0} />
                        <PrintPdfButton onClick={handlePrintPdf} disabled={loading || rows.length === 0} />
                    </div>
                </div>

                {actionError && (
                    <div role="alert" className="mx-5 mt-4 p-3 rounded-xl bg-red-50 border border-red-100 text-sm text-red-600 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{actionError}</span>
                    </div>
                )}

                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-100 text-sm">
                        <thead className="bg-gray-50/95 text-xs font-semibold uppercase tracking-wider text-gray-500 border-b border-gray-100">
                            <tr>
                                <th className="px-4 py-3 text-center w-12">No</th>
                                <SortableTh label="Tgl Permintaan" sortKey="requestDate" sort={sort} onSort={toggle} className="px-4 py-3" align="left" />
                                <SortableTh label="SPK" sortKey="spk" sort={sort} onSort={toggle} className="px-4 py-3" align="left" />
                                <SortableTh label="Nama Klien" sortKey="clientName" sort={sort} onSort={toggle} className="px-4 py-3" align="left" />
                                <SortableTh label="Item Produksi" sortKey="productionItem" sort={sort} onSort={toggle} className="px-4 py-3" align="right" />
                                <SortableTh label="Group Tukang" sortKey="toolGroup" sort={sort} onSort={toggle} className="px-4 py-3" align="center" />
                                <SortableTh label="Status" sortKey="status" sort={sort} onSort={toggle} className="px-4 py-3" align="center" />
                                <th className="px-4 py-3 text-center print:hidden">Aksi</th>
                                <th className="px-4 py-3 text-center print:hidden">
                                    <label className="inline-flex items-center justify-center gap-1.5 cursor-pointer">
                                        <span>Check</span>
                                        <input type="checkbox" checked={allSelected} onChange={toggleAll} className="w-4 h-4 accent-[#FF8A00] rounded cursor-pointer" />
                                    </label>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {loading ? (
                            <tr>
                                <td colSpan={9} className="px-4 py-12 text-center text-gray-500">
                                <div className="flex items-center justify-center gap-2.5">
                                    <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                                    <span>Memuat data rekap permintaan...</span>
                                </div>
                                </td>
                            </tr>
                            ) : error ? (
                            <tr>
                                <td colSpan={9} className="px-4 py-12 text-center text-red-500">
                                <div className="flex flex-col items-center justify-center gap-2">
                                    <AlertCircle className="w-6 h-6 text-red-500" />
                                    <span className="font-semibold">{error}</span>
                                </div>
                                </td>
                            </tr>
                            ) : rows.length === 0 ? (
                            <tr>
                                <td colSpan={9} className="px-4 py-14 text-center">
                                    <div className="flex flex-col items-center justify-center gap-2">
                                        <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center">
                                            <Inbox className="w-6 h-6" />
                                        </div>
                                        <p className="text-sm font-medium text-gray-700">Tidak ada data permintaan ditemukan.</p>
                                        <p className="text-xs text-gray-400">Coba ubah periode tanggal, status, atau kata kunci pencarian.</p>
                                    </div>
                                </td>
                            </tr>
                            ) : (
                            rows.map((item, index) => (
                                <tr
                                    key={item.id}
                                    className={`transition-colors ${selected.has(item.id) ? 'bg-orange-50/40' : 'hover:bg-blue-50/30'} ${anySelected && !selected.has(item.id) ? 'print:hidden' : ''}`}
                                >
                                <td className="px-4 py-3 text-center text-gray-400 tabular-nums">{(page - 1) * PAGE_SIZE + index + 1}</td>
                                <td className="px-4 py-3 text-gray-700 font-medium whitespace-nowrap">{displayDate(item.requestDate)}</td>
                                <td className="px-4 py-3 font-mono font-semibold text-blue-600">{item.spk}</td>
                                <td className="px-4 py-3 font-medium text-gray-900">{item.clientName}</td>
                                <td className="px-4 py-3 text-right text-gray-700">
                                    {item.productionItem}
                                    <span className="block text-xs text-gray-400 mt-0.5">{item.lineCount} barang</span>
                                </td>
                                <td className="px-4 py-3 text-center text-gray-700">{item.toolGroup}</td>
                                <td className="px-4 py-3 text-center">
                                    <StatusBadge tone={STATUS_LABEL[item.status].tone}>{STATUS_LABEL[item.status].label}</StatusBadge>
                                </td>
                                <td className="px-4 py-3 text-center print:hidden">
                                    <button
                                    type="button"
                                    onClick={() => openDetail(item.id)}
                                    className="inline-flex items-center justify-center gap-1.5 text-blue-600 hover:text-blue-700 font-medium text-xs bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors"
                                    >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>Detail</span>
                                    </button>
                                </td>
                                <td className="px-4 py-3 text-center print:hidden">
                                    <input
                                        type="checkbox"
                                        checked={selected.has(item.id)}
                                        onChange={() => toggleRow(item.id)}
                                        className="w-4 h-4 accent-[#FF8A00] rounded cursor-pointer"
                                    />
                                </td>
                                </tr>
                            ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="print:hidden">
                    <Pagination page={page} pageSize={PAGE_SIZE} total={report?.total ?? 0} onPageChange={(next) => setPageState({ key: filterKey, page: next })} />
                </div>
            </div>

            {detail && (
                <Modal
                    title="Detail Permintaan"
                    onClose={() => setDetail(null)}
                    footer={
                        <button
                            type="button"
                            onClick={() => setDetail(null)}
                            className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                        >
                            Tutup
                        </button>
                    }
                >
                    <div className="text-sm">
                        <DetailRow label="SPK">
                            <span className="font-mono font-bold text-blue-600">{detail.spk}</span>
                        </DetailRow>
                        <DetailRow label="Tgl Permintaan">
                            <span className="font-medium text-gray-800">{displayDate(detail.requestDate)}</span>
                        </DetailRow>
                        <DetailRow label="Klien / Item Produksi">
                            <span className="font-medium text-gray-800">{detail.clientName} / {detail.productionItem}</span>
                        </DetailRow>
                        <DetailRow label="Group Tukang">
                            <span className="font-medium text-gray-800">{detail.toolGroup}</span>
                        </DetailRow>
                        <DetailRow label="Status">
                            <StatusBadge tone={STATUS_LABEL[detail.status].tone}>{STATUS_LABEL[detail.status].label}</StatusBadge>
                        </DetailRow>
                        <div className="pt-3">
                            <span className="text-gray-500 block mb-1.5">Barang diminta</span>
                            <ul className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs text-gray-700 space-y-1.5">
                                {detail.lines.map((line) => (
                                    <li key={line.itemId} className="flex justify-between gap-2">
                                        <span>{line.itemCode ? `${line.itemCode} - ` : ''}{line.itemName}{line.locationCode ? ` (${line.locationCode})` : ''}</span>
                                        <span className="font-semibold whitespace-nowrap tabular-nums">{line.qty.toLocaleString('id-ID')} {line.unit}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        {detail.notes && (
                            <div className="pt-3">
                                <span className="text-gray-500 block mb-1.5">Catatan</span>
                                <p className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs text-gray-700 leading-relaxed">{detail.notes}</p>
                            </div>
                        )}
                    </div>
                </Modal>
            )}
        </div>
    )
}
