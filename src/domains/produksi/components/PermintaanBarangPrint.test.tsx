import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PermintaanBarang from '@/app/dashboard/produksi/transaksi/permintaan-barang/page';
import { AuthUserProvider } from '@/domains/auth/user-context';
import type { MaterialRequestDetail } from '@/domains/inventory/types';
import * as printApi from '@/domains/inventory/components/barang-keluar/cetak';
import { fail, installFakeApi, paged, type FakeRequest } from '@/test/fake-api';

vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard/produksi/transaksi/permintaan-barang' }));
// Perilaku cetak tetap diverifikasi saat fiturnya diaktifkan kembali.
vi.mock('@/domains/produksi/features', () => ({ PERMINTAAN_BARANG_ENABLED: true, PERMINTAAN_BARANG_PRINT_ENABLED: true }));
beforeEach(() => vi.spyOn(printApi, 'cetakBarangKeluar').mockResolvedValue(undefined));

const request = (id: number): MaterialRequestDetail => ({
  id, requestDate: '2026-12-03', spk: `SPK-${id}`, clientName: 'PT A', productionItem: `Produk ${id}`,
  toolGroup: 'Rudi', status: 'PENDING', notes: null, createdBy: 1,
  createdAt: '2026-12-03T00:00:00Z', updatedAt: '2026-12-03T00:00:00Z',
  lines: [{ itemId: id, itemCode: `BRG-${id}`, itemName: `Material ${id}`, unit: 'Lembar', locationCode: 'A01', qty: id }],
});
const row = (id: number) => ({ ...request(id), lineCount: 1 });
const mount = (permissions = ['material-request.view']) => render(
  <AuthUserProvider user={{ id: 1, username: 'produksi', email: 'p@example.test', roleId: 2, roleName: 'Produksi', domainCode: 'produksi', isSuperadmin: false, permissions }}>
    <PermintaanBarang />
  </AuthUserProvider>,
);
const check = (id: number) => screen.getByRole('checkbox', { name: `Centang permintaan ${id} (SPK-${id})` });

describe('checklist dan cetak permintaan Produksi', () => {
  it('mencetak hanya permintaan yang dicentang menggunakan detail tersimpan', async () => {
    const api = installFakeApi({
      'GET /api/v1/material-requests': paged([row(1), row(2)]),
      'GET /api/v1/material-requests/1': request(1),
    });
    mount();
    await screen.findByText('SPK-1');
    const headers = screen.getAllByRole('columnheader');
    expect(within(headers[0]).getByRole('checkbox')).toBeTruthy();
    expect(headers[1].textContent).toBe('No');
    fireEvent.click(check(1));
    expect(screen.getByText('1 permintaan dipilih')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Print' }));
    await screen.findByText('Dialog cetak dibuka untuk 1 permintaan: SPK-1 (#1).');
    expect(api.calls('GET /api/v1/material-requests/1')).toHaveLength(1);
    expect(api.calls('GET /api/v1/material-requests/2')).toHaveLength(0);
    expect(printApi.cetakBarangKeluar).toHaveBeenCalledWith([expect.objectContaining({
      tanggal: '2026-12-03', client: 'PT A', spk: 'SPK-1', namaItem: 'Produk 1',
      baris: [expect.objectContaining({ name: 'Material 1', code: 'BRG-1', unit: 'Lembar', qty: 1, pic: 'Rudi' })],
    })]);
    expect(api.all().every((call) => call.method === 'GET')).toBe(true);
  });

  it('checkbox header memilih halaman aktif dan pilihan dapat dibersihkan', async () => {
    installFakeApi({ 'GET /api/v1/material-requests': paged([row(1), row(2)]) });
    mount();
    await screen.findByText('SPK-1');
    const all = screen.getByRole('checkbox', { name: 'Centang semua permintaan di halaman ini' });
    fireEvent.click(all);
    expect(check(1)).toHaveProperty('checked', true);
    expect(check(2)).toHaveProperty('checked', true);
    expect(screen.getByText('2 permintaan dipilih')).toBeTruthy();
    fireEvent.click(all);
    expect(check(1)).toHaveProperty('checked', false);
    expect(check(2)).toHaveProperty('checked', false);
    fireEvent.click(check(2));
    fireEvent.click(screen.getByRole('button', { name: 'Bersihkan pilihan' }));
    expect(check(2)).toHaveProperty('checked', false);
    expect(screen.queryByText('1 permintaan dipilih')).toBeNull();
  });

  it('menjaga pilihan lintas halaman dan pencarian, termasuk saat hasil pencarian kosong', async () => {
    const api = installFakeApi({
      'GET /api/v1/material-requests': (req: FakeRequest) => req.query.get('search') ? paged([]) : paged([row(req.query.get('page') === '2' ? 21 : 1)], { total: 21 }),
      'GET /api/v1/material-requests/1': request(1),
      'GET /api/v1/material-requests/21': request(21),
    });
    mount();
    await screen.findByText('SPK-1');
    fireEvent.click(check(1));
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    await screen.findByText('SPK-21');
    fireEvent.click(check(21));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'tidak ada' } });
    await screen.findByText('Belum ada permintaan barang.');
    expect(screen.getByText('2 permintaan dipilih')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Print' })).toHaveProperty('disabled', false);
    fireEvent.click(screen.getByRole('button', { name: 'Print' }));
    await screen.findByText('Dialog cetak dibuka untuk 2 permintaan: SPK-1 (#1), SPK-21 (#21).');
    expect(printApi.cetakBarangKeluar).toHaveBeenCalledWith([
      expect.objectContaining({ spk: 'SPK-1' }), expect.objectContaining({ spk: 'SPK-21' }),
    ]);
    expect(api.calls('GET /api/v1/material-requests').some((call) => call.query.get('pageSize') === '100')).toBe(false);
  });

  it('tanpa pilihan mencetak seluruh hasil pencarian dari semua halaman API', async () => {
    const all = Array.from({ length: 101 }, (_, index) => row(index + 1));
    const details = Object.fromEntries(all.map((value) => [`GET /api/v1/material-requests/${value.id}`, request(value.id)]));
    const api = installFakeApi({
      ...details,
      'GET /api/v1/material-requests': (req: FakeRequest) => {
        const size = Number(req.query.get('pageSize'));
        const page = Number(req.query.get('page'));
        return paged(all.slice((page - 1) * size, page * size), { total: all.length, page, pageSize: size });
      },
    });
    mount();
    await screen.findByText('SPK-1');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'PT A' } });
    await waitFor(() => expect(api.calls('GET /api/v1/material-requests').at(-1)?.query.get('search')).toBe('PT A'));
    await screen.findByText('SPK-1');
    fireEvent.click(screen.getByRole('button', { name: 'Print' }));
    await waitFor(() => expect(printApi.cetakBarangKeluar).toHaveBeenCalledOnce());
    const printed = vi.mocked(printApi.cetakBarangKeluar).mock.calls[0][0];
    expect(Array.isArray(printed) && printed.map((value) => value.spk)).toEqual(all.map((value) => value.spk));
    const pages = api.calls('GET /api/v1/material-requests').filter((call) => call.query.get('pageSize') === '100');
    expect(pages.map((call) => call.query.get('page')).sort()).toEqual(['1', '2']);
    expect(pages.every((call) => call.query.get('search') === 'PT A')).toBe(true);
  });

  it('membatalkan cetak jika satu detail gagal dan melaporkan seluruh hasil', async () => {
    installFakeApi({
      'GET /api/v1/material-requests': paged([row(1), row(2)]),
      'GET /api/v1/material-requests/1': request(1),
      'GET /api/v1/material-requests/2': fail(404, 'Permintaan tidak ditemukan'),
    });
    mount();
    await screen.findByText('SPK-1');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Centang semua permintaan di halaman ini' }));
    fireEvent.click(screen.getByRole('button', { name: 'Print' }));
    const message = await screen.findByRole('alert');
    expect(message.textContent).toContain('Berhasil dimuat (1): SPK-1 (#1)');
    expect(message.textContent).toContain('Gagal dimuat (1): SPK-2 (#2): Permintaan tidak ditemukan');
    expect(printApi.cetakBarangKeluar).not.toHaveBeenCalled();
    expect(check(1)).toHaveProperty('checked', true);
    expect(check(2)).toHaveProperty('checked', true);
  });

  it('mempertahankan pilihan setelah dialog cetak gagal dan mendukung coba lagi', async () => {
    vi.mocked(printApi.cetakBarangKeluar).mockRejectedValueOnce(new Error('Printer tidak tersedia'));
    const api = installFakeApi({ 'GET /api/v1/material-requests': paged([row(1)]), 'GET /api/v1/material-requests/1': request(1) });
    mount();
    await screen.findByText('SPK-1');
    fireEvent.click(check(1));
    fireEvent.click(screen.getByRole('button', { name: 'Print' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Printer tidak tersedia');
    expect(check(1)).toHaveProperty('checked', true);
    fireEvent.click(screen.getByRole('button', { name: 'Print' }));
    await screen.findByText('Dialog cetak dibuka untuk 1 permintaan: SPK-1 (#1).');
    expect(printApi.cetakBarangKeluar).toHaveBeenCalledTimes(2);
    expect(api.all().every((call) => call.method === 'GET')).toBe(true);
  });

  it('menjaga izin Print dan checklist dengan material-request.view', async () => {
    const api = installFakeApi({});
    mount(['material-request.create']);
    expect(screen.queryByRole('button', { name: 'Print' })).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(api.all()).toHaveLength(0);
  });

  it('mengunci pilihan dan mencegah cetak ganda saat cetak sedang diproses', async () => {
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => { finish = resolve; });
    vi.mocked(printApi.cetakBarangKeluar).mockImplementation(() => pending);
    const api = installFakeApi({ 'GET /api/v1/material-requests': paged([row(1)]), 'GET /api/v1/material-requests/1': request(1) });
    mount();
    await screen.findByText('SPK-1');
    fireEvent.click(check(1));
    const button = screen.getByRole('button', { name: 'Print' });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(printApi.cetakBarangKeluar).toHaveBeenCalledOnce());
    expect(check(1)).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Bersihkan pilihan' })).toHaveProperty('disabled', true);
    expect(api.calls('GET /api/v1/material-requests/1')).toHaveLength(1);
    finish();
    await screen.findByText('Dialog cetak dibuka untuk 1 permintaan: SPK-1 (#1).');
  });
});
