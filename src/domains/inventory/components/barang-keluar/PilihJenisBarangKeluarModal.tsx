import Modal from "@/shared/components/Modal";
import { ArrowRight, ClipboardList, Warehouse } from "lucide-react";
import type { ModeKeluar } from "./types";

export default function PilihJenisBarangKeluarModal({ label = "Barang Keluar", onClose, onSelect }: {
  label?: string;
  onClose: () => void;
  onSelect: (mode: ModeKeluar) => void;
}) {
  return (
        <Modal title={<span className="normal-case text-lg tracking-normal">Pilih Jenis {label}</span>} onClose={onClose} size="md">
          <p className="-mt-3 mb-5 text-sm text-gray-500">Pilih jenis transaksi yang ingin dicatat.</p>
          <div className="flex flex-col gap-3">
            <button type="button" aria-label={`${label} SPK`} onClick={() => onSelect("spk")}
              className="group flex w-full items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 text-left transition-colors hover:border-orange-300 hover:bg-orange-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 focus-visible:ring-offset-2">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                <ClipboardList aria-hidden="true" className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-gray-900">{label} SPK</span>
                <span className="mt-1 block text-xs leading-relaxed text-gray-500">Untuk kebutuhan produksi berdasarkan SPK.</span>
              </span>
              <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-gray-300 transition-colors group-hover:text-orange-500" />
            </button>
            <button type="button" aria-label={`${label} Stok / Internal`} onClick={() => onSelect("stok")}
              className="group flex w-full items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 text-left transition-colors hover:border-orange-300 hover:bg-orange-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 focus-visible:ring-offset-2">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <Warehouse aria-hidden="true" className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-gray-900">{label} Stok / Internal</span>
                <span className="mt-1 block text-xs leading-relaxed text-gray-500">Untuk stok atau kebutuhan internal.</span>
              </span>
              <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-gray-300 transition-colors group-hover:text-orange-500" />
            </button>
          </div>
        </Modal>
  );
}
