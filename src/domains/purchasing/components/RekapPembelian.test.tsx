import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { installFakeApi, paged, type FakeRequest } from '@/test/fake-api';
import RekapPembelianPurchasing from '@/domains/purchasing/components/RekapPembelian';
import RekapPembelianPpic from '@/domains/ppic/components/RekapPembelian';

const request = (id: number) => ({
  id, type: 'purchase-request', status: 'approved', currentStepOrder: 3, createdAt: '2026-01-01T00:00:00Z',
  payload: { bagian: 'Gudang', namaPemohon: 'A', tanggalPengajuan: '2026-01-01', items: [] },
});
const po = (id: number, status: string, approvalRequestId: number) => ({ id, nomorPo: `PO-${id}`, status, approvalRequestId });

describe('RekapPembelian link per divisi', () => {
  it('purchasing', async () => {
    installFakeApi({
      'GET /api/v1/approvals': paged([request(7)]),
      'GET /api/v1/purchase-orders': paged([po(1, 'RECEIVED', 7)]),
    });
    render(<RekapPembelianPurchasing />);
    expect(screen.getByRole('heading', { level: 1, name: 'DAFTAR PERMINTAAN PEMBELIAN' })).toBeTruthy();
    expect(screen.getByText('Kelola pengajuan permintaan pembelian barang.')).toBeTruthy();
    expect((await screen.findByText('Lihat Permintaan')).getAttribute('href')).toBe(
      '/dashboard/purchasing/laporan/rekap-pembelian/permintaan-pembelian/7',
    );
    expect(screen.getByRole('columnheader', { name: 'Kedatangan' })).not.toBeNull();
    expect(await screen.findByText('Sudah datang semua')).not.toBeNull();
  });

  it('purchasing menandai PO yang belum diterima lengkap', async () => {
    installFakeApi({
      'GET /api/v1/approvals': paged([request(7), request(8), request(9)]),
      'GET /api/v1/purchase-orders': (req: FakeRequest) => {
        const id = Number(req.query.get('approvalRequestId'));
        if (id === 7) return paged([po(1, 'RECEIVED', 7), po(2, 'RECEIVED', 7)]);
        if (id === 8) return paged([po(3, 'ISSUED', 8)]);
        return paged([]);
      },
    });
    render(<RekapPembelianPurchasing />);
    expect(await screen.findByText('Sudah datang semua')).not.toBeNull();
    expect(await screen.findByText('Belum datang semua')).not.toBeNull();
    expect(await screen.findByText('Belum dipesan')).not.toBeNull();
  });

  it('ppic', async () => {
    const api = installFakeApi({ 'GET /api/v1/approvals': paged([request(7)]) });
    render(<RekapPembelianPpic />);
    expect(screen.getByRole('heading', { level: 1, name: 'DAFTAR PERMINTAAN PEMBELIAN' })).toBeTruthy();
    expect(screen.getByText('Kelola pengajuan permintaan pembelian barang.')).toBeTruthy();
    expect((await screen.findByText('Lihat Permintaan')).getAttribute('href')).toBe(
      '/dashboard/ppic/laporan/rekap-pembelian/permintaan-pembelian/7',
    );
    expect(screen.queryByRole('columnheader', { name: 'Kedatangan' })).toBeNull();
    expect(api.calls('GET /api/v1/purchase-orders')).toHaveLength(0);
  });
});
