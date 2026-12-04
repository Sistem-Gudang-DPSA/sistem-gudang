import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { installFakeApi, paged } from '@/test/fake-api';
import { withUser } from '@/test/as-user';
import DataBarang from './DataBarang';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/dashboard/produksi/master/data-barang',
  useSearchParams: () => new URLSearchParams(),
}));

const item = { id: 1, code: 'BRG-1', name: 'Triplex', category: 'Lembaran', unit: 'Pcs', stock: 7, price: 98765, supplierId: null, locationId: null, locationCode: 'A01', photo: null };
const routes = {
  'GET /api/v1/items': paged([item]),
  'GET /api/v1/locations': paged([]),
  'GET /api/v1/suppliers': paged([]),
  'GET /api/v1/items/categories': [],
  'GET /api/v1/items/units': [],
  'GET /api/v1/items/1/stock-card': {
    item, openingBalance: 10,
    entries: [{ id: 'o1', date: '2026-05-02', createdAt: '2026-05-02T00:00:00Z', type: 'KELUAR', spk: 'SPK-9', project: 'Meja', qtyIn: 0, qtyOut: 3 }],
  },
};

describe('detail Data Barang Produksi', () => {
  it('menampilkan info dan riwayat mutasi tanpa harga', async () => {
    installFakeApi(routes);
    render(withUser(<DataBarang />, [], true));
    fireEvent.click(await screen.findByRole('button', { name: 'Lihat Detail Triplex' }));
    const dialog = within(screen.getByRole('dialog'));
    const row = (await dialog.findByText('SPK-9 · Meja')).closest('tr')!;
    expect([...row.cells].map((c) => c.textContent)).toEqual(expect.arrayContaining(['Keluar', '3', '7']));
    expect(screen.getByRole('dialog').textContent).not.toMatch(/harga|98\.?765/i);
  });

  it('tanpa item.view hanya menampilkan pesan izin', () => {
    installFakeApi(routes);
    render(withUser(<DataBarang />, ['report.view']));
    expect(screen.getByRole('alert').textContent).toContain('tidak memiliki izin');
    expect(screen.queryByRole('button', { name: 'Lihat Detail Triplex' })).toBeNull();
  });
});
