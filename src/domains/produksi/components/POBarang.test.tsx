import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { installFakeApi, paged } from '@/test/fake-api';
import { downloadBlob } from '@/shared/lib/download';
import { AuthUserProvider } from '@/domains/auth/user-context';
import type { AuthUser } from '@/domains/auth/types';
import RealisasiSPK from './POBarang';

vi.mock('@/shared/lib/download', () => ({ downloadBlob: vi.fn() }));

const po = {
  id: 1, nomorPo: 'PO-1', tanggalPo: '2026-05-01T00:00:00Z', supplierName: 'Supplier A', status: 'PARTIALLY_RECEIVED',
  barang: [{ id: 11, noSpk: 'SPK-9', kodeBarang: 'BRG-1', namaBarang: 'Triplex', satuan: 'lbr', jumlah: 10, qtyReceived: 4, sisa: 6, receipts: [{ inboundId: 3, date: '2026-05-04', qtyArrived: 4, statusQc: 'PASS', referenceNo: 'SJ-77', createdAt: '2026-05-04T00:00:00Z' }] }],
};

describe('produksi RealisasiSPK', () => {
  it('lists PO items with received and remaining quantity, view only', async () => {
    installFakeApi({ 'GET /api/v1/purchase-orders': paged([po]), 'GET /api/v1/purchase-orders/1': po });
    render(<RealisasiSPK />);
    const row = (await screen.findByText('Triplex')).closest('tr')!;
    expect([...row.cells].map((c) => c.textContent)).toEqual(
      expect.arrayContaining(['PO-1', 'SPK-9', 'BRG-1', '10', '4', '6', 'Supplier A', 'Diterima Sebagian']),
    );
    expect(row.querySelectorAll('a, button, input')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Lihat Detail Triplex PO-1' }));
    expect(screen.getByRole('dialog').textContent).toContain('SJ-77');
    expect(screen.getByRole('dialog').textContent).not.toMatch(/harga/i);
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    fireEvent.click(screen.getByRole('button', { name: /excel/i }));
    expect(downloadBlob).toHaveBeenCalled();
  });

  it('does not request POs without purchase-order.view', () => {
    const api = installFakeApi({});
    const user = { isSuperadmin: false, permissions: ['report.view'] } as unknown as AuthUser;
    render(<AuthUserProvider user={user}><RealisasiSPK /></AuthUserProvider>);
    expect(screen.getByRole('alert').textContent).toMatch(/tidak memiliki izin/);
    expect(api.calls('GET /api/v1/purchase-orders')).toHaveLength(0);
  });
});
