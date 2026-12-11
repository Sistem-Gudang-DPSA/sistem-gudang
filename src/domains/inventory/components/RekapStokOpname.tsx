"use client";

import React, { useState } from "react";
import { Search, Loader2, Eye, AlertCircle, ClipboardList, X } from "lucide-react";
import { listStockOpname } from "@/domains/inventory/api";
import { displayDate } from "@/domains/inventory/date";
import { useApiData } from "@/shared/lib/use-api-data";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Pagination from "@/shared/components/Pagination";
import SortableTh, { useSort } from "@/shared/components/SortableTh";

const PAGE_SIZE = 20;

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export default function RekapStokOpname() {

    const [searchQuery, setSearchQuery] = useState("");
    const [filterDate, setFilterDate] = useState<string>("");
    const pathname = usePathname();

    // Stock opname is per month, so the date input narrows to that month and year.
    const filters = {
        search: searchQuery || undefined,
        year: filterDate ? Number(filterDate.slice(0, 4)) : undefined,
        month: filterDate ? Number(filterDate.slice(5, 7)) : undefined,
    };

    const { sort, toggle, params: sortParams } = useSort();
    // a filter or sort change starts again from page 1
    const filterKey = JSON.stringify({ ...filters, ...sortParams });
    const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
    const page = pageState.key === filterKey ? pageState.page : 1;
    const setPage = (next: number) => setPageState({ key: filterKey, page: next });

    const { data: report, loading: isLoading, error: errorMessage } = useApiData(
        () => listStockOpname({ ...filters, ...sortParams, page, pageSize: PAGE_SIZE }),
        `${filterKey}|${page}`,
        "Gagal memuat rekap stok opname.",
    );
    const filteredData = report?.rows ?? [];

    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10 space-y-6">
            <div>
                <h1 className="text-xl font-bold tracking-tight text-gray-900 uppercase">REKAP STOK OPNAME</h1>
                <p className="text-gray-500 text-sm mt-1">Monitor dan kelola jumlah barang sistem dan fisik.</p>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-gray-100 bg-gray-50/50 flex flex-wrap items-end justify-between gap-4">
                    <div className="flex flex-wrap gap-3 items-end">
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">Pencarian</label>
                            <div className="relative flex items-center w-64">
                                <Search className="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none" />
                                <input
                                    type="text"
                                    placeholder="Cari Auditor, Nama"
                                    value={searchQuery}
                                    maxLength={100}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="border border-gray-200 rounded-xl pl-9 pr-8 py-2 text-sm w-full bg-white text-gray-800 placeholder:text-gray-400 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        aria-label="Hapus pencarian"
                                        onClick={() => setSearchQuery("")}
                                        className="absolute right-2.5 text-gray-400 hover:text-gray-600"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">Periode Tanggal</label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="date"
                                    value={filterDate}
                                    onChange={(e) => setFilterDate(e.target.value)}
                                    className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white text-gray-700 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                />
                                {filterDate && (
                                    <button
                                        type="button"
                                        onClick={() => setFilterDate("")}
                                        className="text-xs font-semibold text-gray-500 hover:text-gray-700 px-2 py-1"
                                    >
                                        Reset
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 tabular-nums">
                        {(report?.total ?? 0).toLocaleString("id-ID")} sesi opname
                    </span>
                </div>

                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-100 text-sm">
                        <thead className="bg-gray-50/95 text-xs font-semibold uppercase tracking-wider text-gray-500 border-b border-gray-100">
                            <tr>
                                <th className="px-4 py-3 text-center w-12">No</th>
                                <SortableTh label="Stock Opname" sortKey="period" sort={sort} onSort={toggle} className="px-4 py-3" align="left" />
                                <SortableTh label="Tanggal" sortKey="createdAt" sort={sort} onSort={toggle} className="px-4 py-3" align="center" />
                                <SortableTh label="Auditor" sortKey="createdBy" sort={sort} onSort={toggle} className="px-4 py-3" align="center" />
                                <th className="px-4 py-3 text-center">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {isLoading ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-12 text-center text-gray-500">
                                <div className="flex items-center justify-center gap-2.5">
                                    <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                                    <span>Memuat data rekap stok opname...</span>
                                </div>
                                </td>
                            </tr>
                            ) : errorMessage ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-12 text-center text-red-500">
                                <div className="flex flex-col items-center justify-center gap-2">
                                    <AlertCircle className="w-6 h-6 text-red-500" />
                                    <span className="font-semibold">{errorMessage}</span>
                                </div>
                                </td>
                            </tr>
                            ) : filteredData.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-14 text-center">
                                    <div className="flex flex-col items-center justify-center gap-2">
                                        <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center">
                                            <ClipboardList className="w-6 h-6" />
                                        </div>
                                        <p className="text-sm font-medium text-gray-700">Tidak ada data stok opname ditemukan.</p>
                                        <p className="text-xs text-gray-400">Coba ubah periode tanggal atau kata kunci pencarian.</p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            filteredData.map((item, index) => (
                            <tr key={item.id} className="hover:bg-blue-50/30 transition-colors">
                            <td className="px-4 py-3 text-center text-gray-400 tabular-nums">{(page - 1) * PAGE_SIZE + index + 1}</td>
                            <td className="px-4 py-3 text-gray-900 font-medium">Stok Opname {BULAN[item.month - 1]} {item.year}</td>
                            <td className="px-4 py-3 text-center font-mono text-xs font-semibold text-blue-600 whitespace-nowrap">
                                {displayDate(item.createdAt)}
                            </td>
                            <td className="px-4 py-3 text-center">
                                <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                                    User #{item.createdBy}
                                </span>
                            </td>
                            <td className="px-4 py-3 text-center">
                                <Link
                                href={`${pathname}/${item.id}`}
                                className="inline-flex items-center justify-center gap-1.5 text-blue-600 hover:text-blue-700 font-medium text-xs bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors"
                                >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Detail</span>
                                </Link>
                            </td>
                            </tr>
                        ))
                        )}
                        </tbody>
                    </table>
                </div>

                <Pagination page={page} pageSize={PAGE_SIZE} total={report?.total ?? 0} onPageChange={setPage} />
            </div>
        </div>
    )
}