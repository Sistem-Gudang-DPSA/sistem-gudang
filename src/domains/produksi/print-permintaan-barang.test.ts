import { describe, expect, it, vi } from 'vitest';
import { cetakPermintaanBarang } from './print-permintaan-barang';
import type { MaterialRequestDetail } from '@/domains/inventory/types';
import * as printHtml from '@/shared/lib/print-html';

const request: MaterialRequestDetail = {
  id: 1, requestDate: '2026-12-03', spk: 'SPK-1', clientName: 'PT A', productionItem: 'Meja',
  toolGroup: 'Rudi', status: 'PENDING', notes: 'Untuk rangka', createdBy: 1,
  createdAt: '2026-12-03T00:00:00Z', updatedAt: '2026-12-03T00:00:00Z',
  lines: [{ itemId: 1, itemCode: 'BRG-1', itemName: 'Triplex', unit: 'Lembar', locationCode: 'A01', qty: 2 }],
};

describe('template cetak permintaan barang', () => {
  it('memakai kop, tabel, dan tanda tangan Barang Keluar untuk permintaan SPK dan internal', async () => {
    const print = vi.spyOn(printHtml, 'cetakHtml').mockResolvedValue(undefined);
    await cetakPermintaanBarang([request, { ...request, id: 2, spk: 'STOK-123', clientName: 'Internal', recipientType: 'INTERNAL' }]);
    expect(print).toHaveBeenCalledOnce();
    const html = print.mock.calls[0][0];
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelectorAll('.lembar')).toHaveLength(2);
    expect(html).toContain('A4 landscape');
    for (const form of doc.querySelectorAll('.lembar')) {
      expect(form.querySelector('h1')?.textContent).toBe('SK PERMINTAAN BARANG');
      expect(form.querySelector('.kode-dokumen')?.textContent).toContain('010');
      expect(form.querySelector('.kode-dokumen')?.textContent).toContain('Rev:00');
      expect(form.querySelector('.informasi')?.textContent).toContain('Meja');
      expect(form.querySelector('.informasi')?.textContent).toContain('Rudi');
      expect(form.querySelector('.informasi')?.textContent).toContain('03-12-2026');
      const row = form.querySelector('.material tbody tr');
      expect(row?.textContent).toContain('Triplex');
      expect(row?.textContent).toContain('Lembar');
      expect(row?.children[4].textContent).toBe('2');
      expect(form.querySelector('.material thead')?.textContent).toContain('Pengambilan');
      expect(form.querySelector('.material tbody')?.textContent).toContain('Catatan permintaan: Untuk rangka');
      expect(form.querySelector('.tanda-tangan')?.textContent).toContain('TUKANG');
      expect(form.querySelector('.tanda-tangan')?.textContent).toContain('KA. PROD');
      expect(form.querySelector('.tanda-tangan')?.textContent).toContain('PPIC');
      expect(form.querySelector('.tanda-tangan')?.textContent).toContain('GUDANG');
    }
    expect(doc.querySelectorAll('.informasi')[0].textContent).toContain('NO. SPK');
    expect(doc.querySelectorAll('.informasi')[1].textContent).toContain('ID STOK/INTERNAL');
    expect(doc.querySelectorAll('.informasi')[1].textContent).toContain('STOK-123');
  });

  it('mempertahankan semua material pada lembar lanjutan dan mengamankan teks dari markup', async () => {
    const print = vi.spyOn(printHtml, 'cetakHtml').mockResolvedValue(undefined);
    await cetakPermintaanBarang([{ ...request, notes: '<script>bad()</script>', productionItem: '<b>Meja</b>', lines: Array.from({ length: 7 }, (_, index) => ({ ...request.lines[0], itemId: index + 1, itemName: `Material ${index + 1}` })) }]);
    const doc = new DOMParser().parseFromString(print.mock.calls[0][0], 'text/html');
    expect(doc.querySelectorAll('.lembar')).toHaveLength(2);
    expect(doc.querySelectorAll('.material tbody tr')).toHaveLength(7);
    expect(doc.querySelector('script')).toBeNull();
    expect(doc.querySelector('.informasi b')).toBeNull();
    expect(doc.body.textContent).toContain('<b>Meja</b>');
    expect(doc.body.textContent).toContain('Catatan permintaan: <script>bad()</script>');
    expect(doc.body.textContent).toContain('Material 7');
  });
});
