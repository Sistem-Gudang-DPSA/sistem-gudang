import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fail, installFakeApi, paged, type FakeRequest } from '@/test/fake-api';
import RekapPembelianPurchasing from '@/domains/purchasing/components/RekapPembelian';
import RekapPembelianPpic from '@/domains/ppic/components/RekapPembelian';

const request = (id: number) => ({
  id, type: 'purchase-request', status: 'approved', currentStepOrder: 2, createdAt: '2026-01-01T00:00:00Z',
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
    expect(screen.getByRole('columnheader', { name: 'Permintaan' })).not.toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Divisi Pengajuan' })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Detail Barang' })).toBeNull();
    expect(api.calls('GET /api/v1/purchase-orders')).toHaveLength(0);
  });
});

describe('kolom pengajuan dan barang Purchasing', () => {
  it('memisahkan divisi dari seluruh rincian barang dan mempertahankan catatan permintaan', async () => {
    const api = installFakeApi({
      'GET /api/v1/approvals': paged([
        { ...request(7), payload: { ...request(7).payload, bagian: 'PPIC', notes: 'Kebutuhan segera', items: [
          { namaBarang: 'Triplex 2mm', qty: 123, satuan: 'Lembar', proyek: 'Proyek A' },
          { namaBarang: 'Paku', qty: 5, satuan: 'Kg', proyek: 'Proyek B' },
        ] } },
        { ...request(8), payload: { ...request(8).payload, bagian: 'Gudang', items: [
          { namaBarang: 'Triplex 2mm', qty: 20, satuan: 'Lembar', proyek: 'Proyek C' },
        ] } },
      ]),
      'GET /api/v1/purchase-orders': paged([]),
    });
    render(<RekapPembelianPurchasing />);
    await screen.findByText('PPIC');
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['No', 'Tanggal', 'Divisi Pengajuan', 'Detail Barang', 'Status', 'Kedatangan', 'Aksi']);
    expect(screen.queryByRole('columnheader', { name: 'Permintaan' })).toBeNull();
    const rows = screen.getAllByRole('row').slice(1);
    const ppic = within(rows[0]).getAllByRole('cell');
    expect(ppic).toHaveLength(7);
    expect(ppic[2].textContent).toBe('PPIC');
    expect(within(ppic[3]).getByText('2 barang')).not.toBeNull();
    expect(within(ppic[3]).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Triplex 2mm — 123 Lembar', 'Paku — 5 Kg']);
    expect(within(ppic[3]).getByText('Kebutuhan segera')).not.toBeNull();
    expect(within(ppic[6]).getByRole('link', { name: 'Lihat Permintaan' }).getAttribute('href')).toBe('/dashboard/purchasing/laporan/rekap-pembelian/permintaan-pembelian/7');
    const gudang = within(rows[1]).getAllByRole('cell');
    expect(gudang[2].textContent).toBe('Gudang');
    expect(within(gudang[3]).getByText('1 barang')).not.toBeNull();
    expect(within(gudang[3]).getByText('Triplex 2mm — 20 Lembar')).not.toBeNull();
    expect(api.calls('GET /api/v1/approvals')).toHaveLength(1);
  });

  it.each([null, {}, { bagian: ' ' }])('menampilkan pengganti saat divisi atau barang tidak tersedia: %j', async (payload) => {
    installFakeApi({ 'GET /api/v1/approvals': paged([{ ...request(7), payload }]), 'GET /api/v1/purchase-orders': paged([]) });
    render(<RekapPembelianPurchasing />);
    const detail = await screen.findByText('0 barang');
    const cells = within(detail.closest('tr')!).getAllByRole('cell');
    expect(cells).toHaveLength(7);
    expect(cells[2].textContent).toBe('-');
    expect(within(cells[3]).queryByRole('listitem')).toBeNull();
  });
});

describe.each([
  ['Purchasing', RekapPembelianPurchasing, 7],
  ['PPIC', RekapPembelianPpic, 5],
] as const)('jumlah kolom rekap %s', (_division, Component, columnCount) => {
  it('menyesuaikan rentang kolom saat memuat dan saat data kosong', async () => {
    installFakeApi({ 'GET /api/v1/approvals': paged([]) });
    render(<Component />);
    expect(screen.getByText('Memuat data...').closest('td')?.colSpan).toBe(columnCount);
    expect((await screen.findByText('Data tidak ditemukan.')).closest('td')?.colSpan).toBe(columnCount);
  });

  it('menyesuaikan rentang kolom saat gagal memuat', async () => {
    installFakeApi({ 'GET /api/v1/approvals': fail(500, 'Gagal memuat permintaan') });
    render(<Component />);
    expect((await screen.findByText('Gagal memuat permintaan')).closest('td')?.colSpan).toBe(columnCount);
  });
});

describe('filter permintaan pembelian Purchasing', () => {
  it('mengirim tanggal ke API dan menyaring status serta kedatangan', async () => {
    const api = installFakeApi({
      'GET /api/v1/approvals': paged([request(7), { ...request(8), status: 'rejected' }, request(9)]),
      'GET /api/v1/purchase-orders': (req: FakeRequest) => {
        const id = req.query.get('approvalRequestId');
        const all = [po(1, 'RECEIVED', 7), po(2, 'ISSUED', 9)];
        return paged(id ? all.filter((o) => o.approvalRequestId === Number(id)) : all);
      },
    });
    render(<RekapPembelianPurchasing />);
    await screen.findByText('Sudah datang semua');
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter status' }), { target: { value: 'Disetujui' } });
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(3));
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter kedatangan' }), { target: { value: 'Belum datang semua' } });
    await waitFor(() => expect(screen.getAllByRole('link', { name: 'Lihat Permintaan' }).map((a) => a.getAttribute('href')))
      .toEqual(['/dashboard/purchasing/laporan/rekap-pembelian/permintaan-pembelian/9']));
    fireEvent.change(screen.getAllByRole('combobox')[2], { target: { value: '2026' } });
    await waitFor(() => expect(api.calls('GET /api/v1/approvals').at(-1)!.query.get('startDate')).toBe('2026-01-01'));
  });

  it('PPIC tidak mendapat tombol Filter', () => {
    installFakeApi({ 'GET /api/v1/approvals': paged([]) });
    render(<RekapPembelianPpic />);
    expect(screen.queryByRole('button', { name: /Filter/ })).toBeNull();
  });
});
