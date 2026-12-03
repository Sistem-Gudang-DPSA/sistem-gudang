"use client";

import { getStockCard } from "@/domains/inventory/api";
import { displayDate } from "@/domains/inventory/date";
import ItemPhoto from "@/domains/inventory/components/ItemPhoto";
import { buildKartu } from "@/domains/inventory/components/KartuStok";
import type { ItemListRow } from "@/domains/inventory/types";
import { formatAngka } from "@/domains/ppic/data/dokubah";
import Modal from "@/shared/components/Modal";
import { useApiData } from "@/shared/lib/use-api-data";

const TIPE = { MASUK: "Masuk", KELUAR: "Keluar", PENYESUAIAN: "Penyesuaian" };
const HEADERS = ["Tanggal", "Mutasi", "Masuk", "Keluar", "Saldo", "SPK / Proyek"];

// Detail barang dan riwayat mutasinya (kartu stok). Hanya lihat, tanpa harga.
export default function DetailBarangModal({ item, onClose }: { item: ItemListRow; onClose: () => void }) {
  const { data, loading, error } = useApiData(() => getStockCard(item.id), `produksi-kartu|${item.id}`, "Gagal memuat riwayat mutasi.");
  const rows = data && !loading && !error ? buildKartu(data).rows : [];
  const info: [string, string][] = [
    ["Kode Barang", item.code ?? "-"],
    ["Nama Barang", item.name],
    ["Keterangan", item.detail || "-"],
    ["Kategori", item.category],
    ["Satuan", item.unit],
    ["Stok Saat Ini", formatAngka(item.stock)],
    ["Stok Minimum", item.minimumStock == null ? "-" : formatAngka(item.minimumStock)],
    ["Lokasi", item.locationCode ?? "-"],
  ];

  return (
    <Modal title="Detail Barang" size="xl" onClose={onClose}>
      <div className="mb-4"><ItemPhoto item={item} /></div>
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        {info.map(([label, value]) => (
          <div key={label}><dt className="text-gray-500">{label}</dt><dd className="font-semibold text-gray-900">{value}</dd></div>
        ))}
      </dl>
      <h3 className="mb-2 mt-6 text-sm font-bold text-gray-900">Riwayat Mutasi</h3>
      {loading && <p role="status" className="text-sm text-gray-400">Memuat riwayat...</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {!loading && !error && rows.length === 0 && <p className="text-sm text-gray-400">Belum ada mutasi.</p>}
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>{HEADERS.map((label) => <th key={label} scope="col" className="px-4 py-2">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2">{displayDate(row.date)}</td>
                  <td className="px-4 py-2">{TIPE[row.type]}</td>
                  <td className="px-4 py-2">{row.qtyIn ? formatAngka(row.qtyIn) : "-"}</td>
                  <td className="px-4 py-2">{row.qtyOut ? formatAngka(row.qtyOut) : "-"}</td>
                  <td className="px-4 py-2">{formatAngka(row.saldo)}</td>
                  <td className="px-4 py-2">{[row.spk, row.project].filter(Boolean).join(" · ") || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
