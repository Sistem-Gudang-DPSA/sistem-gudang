import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { fail, installFakeApi } from '@/test/fake-api';
import { AuthUserProvider } from '@/domains/auth/user-context';
import type { AuthUser } from '@/domains/auth/types';
import ItemReceiptDetail from './ItemReceiptDetail';

const route = vi.hoisted(() => ({ id: '2' }));
vi.mock('next/navigation', () => ({ useParams: () => route }));

const item = { id: 2, code: 'LEM014', name: 'Kayu Lapis', unit: 'lembar', stock: 30 };
const receipt = (over: Record<string, unknown>) => ({ id: 1, date: '2026-11-18', source: 'INBOUND', qty: 25, remainingQty: 20, unitPrice: 1000, supplierId: 7, supplierName: 'PT Kayu', referenceNo: null, ...over });
const data = {
  item,
  stockValue: 25000,
  receipts: [
    receipt({}),
    receipt({ id: 2, date: '2026-11-02', qty: 10, remainingQty: 5, unitPrice: 1000, supplierId: 8, supplierName: 'CV Lain' }),
    receipt({ id: 3, date: '2026-10-01', source: 'OPENING', qty: 5, remainingQty: 0, supplierId: null, supplierName: null }),
  ],
};
const URL = 'GET /api/v1/items/2/receipts';
const bodyRows = () => screen.getAllByRole('row').slice(1, -1);

describe('Halaman detail penerimaan barang', () => {
  it('memuat riwayat penerimaan dari BE dengan total nilai stok dan link kembali khusus Superadmin', async () => {
    route.id = '2';
    const api = installFakeApi({ [URL]: data });
    render(<ItemReceiptDetail />);
    expect(screen.getByRole('status').textContent).toContain('Memuat');
    expect(await screen.findByText('Kayu Lapis')).not.toBeNull();
    expect(api.calls(URL)).toHaveLength(1);
    expect(screen.getByText(/Kode barang: LEM014/)).not.toBeNull();
    const rows = screen.getAllByRole('row');
    expect(within(rows[0]).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Tanggal Masuk', 'Jumlah', 'Sisa Stok', 'Harga per Satuan', 'Nilai Stok', 'Supplier',
    ]);
    expect(bodyRows()).toHaveLength(3);
    const first = within(bodyRows()[0]).getAllByRole('cell').map((cell) => cell.textContent);
    expect(first[1]).toBe('25 lembar');
    expect(first[2]).toBe('20 lembar');
    expect(first[4]).toMatch(/^Rp\s20\.000$/);
    expect(first[5]).toContain('PT Kayu');
    const total = screen.getByRole('rowheader', { name: 'Total Nilai Stok' }).closest('tr')!;
    expect(within(total).getAllByRole('cell')[0].textContent).toMatch(/^Rp\s25\.000$/);
    expect(screen.getByRole('link', { name: 'Kembali ke Data Barang' }).getAttribute('href')).toBe('/dashboard/superadmin/master/data-barang');
  });

  it('menyaring tanggal di sisi klien, tetap menampilkan total seluruh penerimaan, dan reset mengembalikan semua baris', async () => {
    route.id = '2';
    const api = installFakeApi({ [URL]: data });
    render(<ItemReceiptDetail />);
    await screen.findByText('Kayu Lapis');
    fireEvent.change(screen.getByLabelText('Dari tanggal'), { target: { value: '2026-11-10' } });
    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByText('Seluruh penerimaan')).not.toBeNull();
    fireEvent.change(screen.getByLabelText('Dari tanggal'), { target: { value: '2026-12-01' } });
    expect(screen.getByText('Tidak ada penerimaan yang sesuai filter.')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset filter' }));
    expect(bodyRows()).toHaveLength(3);
    expect(api.calls(URL)).toHaveLength(1);
  });

  it('menampilkan keadaan kosong bila barang belum punya penerimaan', async () => {
    route.id = '2';
    installFakeApi({ [URL]: { item, stockValue: 0, receipts: [] } });
    render(<ItemReceiptDetail />);
    expect(await screen.findByText('Belum ada riwayat penerimaan barang.')).not.toBeNull();
  });

  it('menampilkan kegagalan memuat barang tanpa tabel', async () => {
    route.id = '2';
    installFakeApi({ [URL]: fail(404, 'Barang tidak ditemukan') });
    render(<ItemReceiptDetail />);
    expect((await screen.findByRole('alert')).textContent).toContain('Barang tidak ditemukan');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('menolak ID tidak valid tanpa meminta data barang', () => {
    route.id = 'invalid';
    const api = installFakeApi({});
    render(<ItemReceiptDetail />);
    expect(screen.getByRole('alert').textContent).toBe('ID barang tidak valid.');
    expect(api.calls('GET /api/v1/items/NaN/receipts')).toHaveLength(0);
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('menolak akses tanpa permission item.view', () => {
    route.id = '2';
    const api = installFakeApi({ [URL]: data });
    const user: AuthUser = { id: 1, username: 'u', email: 'u@x.id', roleId: 2, roleName: 'Staff', isSuperadmin: false, permissions: [] };
    render(<AuthUserProvider user={user}><ItemReceiptDetail /></AuthUserProvider>);
    expect(screen.getByRole('alert').textContent).toContain('tidak memiliki izin');
    expect(api.calls(URL)).toHaveLength(0);
    expect(screen.queryByRole('table')).toBeNull();
  });
});
