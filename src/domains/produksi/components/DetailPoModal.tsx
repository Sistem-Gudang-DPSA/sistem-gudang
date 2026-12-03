"use client";

import { QC_STATUS } from "@/domains/inventory/status";
import { displayDate } from "@/domains/inventory/date";
import type { StatusQc } from "@/domains/inventory/types";
import { formatAngka, formatTanggal } from "@/domains/ppic/data/dokubah";
import { PO_STATUS_LABEL } from "@/domains/purchasing/components/POBarang";
import type { PurchaseOrder, PurchaseOrderLine } from "@/domains/purchasing/types";
import Modal from "@/shared/components/Modal";

// Detail satu baris PO beserta riwayat penerimaannya. Hanya lihat, tanpa harga.
export default function DetailPoModal({ po, line, onClose }: { po: PurchaseOrder; line: PurchaseOrderLine; onClose: () => void }) {
  const info: [string, string][] = [
    ["Nomor PO", po.nomorPo],
    ["Tanggal PO", formatTanggal(po.tanggalPo)],
    ["Supplier", po.supplierName],
    ["Status", PO_STATUS_LABEL[po.status] ?? po.status],
    ["Kode Barang", line.kodeBarang],
    ["Nama Barang", line.namaBarang],
    ["Satuan", line.satuan],
    ["No SPK", line.noSpk || "-"],
    ["Qty PO", formatAngka(line.jumlah)],
    ["Diterima", formatAngka(line.qtyReceived ?? 0)],
    ["Sisa", formatAngka(line.sisa ?? line.jumlah)],
  ];
  const receipts = line.receipts ?? [];

  return (
    <Modal title="Detail Barang PO" size="lg" onClose={onClose}>
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        {info.map(([label, value]) => (
          <div key={label}><dt className="text-gray-500">{label}</dt><dd className="font-semibold text-gray-900">{value}</dd></div>
        ))}
      </dl>
      <h3 className="mb-2 mt-6 text-sm font-bold text-gray-900">Riwayat Penerimaan</h3>
      {receipts.length === 0 ? <p className="text-sm text-gray-400">Belum ada penerimaan.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>{["Tanggal Datang", "Qty", "Status QC", "No Referensi"].map((label) => <th key={label} scope="col" className="px-4 py-2">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {receipts.map((receipt) => (
                <tr key={receipt.inboundId}>
                  <td className="px-4 py-2">{displayDate(receipt.date)}</td>
                  <td className="px-4 py-2">{formatAngka(receipt.qtyArrived)}</td>
                  <td className="px-4 py-2">{QC_STATUS[receipt.statusQc as StatusQc]?.label ?? receipt.statusQc ?? "-"}</td>
                  <td className="px-4 py-2">{receipt.referenceNo || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
