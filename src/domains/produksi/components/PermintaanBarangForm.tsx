"use client";

import { useRef } from 'react';
import { useCan } from '@/domains/auth/user-context';
import { createMaterialRequest } from '@/domains/inventory/api';
import type { MaterialRequestDetail } from '@/domains/inventory/types';
import { useItemSearch } from '@/domains/inventory/use-item-search';
import PilihJenisBarangKeluarModal from '@/domains/inventory/components/barang-keluar/PilihJenisBarangKeluarModal';
import FormBarangKeluarModal from '@/domains/inventory/components/barang-keluar/modals/FormBarangKeluarModal';
import PreviewBarangKeluarModal from '@/domains/inventory/components/barang-keluar/modals/PreviewBarangKeluarModal';
import { useFormBarangKeluar } from '@/domains/inventory/components/barang-keluar/useFormBarangKeluar';

type Props = {
  onCancel: () => void;
  onSaved: (request: MaterialRequestDetail) => void;
  onActionError: (message: string) => void;
};

export default function PermintaanBarangForm(props: Props) {
  const canCreate = useCan('material-request.create');
  return canCreate ? <FormBody {...props} /> : <p role="alert">Anda tidak memiliki izin untuk membuat permintaan barang.</p>;
}

function FormBody({ onCancel, onSaved, onActionError }: Props) {
  const itemSearch = useItemSearch();
  const saved = useRef<MaterialRequestDetail | null>(null);
  const f = useFormBarangKeluar({
    itemSearch,
    setActionError: onActionError,
    reload: () => { if (saved.current) onSaved(saved.current); },
    saveRequest: async (form, mode, key) => {
      saved.current = await createMaterialRequest({
        requestDate: form.tanggal,
        recipientType: mode === 'stok' ? 'INTERNAL' : 'PRODUKSI',
        spk: mode === 'stok' ? form.stockId.trim() : form.spk,
        productionItem: form.namaItem.trim(),
        toolGroup: form.namaPengambil.trim(),
        lines: form.baris.map((line) => ({ itemId: line.itemId!, qty: Number(line.qty) })),
      }, key);
    },
  });

  return <>
    {!f.isOpen && <PilihJenisBarangKeluarModal label="Permintaan Barang" onClose={onCancel} onSelect={f.open} />}
    {f.isOpen && !f.previewOpen && <FormBarangKeluarModal
      f={{ ...f, close: () => { if (!f.saving) { f.close(); onCancel(); } } }}
      itemSearch={itemSearch}
      requestMode
      onBack={() => { if (!f.saving) f.close(); }}
    />}
    {f.previewOpen && <PreviewBarangKeluarModal
      form={f.form}
      mode={f.modeKeluar}
      saving={f.saving}
      disabled={false}
      cetak={f.previewCetak}
      error={f.modalError}
      onBack={f.kembaliEdit}
      onConfirm={f.konfirmasiSimpan}
      requestMode
    />}
  </>;
}
