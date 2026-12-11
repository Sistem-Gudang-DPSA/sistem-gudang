"use client";

import { escapeHtml } from '@/shared/lib/escape-html';
import React, { useState } from 'react';
import { Search, Eye, Loader2, AlertCircle, PackageMinus, Layers, Inbox, X } from 'lucide-react';
import { monthStart, todayIso } from '@/domains/inventory/date';
import { cancelOutbound, exportOutboundReport, getOutboundReport } from '@/domains/inventory/api';
import BatalkanTransaksi, { BadgeDibatalkan, InfoPembatalan } from './BatalkanTransaksi';
import type { OutboundRow, RecipientType } from '@/domains/inventory/types';
import { ApiError } from '@/shared/lib/api-client';
import { useApiData } from '@/shared/lib/use-api-data';
import { fetchAllPagesResult } from '@/shared/lib/fetch-all';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import TableFooter from '@/shared/components/TableFooter';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import { ExportExcellButton, PrintPdfButton } from '@/shared/components/Tombol';
import { cetakHtml } from '@/shared/lib/print-html';
import Modal from '@/shared/components/Modal';

const RECIPIENT_LABEL: Record<RecipientType, string> = {
    PRODUKSI: 'Tukang / Produksi',
    KLIEN: 'Klien',
    INTERNAL: 'Stok / Internal',
};

const displayDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('-');

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex items-start justify-between gap-4 py-2.5 border-b border-gray-100 last:border-b-0">
            <span className="text-gray-500 shrink-0">{label}</span>
            <div className="text-right">{children}</div>
        </div>
    );
}

export default function LaporanBarangKeluar() {
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [filterPenerima, setFilterPenerima] = useState<'ALL' | RecipientType>('ALL');
    const [startDate, setStartDate] = useState<string>(monthStart());
    const [endDate, setEndDate] = useState<string>(todayIso());
    const [selectedDetail, setSelectedDetail] = useState<OutboundRow | null>(null);

    const [actionError, setActionError] = useState('');
    const [exporting, setExporting] = useState(false);

    const filters = {
        q: searchQuery || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        recipientType: filterPenerima === 'ALL' ? undefined : filterPenerima,
    };

    const { sort, toggle, params: sortParams } = useSort();
    const filterKey = JSON.stringify({ ...filters, ...sortParams });

    const { data: report, loading, error, reload } = useApiData(
        () => fetchAllPagesResult((page, pageSize) => getOutboundReport({ ...filters, ...sortParams, page, pageSize })),
        `${filterKey}|all`,
        'Gagal memuat laporan barang keluar.',
    );

    const handleExport = async () => {
        setExporting(true);
        setActionError('');
        try {
            await exportOutboundReport(filters);
        } catch (err) {
            setActionError(err instanceof ApiError ? err.message : 'Gagal mengekspor laporan.');
        } finally {
            setExporting(false);
        }
    };

    const handlePrintPdf = async () => {
        setActionError('');

        const penerimaText = filterPenerima === 'ALL' ? 'Semua Penerima' : RECIPIENT_LABEL[filterPenerima];
        const periodeText = `${startDate ? displayDate(startDate) : '-'} s/d ${endDate ? displayDate(endDate) : '-'}`;

        const bodyRows = tableRows.map(({ trx, line, no, firstLine }) => {
            const barang =
                escapeHtml(line.itemName) +
                `<div class="sub">${escapeHtml(line.itemCode ?? '-')}${line.locationCode ? ` (${escapeHtml(line.locationCode)})` : ''
                }</div>`;
            const penerima =
                escapeHtml(RECIPIENT_LABEL[trx.recipientType]) +
                `<div class="sub">${escapeHtml(trx.clientName)}${line.pic ? ` - PIC ${escapeHtml(line.pic)}` : ''
                }</div>`;

            return `
            <tr>
                ${firstLine ? `<td class="center" rowspan="${trx.lines.length}">${no}</td>` : ''}
                <td>${barang}</td>
                <td>${penerima}</td>
                <td>${escapeHtml(trx.spk)}</td>
                <td class="center">${escapeHtml(displayDate(trx.date))}</td>
                <td class="center">${line.qty.toLocaleString('id-ID')}</td>
            </tr>`;
        }).join('');

        const emptyRow = `<tr><td colspan="7" class="center">Tidak ada data barang keluar.</td></tr>`;

        const html = `<!doctype html>
            <html>
            <head>
                <title>Rekap Barang Keluar</title>
                <style>
                @page { size: A4 landscape; margin: 12mm; }
                body { font-family: Arial, sans-serif; color: #111; }
                h1 { font-size: 18px; margin: 0 0 4px; text-transform: uppercase; }
                .meta { font-size: 12px; margin: 0 0 12px; color: #444; }
                .summary { font-size: 12px; margin: 0 0 12px; }
                .summary span { margin-right: 24px; }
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
                <h1>Rekap Barang Keluar</h1>
                <p class="meta">Periode: ${escapeHtml(periodeText)} &nbsp;|&nbsp; Penerima: ${escapeHtml(penerimaText)}${searchQuery ? ` &nbsp;|&nbsp; Pencarian: ${escapeHtml(searchQuery)}` : ''
            }</p>
                <p class="summary">
                <span><b>Total:</b> ${rows.length.toLocaleString('id-ID')} Transaksi / ${totalQty.toLocaleString('id-ID')} Qty</span>
                </p>
                <table>
                <thead>
                    <tr>
                    <th class="center">No</th>
                    <th>Informasi Barang</th>
                    <th>Tujuan / Penerima</th>
                    <th>SPK</th>
                    <th class="center">Tanggal</th>
                    <th class="center">Jumlah</th>
                    </tr>
                </thead>
                <tbody>${tableRows.length ? bodyRows : emptyRow}</tbody>
                </table>
            </body>
            </html>`;
        try {
          await cetakHtml(html, 'rekap barang keluar');
        } catch (err) {
          setActionError(err instanceof Error ? err.message : 'Gagal mencetak PDF.');
        }
    };

    const rows = report?.rows ?? [];
    // report.summary ignores the recipient filter, report.total follows every filter, so the card uses total.
    const totalTransaksi = report?.total ?? 0;
    // The table shows one row per item line, the API returns one row per transaction.
    const totalQty = rows.reduce((sum, trx) => sum + trx.lines.reduce((s, l) => s + l.qty, 0), 0);
    const tableRows = rows.flatMap((trx, trxIndex) =>
        trx.lines.map((line, lineIndex) => ({
            trx,
            line,
            no: trxIndex + 1,
            firstLine: lineIndex === 0,
        })),
    );

    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10 space-y-6">
            <div>
                <h1 className="text-xl font-bold tracking-tight text-gray-900 uppercase">REKAP BARANG KELUAR</h1>
                <p className="text-gray-500 text-sm mt-1">Arsip pencatatan riwayat pengeluaran fisik barang dari gudang.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-white p-5 border border-gray-100 rounded-2xl shadow-sm flex items-center gap-4">
                    <div className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                        <PackageMinus className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Total Barang Keluar</p>
                        <p className="text-lg font-bold text-gray-900 mt-0.5 tabular-nums">{totalTransaksi.toLocaleString('id-ID')} Transaksi</p>
                        <p className="text-xs text-gray-400 mt-0.5">Sesuai filter yang aktif</p>
                    </div>
                </div>

                <div className="bg-white p-5 border border-gray-100 rounded-2xl shadow-sm flex items-center gap-4">
                    <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                        <Layers className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Total Volume Keluar</p>
                        <p className="text-lg font-bold text-gray-900 mt-0.5 tabular-nums">{totalQty.toLocaleString('id-ID')} Qty</p>
                        <p className="text-xs text-gray-400 mt-0.5">Akumulasi qty dari transaksi terfilter</p>
                    </div>
                </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-gray-100 bg-gray-50/50 flex flex-col lg:flex-row lg:items-end justify-between gap-4 print:hidden">
                    <div className="flex flex-wrap gap-3 items-end">
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">Pencarian</label>
                            <div className="relative flex items-center w-64">
                                <Search className="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none" />
                                <input
                                    type="text"
                                    placeholder="Cari Client, SPK, Item, atau Penerima"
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
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">Tujuan / Penerima</label>
                            <select
                                value={filterPenerima}
                                onChange={(e) => setFilterPenerima(e.target.value as 'ALL' | RecipientType)}
                                className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white text-gray-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            >
                                <option value="ALL">Semua Penerima</option>
                                <option value="PRODUKSI">Tukang / Produksi</option>
                                <option value="KLIEN">Klien</option>
                                <option value="INTERNAL">Stok / Internal</option>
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

                    <div className="flex items-center gap-2 shrink-0">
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

                <ScrollableTable ariaLabel="Tabel rekap barang keluar">
                <table className="min-w-full divide-y divide-gray-100 text-sm">
                    <thead className={`${STICKY_HEAD_CLASS} bg-gray-50/95 text-xs font-semibold uppercase tracking-wider text-gray-500 border-b border-gray-100`}>
                        <tr>
                            <th className="px-4 py-3 text-center w-12">No</th>
                            <th className="px-4 py-3 text-left">Informasi Barang</th>
                            <SortableTh label="Tujuan / Penerima" sortKey="clientName" sort={sort} onSort={toggle} className="px-4 py-3" align="left" />
                            <SortableTh label="SPK" sortKey="spk" sort={sort} onSort={toggle} className="px-4 py-3" align="right" />
                            <SortableTh label="Tanggal" sortKey="date" sort={sort} onSort={toggle} className="px-4 py-3" align="center" />
                            <th className="px-4 py-3 text-center">Jumlah</th>
                            <th className="px-4 py-3 text-center print:hidden">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                        {loading ? (
                            <tr>
                                <td colSpan={7} className="px-4 py-12 text-center text-gray-500">
                                    <div className="flex items-center justify-center gap-2.5">
                                        <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                                        <span>Memuat data laporan barang keluar...</span>
                                    </div>
                                </td>
                            </tr>
                        ) : error ? (
                            <tr>
                                <td colSpan={7} className="px-4 py-12 text-center text-red-500">
                                    <div className="flex flex-col items-center justify-center gap-2">
                                        <AlertCircle className="w-6 h-6 text-red-500" />
                                        <span className="font-semibold">{error}</span>
                                    </div>
                                </td>
                            </tr>
                        ) : tableRows.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="px-4 py-14 text-center">
                                    <div className="flex flex-col items-center justify-center gap-2">
                                        <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center">
                                            <Inbox className="w-6 h-6" />
                                        </div>
                                        <p className="text-sm font-medium text-gray-700">Tidak ada data barang keluar ditemukan.</p>
                                        <p className="text-xs text-gray-400">Coba ubah periode tanggal, penerima, atau kata kunci pencarian.</p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            tableRows.map(({ trx, line, no, firstLine }, index) => (
                                <tr key={`${trx.id}-${index}`} className="hover:bg-blue-50/30 transition-colors">
                                    {firstLine && (
                                        <td rowSpan={trx.lines.length} className="px-4 py-3 text-center text-gray-400 tabular-nums align-top">{no}</td>
                                    )}
                                    <td className="px-4 py-3">
                                        <span className="font-medium text-gray-900">{line.itemName}</span>
                                        <span className="block text-xs font-mono text-gray-400 mt-0.5">
                                            {line.itemCode ?? '-'}{line.locationCode ? ` (${line.locationCode})` : ''}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className="font-medium text-gray-900">{RECIPIENT_LABEL[trx.recipientType]}</span>
                                        <span className="block text-xs text-gray-400 mt-0.5">{trx.clientName}{line.pic ? ` - PIC ${line.pic}` : ''}</span>
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono font-semibold text-blue-600">{trx.spk}{firstLine && <span className="block"><BadgeDibatalkan row={trx} /></span>}</td>
                                    <td className="px-4 py-3 text-center text-gray-700 whitespace-nowrap">{displayDate(trx.date)}</td>
                                    <td className="px-4 py-3 text-center font-bold text-gray-900 tabular-nums">{line.qty.toLocaleString('id-ID')}</td>
                                    <td className="px-4 py-3 text-center print:hidden">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedDetail(trx)}
                                            className="inline-flex items-center justify-center gap-1.5 text-blue-600 hover:text-blue-700 font-medium text-xs bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors"
                                        >
                                            <Eye className="h-3.5 w-3.5" />
                                            <span>Detail</span>
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
                </ScrollableTable>

                <TableFooter total={report?.total ?? rows.length} unit="transaksi" />
            </div>

            {selectedDetail && (
                <Modal
                    title="Detail Pengeluaran Barang"
                    onClose={() => setSelectedDetail(null)}
                    footer={
                        <>
                            <BatalkanTransaksi
                                row={selectedDetail}
                                cancel={cancelOutbound}
                                label="barang keluar"
                                onDone={(updated) => { setSelectedDetail(updated); reload(); }}
                            />
                            <button
                                type="button"
                                onClick={() => setSelectedDetail(null)}
                                className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                            >
                                Tutup
                            </button>
                        </>
                    }
                >
                    <InfoPembatalan row={selectedDetail} />
                    <div className="text-sm">
                        <DetailRow label="SPK">
                            <span className="font-mono font-bold text-blue-600">{selectedDetail.spk}</span>
                        </DetailRow>
                        <DetailRow label="Tanggal">
                            <span className="font-medium text-gray-800">{displayDate(selectedDetail.date)}</span>
                        </DetailRow>
                        <DetailRow label="Client / Item">
                            <span className="font-medium text-gray-800">{selectedDetail.clientName} / {selectedDetail.itemName}</span>
                        </DetailRow>
                        <DetailRow label="Tujuan / Penerima">
                            <span className="font-medium text-gray-800">{RECIPIENT_LABEL[selectedDetail.recipientType]}</span>
                        </DetailRow>
                        <div className="pt-3">
                            <span className="text-gray-500 block mb-1.5">Barang</span>
                            <ul className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs text-gray-700 space-y-1.5">
                                {selectedDetail.lines.map((line, i) => (
                                    <li key={i} className="flex justify-between gap-2">
                                        <span>{line.itemCode ? `${line.itemCode} - ` : ''}{line.itemName}{line.locationCode ? ` (${line.locationCode})` : ''}</span>
                                        <span className="font-semibold whitespace-nowrap tabular-nums">{line.qty.toLocaleString('id-ID')} - PIC {line.pic}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        {selectedDetail.notes && (
                            <div className="pt-3">
                                <span className="text-gray-500 block mb-1.5">Catatan</span>
                                <p className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs text-gray-700 leading-relaxed">{selectedDetail.notes}</p>
                            </div>
                        )}
                    </div>
                </Modal>
            )}

        </div>
    )
}
