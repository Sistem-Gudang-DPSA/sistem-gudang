import type { MaterialRequestDetail } from '@/domains/inventory/types';
import { cetakBarangKeluar, dataCetakDariTrx } from '@/domains/inventory/components/barang-keluar/cetak';

export function cetakPermintaanBarang(requests: MaterialRequestDetail[]) {
  return cetakBarangKeluar(requests.map((request) => dataCetakDariTrx({
    recipientType: request.recipientType ?? 'PRODUKSI',
    tanggal: request.requestDate,
    client: request.clientName,
    spk: request.spk,
    namaItem: request.productionItem,
    baris: request.lines.map((line, index) => ({
      name: line.itemName,
      code: line.itemCode,
      unit: line.unit,
      qty: line.qty,
      pic: request.toolGroup,
      keterangan: index === 0 && request.notes ? `Catatan permintaan: ${request.notes}` : undefined,
    })),
  })));
}
