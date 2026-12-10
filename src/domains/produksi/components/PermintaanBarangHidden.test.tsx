import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PermintaanBarang from '@/app/dashboard/produksi/transaksi/permintaan-barang/page';
import { AuthUserProvider } from '@/domains/auth/user-context';
import { installFakeApi } from '@/test/fake-api';

vi.mock('next/navigation', () => ({
  redirect: (path: string) => { throw new Error(`redirect:${path}`); },
}));

describe('halaman Permintaan Barang dinonaktifkan sementara', () => {
  it.each([false, true])('mengalihkan URL langsung tanpa menampilkan halaman atau memuat data, superadmin=%s', (isSuperadmin) => {
    const api = installFakeApi({});
    expect(() => render(<AuthUserProvider user={{ id: 1, username: 'produksi', email: 'p@example.test', roleId: 2, roleName: 'Produksi', domainCode: 'produksi', isSuperadmin, permissions: ['item.view', 'purchase-order.view', 'material-request.view', 'material-request.create'] }}><PermintaanBarang /></AuthUserProvider>)).toThrow('redirect:/dashboard/produksi');
    expect(screen.queryByRole('heading', { name: 'PERMINTAAN BARANG' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Buat Permintaan' })).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
    expect(api.all()).toHaveLength(0);
  });
});
