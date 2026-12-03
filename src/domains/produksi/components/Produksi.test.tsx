import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import DataBarang from '@/app/dashboard/produksi/master/data-barang/page';
import POBarang from '@/app/dashboard/produksi/transaksi/po-barang/page';
import DetailPOBarang from '@/app/dashboard/produksi/transaksi/po-barang/detail-po/[id]/page';
import ProduksiHome from './ProduksiHome';
import { AuthUserProvider } from '@/domains/auth/user-context';
import type { AuthUser } from '@/domains/auth/types';
import type { PurchaseOrder } from '@/domains/purchasing/types';
import { installFakeApi, paged } from '@/test/fake-api';
import { downloadCsv } from '@/shared/lib/csv';

vi.mock('@/shared/lib/csv', () => ({ downloadCsv: vi.fn() }));
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: '54' }),
  usePathname: () => '/dashboard/produksi/transaksi/po-barang',
  redirect: (path: string) => { throw new Error(`redirect:${path}`); },
}));

const user = (permissions: string[], isSuperadmin = false): AuthUser => ({
  id: 1, username: 'produksi', email: 'produksi@example.test', roleId: 2,
  roleName: 'Produksi', domainCode: 'produksi', isSuperadmin, permissions,
});
const asUser = (ui: React.ReactNode, permissions: string[], isSuperadmin = false) => (
  <AuthUserProvider user={user(permissions, isSuperadmin)}>{ui}</AuthUserProvider>
);
const po: PurchaseOrder = {
  id: 54, nomorPo: 'PO-054', approvalRequestId: 9, tanggalPo: '2026-11-14',
  supplierId: 7, supplierName: 'PT Kayu', picSupplier: 'Rina',
  dppLain: 1833, persenPpn: 12, jasa: 0, subtotal: 2000, nilaiPpn: 220,
  grandTotal: 2220, createdBy: 1, createdAt: '2026-11-14T00:00:00Z',
  status: 'DRAFT', submittedAt: null, submittedBy: null, cancelledAt: null,
  cancelledBy: null, cancelReason: null,
  barang: [{ id: 1, kodeBarang: 'BRG-1', namaBarang: 'Triplex', satuan: 'Lembar', jumlah: 1, qtyReceived: 0, sisa: 1, hargaSatuan: 2000, diskon: 0, receipts: [] }],
};

describe('menu Produksi hanya lihat', () => {
  it.each([
    { permissions: ['item.view', 'purchase-order.view'], path: '/dashboard/produksi/master/data-barang' },
    { permissions: ['purchase-order.view'], path: '/dashboard/produksi/transaksi/po-barang' },
  ])('membuka menu pertama yang diizinkan: $permissions', ({ permissions, path }) => {
    expect(() => render(asUser(<ProduksiHome />, permissions))).toThrow(`redirect:${path}`);
  });

  it.each(['material-request.view', 'material-request.create'])('tidak mengarahkan dashboard ke fitur Permintaan Barang yang disembunyikan: %s', (permission) => {
    render(asUser(<ProduksiHome />, [permission]));
    expect(screen.getByRole('alert').textContent).toContain('tidak memiliki izin');
  });

  it('menampilkan master barang tanpa aksi ubah meskipun akun memiliki permission tulis', async () => {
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
    expect(screen.queryByRole('columnheader', { name: 'Aksi' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Tambah|Edit|Hapus|Supplier|Upload|Unggah/i })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Export Excel' }));
    expect(downloadCsv).toHaveBeenCalledWith('Data_Barang_Produksi.csv', expect.arrayContaining([expect.arrayContaining(['BRG-1', 'Triplex'])]));
    expect(api.all().every((request) => request.method === 'GET')).toBe(true);
  });

  it('tidak memuat master barang tanpa item.view', () => {
    const api = installFakeApi({});
    render(asUser(<DataBarang />, ['report.view']));
    expect(screen.getByRole('alert').textContent).toContain('tidak memiliki izin');
    expect(api.all()).toHaveLength(0);
  });

  it.each([false, true])('daftar PO hanya menyediakan detail di Produksi, superadmin=%s', async (isSuperadmin) => {
    const api = installFakeApi({ 'GET /api/v1/purchase-orders': paged([po]) });
    render(asUser(<POBarang />, ['purchase-order.view', 'purchase-order.create', 'purchase-order.update', 'purchase-request.approve'], isSuperadmin));
    await screen.findByText('PO-054');
    const row = screen.getByText('PO-054').closest('tr')!;
    expect(within(row).getByRole('link', { name: 'Lihat Detail PO' }).getAttribute('href')).toBe('/dashboard/produksi/transaksi/po-barang/detail-po/54');
    expect(within(row).getAllByRole('link')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /Buat PO|Tambah|Generate|Edit/ })).toBeNull();
    expect(api.all().every((request) => request.method === 'GET')).toBe(true);
  });

  it('tidak memuat daftar PO tanpa purchase-order.view', async () => {
    const api = installFakeApi({});
    render(asUser(<POBarang />, ['purchase-order.create']));
    await screen.findByText('Belum ada PO Barang.');
    expect(screen.getByRole('alert').textContent).toContain('tidak memiliki izin');
    expect(api.all()).toHaveLength(0);
  });

  it.each([false, true])('detail PO tetap hanya lihat dan kembali ke Produksi, superadmin=%s', async (isSuperadmin) => {
    const api = installFakeApi({ 'GET /api/v1/purchase-orders/54': po });
    render(asUser(<DetailPOBarang />, ['purchase-order.view', 'purchase-order.update', 'purchase-request.approve'], isSuperadmin));
    await screen.findByText('PO-054');
    expect(screen.getByRole('link', { name: 'Kembali ke PO Barang' }).getAttribute('href')).toBe('/dashboard/produksi/transaksi/po-barang');
    expect(screen.queryByRole('link', { name: /Edit Draft PO|Lihat Permintaan/ })).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByText('Triplex')).toBeTruthy();
    expect(api.all().every((request) => request.method === 'GET')).toBe(true);
  });

  it('tidak memuat detail PO tanpa purchase-order.view', () => {
    const api = installFakeApi({});
    render(asUser(<DetailPOBarang />, ['purchase-order.update']));
    expect(screen.getByRole('alert').textContent).toContain('tidak memiliki izin');
    expect(api.all()).toHaveLength(0);
  });
});
