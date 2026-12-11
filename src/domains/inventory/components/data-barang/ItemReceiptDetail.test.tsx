import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { fail, installFakeApi } from '@/test/fake-api';
import { AuthUserProvider } from '@/domains/auth/user-context';
import type { AuthUser } from '@/domains/auth/types';
import ItemReceiptDetail from './ItemReceiptDetail';

const route = vi.hoisted(() => ({ id: '2' }));
vi.mock('next/navigation', () => ({ useParams: () => route }));

const item = { id: 2, code: 'LEM014', name: 'Kayu Lapis', unit: 'lembar', category: 'Lembaran', price: 1000, stock: 30, supplierId: 7, locationId: 1, createdAt: null, updatedAt: null };

describe('Halaman detail penerimaan barang', () => {
  it('memuat identitas barang dari URL, menampilkan keadaan kosong tanpa data dummy, dan link kembali khusus Superadmin', async () => {
    route.id = '2';
    const api = installFakeApi({ 'GET /api/v1/items/2': item });
    render(<ItemReceiptDetail />);
    expect(screen.getByRole('status').textContent).toContain('Memuat');
    expect(await screen.findByText('Kayu Lapis')).not.toBeNull();
    expect(api.calls('GET /api/v1/items/2')).toHaveLength(1);
    expect(screen.getByText(/Kode barang: LEM014/)).not.toBeNull();
    expect(screen.queryByText(/Data dummy/i)).toBeNull();
    expect(screen.queryByText('PT Sumber Material')).toBeNull();
    expect(screen.queryByText('CV Mitra Sejahtera')).toBeNull();
    const rows = screen.getAllByRole('row');
    expect(within(rows[0]).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Tanggal Masuk', 'Jumlah', 'Sisa Stok', 'Harga per Satuan', 'Nilai Stok', 'Supplier',
    ]);
    expect(screen.getByText('Belum ada riwayat penerimaan barang.')).not.toBeNull();
    const total = screen.getByRole('rowheader', { name: 'Total Nilai Stok' }).closest('tr')!;
    expect(within(total).getAllByRole('cell')[0].textContent).toBe('-');
    expect(screen.getByRole('link', { name: 'Kembali ke Data Barang' }).getAttribute('href')).toBe('/dashboard/superadmin/master/data-barang');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('menampilkan pesan filter kosong saat rentang tanggal diisi dan mengembalikan keadaan awal saat reset', async () => {
    route.id = '2';
    const api = installFakeApi({ 'GET /api/v1/items/2': item });
    render(<ItemReceiptDetail />);
    await screen.findByText('Kayu Lapis');
    fireEvent.change(screen.getByLabelText('Dari tanggal'), { target: { value: '2026-11-10' } });
    expect(screen.getByText('Tidak ada penerimaan yang sesuai filter.')).not.toBeNull();
    expect(screen.getByText('Seluruh penerimaan')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset filter' }));
    expect(screen.getByText('Belum ada riwayat penerimaan barang.')).not.toBeNull();
    expect(screen.getByLabelText('Dari tanggal').getAttribute('value')).toBe('');
    expect(screen.getByLabelText('Sampai tanggal').getAttribute('value')).toBe('');
    expect(api.calls('GET /api/v1/items/2')).toHaveLength(1);
  });

  it('menampilkan kegagalan memuat barang tanpa tabel', async () => {
    route.id = '2';
    installFakeApi({ 'GET /api/v1/items/2': fail(404, 'Barang tidak ditemukan') });
    render(<ItemReceiptDetail />);
    expect((await screen.findByRole('alert')).textContent).toContain('Barang tidak ditemukan');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('menolak ID tidak valid tanpa meminta data barang', () => {
    route.id = 'invalid';
    const api = installFakeApi({});
    render(<ItemReceiptDetail />);
    expect(screen.getByRole('alert').textContent).toBe('ID barang tidak valid.');
    expect(api.calls('GET /api/v1/items/NaN')).toHaveLength(0);
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('menolak akses tanpa permission item.view', () => {
    route.id = '2';
    const api = installFakeApi({ 'GET /api/v1/items/2': item });
    const user: AuthUser = { id: 1, username: 'u', email: 'u@x.id', roleId: 2, roleName: 'Staff', isSuperadmin: false, permissions: [] };
    render(<AuthUserProvider user={user}><ItemReceiptDetail /></AuthUserProvider>);
    expect(screen.getByRole('alert').textContent).toContain('tidak memiliki izin');
    expect(api.calls('GET /api/v1/items/2')).toHaveLength(0);
    expect(screen.queryByRole('table')).toBeNull();
  });
});
