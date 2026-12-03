import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { installFakeApi, paged, fail, type FakeRequest } from '@/test/fake-api';
import { AuthUserProvider } from '@/domains/auth/user-context';
import type { AuthUser } from '@/domains/auth/types';
import Users from './Users';

vi.setConfig({ testTimeout: 20000 });

const user = (id: number, over = {}) => ({
  id,
  username: `user${id}`,
  email: `u${id}@x.id`,
  fullName: `Nama ${id}`,
  position: 'Staf',
  department: 'PPIC',
  phone: null,
  roleId: 2,
  roleName: 'Koor PPIC',
  createdAt: '2026-01-02',
  updatedAt: null,
  ...over,
});
const roles = [
  { id: 1, name: 'Superadmin', domainId: null, isSuperadmin: true, permissionIds: [] },
  { id: 2, name: 'Koor PPIC', domainId: 1, isSuperadmin: false, permissionIds: [] },
  { id: 3, name: 'Staf PPIC', domainId: 1, isSuperadmin: false, permissionIds: [] },
  { id: 4, name: 'Koor Inventory', domainId: 2, isSuperadmin: false, permissionIds: [] },
  { id: 5, name: 'Staf Inventory', domainId: 2, isSuperadmin: false, permissionIds: [] },
];
// Koor and Staf of one divisi offer the same jabatan list; the form shows each name once.
const positions = [
  { id: 1, roleId: 1, name: 'Superadmin' },
  { id: 2, roleId: 2, name: 'Koor PPIC' },
  { id: 3, roleId: 2, name: 'Staf PPIC' },
  { id: 4, roleId: 3, name: 'Koor PPIC' },
  { id: 5, roleId: 3, name: 'Staf PPIC' },
  { id: 6, roleId: 4, name: 'Koor Inventory' },
  { id: 7, roleId: 4, name: 'Staf Inventory' },
  { id: 8, roleId: 5, name: 'Koor Inventory' },
  { id: 9, roleId: 5, name: 'Staf Inventory' },
];
const domains = [{ id: 1, code: 'ppic', name: 'PPIC' }, { id: 2, code: 'inventory', name: 'Inventory' }];

function setup(routes: Record<string, unknown> = {}, auth?: AuthUser) {
  const api = installFakeApi({
    'GET /api/v1/superadmin/users': paged([user(1), user(2, { roleName: 'Koor Inventory', roleId: 4, department: 'Gudang' })]),
    'GET /api/v1/superadmin/roles': roles,
    'GET /api/v1/superadmin/positions': positions,
    'GET /api/v1/superadmin/domains': domains,
    ...routes,
  });
  const page = <Users />;
  render(auth ? <AuthUserProvider user={auth}>{page}</AuthUserProvider> : page);
  return api;
}
const lastQuery = (api: ReturnType<typeof installFakeApi>) => api.calls('GET /api/v1/superadmin/users').at(-1)!.query;
const ph = (p: string) => screen.getByPlaceholderText(p) as HTMLInputElement;
const bagianSelect = () => screen.getByRole('combobox', { name: 'Bagian' }) as HTMLSelectElement;
const positionSelect = () => screen.getByRole('combobox', { name: 'Jabatan' }) as HTMLSelectElement;
const optionLabels = (select: HTMLSelectElement) => Array.from(select.options).map((o) => o.textContent);
const chooseBagian = (value: string) => fireEvent.change(bagianSelect(), { target: { value } });
const choosePosition = (value: string) => fireEvent.change(positionSelect(), { target: { value } });

async function clickUserAction(username: string, label: string) {
  fireEvent.click(await screen.findByRole('button', { name: `Aksi user ${username}` }));
  fireEvent.click(screen.getByRole('menuitem', { name: label }));
}

async function openAdd() {
  await screen.findByText('user1');
  fireEvent.click(screen.getByText('Tambah User Baru', { selector: 'button' }));
  await screen.findByRole('heading', { name: 'Tambah User Baru' });
  await waitFor(() => expect(optionLabels(bagianSelect())).toContain('Gudang'));
}
// the form has native `required`/minLength; jsdom enforces them on form.requestSubmit, not fireEvent.click, so submit the form directly.
const submitForm = () => fireEvent.submit(screen.getByText('Simpan Akun User').closest('form')!);

function fillRequiredCreate({ bagian = 'domain:2', position = 'Staf' } = {}) {
  fireEvent.change(ph('johndoe'), { target: { value: 'budi' } });
  fireEvent.change(ph('john@example.com'), { target: { value: 'budi@x.id' } });
  fireEvent.change(ph('Budi Santoso'), { target: { value: 'Budi Santoso' } });
  fireEvent.change(ph('Min. 8 karakter'), { target: { value: 'rahasia123' } });
  chooseBagian(bagian);
  choosePosition(position);
}

const viewer = (permissions: string[]): AuthUser => ({
  id: 5,
  username: 'admin',
  email: 'admin@x.id',
  roleId: 2,
  roleName: 'Koor PPIC',
  isSuperadmin: false,
  permissions,
});

describe('Users list', () => {
  it('shows users with role and count, page 1 pageSize 20', async () => {
    const api = setup();
    expect(await screen.findByText('user1')).not.toBeNull();
    expect(screen.getByText('u2@x.id')).not.toBeNull();
    expect(screen.getByText('Total User').nextSibling?.textContent).toBe('2');
    expect(lastQuery(api).get('page')).toBe('1');
    expect(lastQuery(api).get('pageSize')).toBe('20');
  });

  it('page 2 then search resets to page 1', async () => {
    const api = setup({ 'GET /api/v1/superadmin/users': paged([user(1)], { total: 45 }) });
    await screen.findByText('user1');
    fireEvent.click(screen.getByText('2'));
    await waitFor(() => expect(lastQuery(api).get('page')).toBe('2'));
    fireEvent.change(ph('Cari nama, username, email, atau role...'), { target: { value: 'bud' } });
    await waitFor(() => expect(lastQuery(api).get('search')).toBe('bud'));
    expect(lastQuery(api).get('page')).toBe('1');
    expect(ph('Cari nama, username, email, atau role...').maxLength).toBe(100);
  });

  it('shows empty state and load error', async () => {
    setup({ 'GET /api/v1/superadmin/users': paged([]) });
    expect(await screen.findByText('Tidak ada data user ditemukan.')).not.toBeNull();
  });

  it('shows backend load error', async () => {
    setup({ 'GET /api/v1/superadmin/users': fail(403, 'Forbidden') });
    expect(await screen.findByText('Forbidden')).not.toBeNull();
  });
});

describe('Users form', () => {
  it('has maxLength username 50, email 191, password 100 and minLength 8 on password', async () => {
    setup();
    await openAdd();
    expect(ph('johndoe').maxLength).toBe(50);
    expect(ph('john@example.com').maxLength).toBe(191);
    expect(ph('Min. 8 karakter').maxLength).toBe(100);
    expect(ph('Min. 8 karakter').minLength).toBe(8);
    expect(ph('Min. 8 karakter').required).toBe(true);
    expect(ph('Budi Santoso').maxLength).toBe(150);
    expect(ph('Budi Santoso').required).toBe(true);
    expect(ph('0812-3456-7890').maxLength).toBe(30);
    expect(ph('0812-3456-7890').required).toBe(false);
    expect(bagianSelect().required).toBe(true);
    expect(positionSelect().required).toBe(true);
  });

  it('username is lowercased with whitespace removed', async () => {
    setup();
    await openAdd();
    fireEvent.change(ph('johndoe'), { target: { value: 'John Doe' } });
    expect(ph('johndoe').value).toBe('johndoe');
  });

  it('bagian dropdown groups Koor and Staf roles by divisi', async () => {
    setup();
    await openAdd();
    expect(optionLabels(bagianSelect())).toEqual(['Pilih bagian', 'Superadmin', 'PPIC', 'Gudang']);
    chooseBagian('domain:2');
    expect(bagianSelect().value).toBe('domain:2');
  });

  it('narrows jabatan to the selected bagian and clears one from another bagian', async () => {
    setup();
    await openAdd();
    expect(optionLabels(positionSelect())).toEqual(['Pilih jabatan']);

    chooseBagian('domain:1');
    expect(optionLabels(positionSelect())).toEqual(['Pilih jabatan', 'Koordinator', 'Staf']);
    choosePosition('Staf');

    // Same short jabatan in the new bagian: keep it and remap to the new role.
    chooseBagian('domain:2');
    expect(positionSelect().value).toBe('Staf');
    expect(optionLabels(positionSelect())).toEqual(['Pilih jabatan', 'Koordinator', 'Staf']);

    chooseBagian('superadmin');
    expect(positionSelect().value).toBe('');
    expect(optionLabels(positionSelect())).toEqual(['Pilih jabatan', 'Superadmin']);
  });

  it('create POSTs username, email, password, identity, numeric roleId and reloads', async () => {
    const api = setup({ 'POST /api/v1/superadmin/users': { id: 9 } });
    await openAdd();
    fillRequiredCreate();
    submitForm();
    await waitFor(() => expect(api.calls('POST /api/v1/superadmin/users')).toHaveLength(1));
    expect(api.calls('POST /api/v1/superadmin/users')[0].body).toEqual({
      username: 'budi',
      email: 'budi@x.id',
      password: 'rahasia123',
      roleId: 5,
      fullName: 'Budi Santoso',
      position: 'Staf',
      department: 'Gudang',
    });
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Tambah User Baru' })).toBeNull());
    expect(api.calls('GET /api/v1/superadmin/users').length).toBeGreaterThan(1);
  });

  it('maps Koor and Staf to the matching role in the selected bagian', async () => {
    const api = setup({ 'POST /api/v1/superadmin/users': { id: 9 } });
    await openAdd();
    fillRequiredCreate({ bagian: 'domain:1', position: 'Koor' });
    submitForm();
    await waitFor(() => expect(api.calls('POST /api/v1/superadmin/users')).toHaveLength(1));
    expect(api.calls('POST /api/v1/superadmin/users')[0].body).toMatchObject({
      roleId: 2,
      position: 'Koor',
      department: 'PPIC',
    });
  });

  it('remaps the role when the same jabatan exists in the new bagian', async () => {
    const api = setup({ 'POST /api/v1/superadmin/users': { id: 9 } });
    await openAdd();
    fillRequiredCreate({ bagian: 'domain:1', position: 'Staf' });
    chooseBagian('domain:2');
    expect(positionSelect().value).toBe('Staf');
    submitForm();
    await waitFor(() => expect(api.calls('POST /api/v1/superadmin/users')).toHaveLength(1));
    expect(api.calls('POST /api/v1/superadmin/users')[0].body).toMatchObject({
      roleId: 5,
      position: 'Staf',
      department: 'Gudang',
    });
  });

  it('sends the optional phone on create when filled', async () => {
    const api = setup({ 'POST /api/v1/superadmin/users': { id: 9 } });
    await openAdd();
    fillRequiredCreate();
    fireEvent.change(ph('0812-3456-7890'), { target: { value: '0812-3456-7890' } });
    submitForm();
    await waitFor(() => expect(api.calls('POST /api/v1/superadmin/users')).toHaveLength(1));
    expect(api.calls('POST /api/v1/superadmin/users')[0].body).toMatchObject({ phone: '0812-3456-7890' });
  });

  it('requires all fields incl. password and bagian on create', async () => {
    const api = setup();
    await openAdd();
    fireEvent.change(ph('johndoe'), { target: { value: 'budi' } });
    fireEvent.change(ph('john@example.com'), { target: { value: 'budi@x.id' } });
    submitForm();
    expect(await screen.findByText('Lengkapi semua data.')).not.toBeNull();
    expect(api.calls('POST /api/v1/superadmin/users')).toHaveLength(0);
  });

  it('rejects a password shorter than 8 characters on create and edit', async () => {
    const api = setup({ 'PUT /api/v1/superadmin/users/2': { id: 2 } });
    await openAdd();
    fillRequiredCreate({ bagian: 'domain:1', position: 'Staf' });
    fireEvent.change(ph('Min. 8 karakter'), { target: { value: 'pendek' } });
    submitForm();
    expect(await screen.findByText('Password minimal 8 karakter.')).not.toBeNull();
    expect(api.calls('POST /api/v1/superadmin/users')).toHaveLength(0);
  });

  it('rejects a short password when editing but allows blank', async () => {
    const api = setup({ 'PUT /api/v1/superadmin/users/2': { id: 2 } });
    await screen.findByText('user2');
    await clickUserAction('user2', 'Edit user');
    await screen.findByRole('heading', { name: 'Edit User' });
    fireEvent.change(ph('Min. 8 karakter'), { target: { value: 'pendek' } });
    submitForm();
    expect(await screen.findByText('Password minimal 8 karakter.')).not.toBeNull();
    expect(api.calls('PUT /api/v1/superadmin/users/2')).toHaveLength(0);
  });

  it('edit prefills without password, keeps a legacy jabatan and sends the chosen one', async () => {
    const api = setup({
      'PUT /api/v1/superadmin/users/2': { id: 2 },
      'GET /api/v1/superadmin/users': paged([
        user(1),
        user(2, { roleName: 'Koor Inventory', roleId: 4, department: 'Gudang', position: 'Asisten' }),
      ]),
    });
    await screen.findByText('user2');
    await clickUserAction('user2', 'Edit user');
    await screen.findByRole('heading', { name: 'Edit User' });
    expect(ph('johndoe').value).toBe('user2');
    expect(ph('Budi Santoso').value).toBe('Nama 2');
    expect(ph('Min. 8 karakter').value).toBe('');
    expect(ph('Min. 8 karakter').required).toBe(false);
    expect(bagianSelect().value).toBe('domain:2');
    expect(positionSelect().value).toBe('Asisten');
    expect(optionLabels(positionSelect())).toContain('Asisten (jabatan lama)');

    fireEvent.change(ph('johndoe'), { target: { value: 'baru' } });
    chooseBagian('domain:1');
    expect(positionSelect().value).toBe('');
    choosePosition('Koor');
    submitForm();
    await waitFor(() => expect(api.calls('PUT /api/v1/superadmin/users/2')).toHaveLength(1));
    expect(api.calls('PUT /api/v1/superadmin/users/2')[0].body).toEqual({
      username: 'baru',
      email: 'u2@x.id',
      roleId: 2,
      fullName: 'Nama 2',
      position: 'Koor',
      department: 'PPIC',
      phone: null,
    });
  });

  it('edit sends a filled phone and clears it when emptied', async () => {
    const api = setup({ 'PUT /api/v1/superadmin/users/1': { id: 1 }, 'GET /api/v1/superadmin/users': paged([user(1, { phone: '0812' })]) });
    await screen.findByText('user1');
    await clickUserAction('user1', 'Edit user');
    await screen.findByRole('heading', { name: 'Edit User' });
    expect(ph('0812-3456-7890').value).toBe('0812');
    fireEvent.change(ph('0812-3456-7890'), { target: { value: '0899' } });
    submitForm();
    await waitFor(() => expect(api.calls('PUT /api/v1/superadmin/users/1')).toHaveLength(1));
    expect(api.calls('PUT /api/v1/superadmin/users/1')[0].body).toMatchObject({ phone: '0899' });

    fireEvent.click(await screen.findByRole('button', { name: 'Aksi user user1' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit user' }));
    await screen.findByRole('heading', { name: 'Edit User' });
    fireEvent.change(ph('0812-3456-7890'), { target: { value: '' } });
    submitForm();
    await waitFor(() => expect(api.calls('PUT /api/v1/superadmin/users/1')).toHaveLength(2));
    expect(api.calls('PUT /api/v1/superadmin/users/1')[1].body).toMatchObject({ phone: null });
  });

  it('rejects a create without the printed identity', async () => {
    const api = setup();
    await openAdd();
    fireEvent.change(ph('johndoe'), { target: { value: 'budi' } });
    fireEvent.change(ph('john@example.com'), { target: { value: 'budi@x.id' } });
    fireEvent.change(ph('Min. 8 karakter'), { target: { value: 'rahasia123' } });
    chooseBagian('domain:2');
    choosePosition('Staf');
    submitForm();
    expect(await screen.findByText('Lengkapi semua data.')).not.toBeNull();
    expect(api.calls('POST /api/v1/superadmin/users')).toHaveLength(0);
  });

  it('edit sends password when filled', async () => {
    const api = setup({ 'PUT /api/v1/superadmin/users/1': { id: 1 } });
    await screen.findByText('user1');
    await clickUserAction('user1', 'Edit user');
    await screen.findByRole('heading', { name: 'Edit User' });
    fireEvent.change(ph('Min. 8 karakter'), { target: { value: 'passwordbaru' } });
    submitForm();
    await waitFor(() => expect(api.calls('PUT /api/v1/superadmin/users/1')).toHaveLength(1));
    expect((api.calls('PUT /api/v1/superadmin/users/1')[0].body as { password: string }).password).toBe('passwordbaru');
  });

  it('shows backend error (e.g. duplicate email) and keeps the modal open', async () => {
    await (async () => { setup({ 'POST /api/v1/superadmin/users': fail(409, 'Email sudah terdaftar') }); await openAdd(); })();
    fillRequiredCreate();
    submitForm();
    expect(await screen.findByText('Email sudah terdaftar')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Tambah User Baru' })).not.toBeNull();
  });

  it('adds a role from the user modal, keeps its divisi and targets it for a new jabatan', async () => {
    const api = setup({
      'POST /api/v1/superadmin/roles': (req: FakeRequest) => ({ id: 6, ...(req.body as object), permissionIds: [] }),
      'POST /api/v1/superadmin/positions': (req: FakeRequest) => ({ id: 99, ...(req.body as object) }),
    });
    await openAdd();
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Role Baru' }));
    fireEvent.change(screen.getByLabelText('Nama role baru'), { target: { value: 'keuangan' } });
    fireEvent.change(screen.getByLabelText('Divisi role baru'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Role' }));

    await waitFor(() => expect(api.calls('POST /api/v1/superadmin/roles')).toHaveLength(1));
    expect(api.calls('POST /api/v1/superadmin/roles')[0].body).toEqual({ name: 'keuangan', domainId: 1, isSuperadmin: false });
    await waitFor(() => expect(bagianSelect().value).toBe('domain:1'));
    expect(positionSelect().value).toBe('');

    fireEvent.click(screen.getByRole('button', { name: 'Tambah Jabatan' }));
    fireEvent.change(screen.getByLabelText('Nama jabatan baru'), { target: { value: 'Supervisor PPIC' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Jabatan' }));

    await waitFor(() => expect(api.calls('POST /api/v1/superadmin/positions')).toHaveLength(1));
    expect(api.calls('POST /api/v1/superadmin/positions')[0].body).toEqual({ roleId: 6, name: 'Supervisor' });
    await waitFor(() => expect(positionSelect().value).toBe('Supervisor'));
  });

  it('adds a jabatan for the selected bagian and picks it', async () => {
    const api = setup({
      'POST /api/v1/superadmin/positions': (req: FakeRequest) => ({ id: 99, ...(req.body as object) }),
    });
    await openAdd();
    chooseBagian('domain:1');
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Jabatan' }));
    fireEvent.change(screen.getByLabelText('Nama jabatan baru'), { target: { value: 'Supervisor PPIC' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Jabatan' }));

    await waitFor(() => expect(api.calls('POST /api/v1/superadmin/positions')).toHaveLength(1));
    expect(api.calls('POST /api/v1/superadmin/positions')[0].body).toEqual({ roleId: 2, name: 'Supervisor' });
    await waitFor(() => expect(positionSelect().value).toBe('Supervisor'));
    expect(optionLabels(positionSelect())).toContain('Supervisor');
  });

  it('shows the backend error when the jabatan already exists', async () => {
    setup({ 'POST /api/v1/superadmin/positions': fail(409, 'Jabatan sudah ada untuk role ini') });
    await openAdd();
    chooseBagian('domain:1');
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Jabatan' }));
    fireEvent.change(screen.getByLabelText('Nama jabatan baru'), { target: { value: 'Staf PPIC' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Jabatan' }));
    expect(await screen.findByText('Jabatan sudah ada untuk role ini')).not.toBeNull();
  });

  it('hides the add-role button without role.create while keeping add-jabatan for user.create', async () => {
    setup({}, viewer(['user.create']));
    await openAdd();
    expect(screen.queryByRole('button', { name: 'Tambah Role Baru' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Tambah Jabatan' })).not.toBeNull();
  });

  it('hides the add-jabatan button without user.create', async () => {
    setup({}, viewer(['role.create', 'user.update', 'user.delete']));
    await screen.findByText('user1');
    await clickUserAction('user1', 'Edit user');
    await screen.findByRole('heading', { name: 'Edit User' });
    expect(screen.getByRole('button', { name: 'Tambah Role Baru' })).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Tambah Jabatan' })).toBeNull();
  });
});

describe('Users delete', () => {
  it('does nothing when confirm is cancelled', async () => {
    const api = setup();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await screen.findByText('user1');
    await clickUserAction('user1', 'Hapus user');
    expect(api.calls('DELETE /api/v1/superadmin/users/1')).toHaveLength(0);
  });

  it('deletes with confirm naming the user, then reloads', async () => {
    const api = setup({ 'DELETE /api/v1/superadmin/users/1': null });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    await screen.findByText('user1');
    const before = api.calls('GET /api/v1/superadmin/users').length;
    await clickUserAction('user1', 'Hapus user');
    await waitFor(() => expect(api.calls('DELETE /api/v1/superadmin/users/1')).toHaveLength(1));
    expect(confirm).toHaveBeenCalledWith('Hapus user user1?');
    await waitFor(() => expect(api.calls('GET /api/v1/superadmin/users').length).toBeGreaterThan(before));
  });

  it('shows backend delete error', async () => {
    setup({ 'DELETE /api/v1/superadmin/users/1': fail(409, 'Tidak bisa menghapus diri sendiri') });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await screen.findByText('user1');
    await clickUserAction('user1', 'Hapus user');
    expect(await screen.findByText('Tidak bisa menghapus diri sendiri')).not.toBeNull();
  });
});
