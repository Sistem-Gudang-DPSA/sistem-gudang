import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import DataBarang from '@/app/dashboard/produksi/master/data-barang/page';
import ProduksiHome from './ProduksiHome';
import { AuthUserProvider } from '@/domains/auth/user-context';
import type { AuthUser } from '@/domains/auth/types';
import { installFakeApi, paged } from '@/test/fake-api';
import { downloadCsv } from '@/shared/lib/csv';

vi.mock('@/shared/lib/csv', () => ({ downloadCsv: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/produksi/laporan/PO-barang',
  redirect: (path: string) => { throw new Error(`redirect:${path}`); },
}));

const user = (permissions: string[], isSuperadmin = false): AuthUser => ({
  id: 1, username: 'produksi', email: 'produksi@example.test', roleId: 2,
  roleName: 'Produksi', domainCode: 'produksi', isSuperadmin, permissions,
});
const asUser = (ui: React.ReactNode, permissions: string[], isSuperadmin = false) => (
  <AuthUserProvider user={user(permissions, isSuperadmin)}>{ui}</AuthUserProvider>
);

describe('menu Produksi hanya lihat', () => {
  it.each([
    { permissions: ['item.view', 'purchase-order.view'], path: '/dashboard/produksi/master/data-barang' },
    { permissions: ['purchase-order.view'], path: '/dashboard/produksi/laporan/PO-barang' },
  ])('membuka menu pertama yang diizinkan: $permissions', ({ permissions, path }) => {
    expect(() => render(asUser(<ProduksiHome />, permissions))).toThrow(`redirect:${path}`);
  });

  it.each(['material-request.view', 'material-request.create'])('tidak mengarahkan dashboard ke fitur Permintaan Barang yang disembunyikan: %s', (permission) => {
    render(asUser(<ProduksiHome />, [permission]));
    expect(screen.getByRole('alert').textContent).toContain('tidak memiliki izin');
  });

  it('menampilkan master barang hanya dengan aksi detail tanpa harga meskipun akun memiliki permission tulis', async () => {
    const api = installFakeApi({
      'GET /api/v1/items': paged([{ id: 1, code: 'BRG-1', name: 'Triplex', supplierId: 7, stock: 30, unit: 'Lembar', category: 'Lembaran', locationId: 1, price: 2000 }]),
      'GET /api/v1/locations': paged([{ id: 1, code: 'A01', rackName: 'A', rackNumber: '01' }]),
      'GET /api/v1/suppliers': paged([{ id: 7, name: 'PT Kayu' }]),
      'GET /api/v1/items/categories': [],
      'GET /api/v1/items/units': [],
    });
    render(asUser(<DataBarang />, ['item.view', 'item.create', 'item.update', 'item.delete', 'item.set-supplier', 'item.set-price']));
    await screen.findByText('Triplex');
    expect(screen.getByRole('heading', { name: 'Data Barang' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lihat Detail Triplex' })).toBeTruthy();
    expect(screen.queryByRole('columnheader', { name: /Harga/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Tambah|Edit|Hapus|Supplier|Upload|Unggah/i })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Export Excel' }));
    expect(downloadCsv).toHaveBeenCalledWith('Data_Barang.csv', expect.arrayContaining([expect.arrayContaining(['BRG-1', 'Triplex'])]));
    expect(api.all().every((request) => request.method === 'GET')).toBe(true);
  });

  it('tidak memuat master barang tanpa item.view', () => {
    const api = installFakeApi({});
    render(asUser(<DataBarang />, ['report.view']));
    expect(screen.getByRole('alert').textContent).toContain('tidak memiliki izin');
    expect(api.all()).toHaveLength(0);
  });

});
