"use client";

import React, { useState, useEffect } from "react";
import {
  Users, UserPlus, ShieldCheck,
  UserCog, Package, ShoppingCart, Wallet, Search,
  AlertCircle, X
} from "lucide-react";
import {
  createPosition, createRole, createUser, deleteUser,
  listDomains, listPositions, listRoles, listUsers, updateUser,
} from "@/domains/superadmin/api";
import type { Domain, Position, Role, UserAccount } from "@/domains/superadmin/types";
import { ApiError } from "@/shared/lib/api-client";
import { useApiData } from "@/shared/lib/use-api-data";
import { useCan } from "@/domains/auth/user-context";
import { useClampPage } from "@/shared/lib/use-page";
import Pagination from "@/shared/components/Pagination";
import RowActions from "@/shared/components/RowActions";
import ActionIcon from "@/shared/components/ActionIcon";
import SortableTh, { useSort } from "@/shared/components/SortableTh";


const emptyForm = {
  username: "",
  email: "",
  password: "",
  roleId: "",
  fullName: "",
  position: "",
  department: "",
  phone: "",
};

type BagianOption = {
  key: string;
  label: string;
  roleIds: number[];
};

export default function UserManagementPage() {
  const canCreate = useCan("user.create");
  const canUpdate = useCan("user.update");
  const canDelete = useCan("user.delete");
  const canCreateRole = useCan("role.create");
  const [roles, setRoles] = useState<Role[]>([]);
  // Jabatan master, one list per role. A role change narrows this list.
  const [positions, setPositions] = useState<Position[]>([]);
  const [domains, setDomains] = useState<Domain[]>([]);
  const [actionError, setActionError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const [formData, setFormData] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Quick forms for adding a role or jabatan without leaving the user modal.
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDomainId, setNewRoleDomainId] = useState("");
  const [showPositionForm, setShowPositionForm] = useState(false);
  const [newPositionName, setNewPositionName] = useState("");
  const [quickError, setQuickError] = useState("");
  const [savingQuick, setSavingQuick] = useState(false);

  const [page, setPage] = useState(1);
  const { sort, toggle, params: sortParams } = useSort();
  const handleSort = (by: string) => { toggle(by); setPage(1); };
  const { data: loaded, loading, error: fetchError, reload } = useApiData(
    () => listUsers({ search: searchTerm || undefined, page, pageSize: 20, ...sortParams }),
    `${searchTerm}|${JSON.stringify(sortParams)}|${page}`,
    "Gagal memuat data user.",
  );
  const users = loaded?.rows ?? [];
  useClampPage(page, loaded?.total ?? 0, 20, setPage);
  const loadError = actionError || fetchError;

  useEffect(() => {
    listRoles().then(setRoles).catch(() => { });
    listPositions().then(setPositions).catch(() => { });
    listDomains().then(setDomains).catch(() => { });
  }, []);

  const domainLabel = (domainId: number | null) => {
    if (domainId === null) return null;
    const domain = domains.find((d) => d.id === domainId);
    if (!domain) return null;
    return domain.code === "inventory" ? "Gudang" : domain.name;
  };

  const bagianLabelForRole = (role: Role) =>
    role.isSuperadmin ? "Superadmin" : (domainLabel(role.domainId) ?? role.name);

  // The stored value stays "Koor"; the form only shows the longer label.
  const positionLabel = (name: string) => (name === "Koor" ? "Koordinator" : name);

  // Jabatan is shown and saved as a short label ("Koor", "Staf"). The master may
  // still hold the old full names ("Koor PPIC"), so strip the bagian name.
  const shortPositionName = (name: string, bagian?: BagianOption) => {
    if (!bagian) return name;
    const domainId = bagian.key.startsWith("domain:") ? Number(bagian.key.slice(7)) : null;
    const domain = domains.find((d) => d.id === domainId);
    const aliases = [bagian.label, domain?.name, domain?.code].filter(
      (value): value is string => Boolean(value),
    );
    for (const alias of aliases) {
      const suffix = ` ${alias}`;
      if (name.toLowerCase().endsWith(suffix.toLowerCase())) return name.slice(0, -suffix.length);
      const prefix = `${alias} `;
      if (name.toLowerCase().startsWith(prefix.toLowerCase())) return name.slice(prefix.length);
    }
    return name;
  };

  const positionNamesForBagian = (bagian?: BagianOption) =>
    Array.from(new Set(
      positions
        .filter((p) => bagian?.roleIds.includes(p.roleId))
        .map((p) => shortPositionName(p.name, bagian)),
    ));

  const roleForPosition = (value: string, bagian?: BagianOption) => {
    if (!bagian) return undefined;
    const candidates = positions.filter(
      (p) => bagian.roleIds.includes(p.roleId) && shortPositionName(p.name, bagian) === value,
    );
    // Koor/Staf map to the role that starts with that label inside the bagian,
    // so Staf PPIC maps to the Staf role even though both roles list the jabatan.
    return candidates.find((p) =>
      roles.find((r) => r.id === p.roleId)?.name.toLowerCase().startsWith(value.toLowerCase()),
    ) ?? candidates[0];
  };

  // Bagian = divisi/role group. Koor and Staf roles of the same divisi share one
  // option, so the form only shows Superadmin, Gudang, PPIC and Purchasing.
  const bagianOptions: BagianOption[] = [];
  for (const role of roles) {
    const key = role.isSuperadmin
      ? "superadmin"
      : role.domainId === null
        ? `role:${role.id}`
        : `domain:${role.domainId}`;
    const existing = bagianOptions.find((option) => option.key === key);
    if (existing) existing.roleIds.push(role.id);
    else bagianOptions.push({ key, label: bagianLabelForRole(role), roleIds: [role.id] });
  }

  const handleMulaiTambah = () => {
    setEditingId(null);
    setFormData(emptyForm);
    setError("");
    setQuickError("");
    setShowRoleForm(false);
    setNewRoleName("");
    setNewRoleDomainId("");
    setShowPositionForm(false);
    setNewPositionName("");
    setShowModal(true);
  };

  const handleEdit = (user: UserAccount) => {
    const role = roles.find((r) => r.id === user.roleId);
    const bagian = bagianOptions.find((option) => option.roleIds.includes(user.roleId));
    setEditingId(user.id);
    setFormData({
      username: user.username,
      email: user.email,
      password: "",
      roleId: String(user.roleId),
      // Old accounts may still miss the identity; prefill what the backfill could not fill.
      fullName: user.fullName ?? user.username,
      position: shortPositionName(user.position ?? "", bagian),
      department: role ? bagianLabelForRole(role) : (user.department ?? ""),
      phone: user.phone ?? "",
    });
    setError("");
    setQuickError("");
    setShowRoleForm(false);
    setNewRoleName("");
    setNewRoleDomainId("");
    setShowPositionForm(false);
    setNewPositionName("");
    setShowModal(true);
  };

  const handleDelete = async (user: UserAccount) => {
    if (!window.confirm(`Hapus user ${user.username}?`)) return;
    try {
      await deleteUser(user.id);
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Gagal menghapus user.");
    }
  };

  // A jabatan belongs to one bagian, so changing the bagian drops a position
  // that the new bagian does not offer. Legacy positions saved before the
  // master existed can still be kept while editing (they render as an extra option).
  const handleBagianChange = (key: string) => {
    const bagian = bagianOptions.find((option) => option.key === key);
    const currentRoleId = Number(formData.roleId);
    const keepPosition =
      Boolean(bagian) && positionNamesForBagian(bagian).includes(formData.position);
    const positionRole = keepPosition ? roleForPosition(formData.position, bagian) : undefined;
    const roleId =
      positionRole?.roleId ??
      (bagian?.roleIds.includes(currentRoleId) ? currentRoleId : bagian?.roleIds[0]);
    setFormData({
      ...formData,
      roleId: roleId ? String(roleId) : "",
      position: keepPosition ? formData.position : "",
      department: bagian?.label ?? "",
    });
    setQuickError("");
    setShowPositionForm(false);
  };

  const handlePositionChange = (value: string) => {
    const chosen = roleForPosition(value, selectedBagian);
    setFormData({
      ...formData,
      position: value,
      ...(chosen ? { roleId: String(chosen.roleId) } : {}),
    });
  };

  const handleCreateRole = async () => {
    const name = newRoleName.trim();
    if (!name) {
      setQuickError("Isi nama role.");
      return;
    }
    setSavingQuick(true);
    setQuickError("");
    try {
      const created = await createRole({
        name,
        domainId: newRoleDomainId === "" ? null : Number(newRoleDomainId),
        isSuperadmin: false,
      });
      setRoles((prev) => [...prev, created]);
      setFormData((prev) => ({
        ...prev,
        roleId: String(created.id),
        position: "",
        department: created.isSuperadmin
          ? "Superadmin"
          : (domainLabel(created.domainId) ?? created.name),
      }));
      setNewRoleName("");
      setNewRoleDomainId("");
      setShowRoleForm(false);
    } catch (err) {
      setQuickError(err instanceof ApiError ? err.message : "Gagal menambah role.");
    } finally {
      setSavingQuick(false);
    }
  };

  const handleCreatePosition = async () => {
    const name = shortPositionName(newPositionName.trim(), selectedBagian);
    if (!formData.roleId) {
      setQuickError("Pilih bagian terlebih dahulu.");
      return;
    }
    if (!name) {
      setQuickError("Isi nama jabatan.");
      return;
    }
    setSavingQuick(true);
    setQuickError("");
    try {
      const created = await createPosition({ roleId: Number(formData.roleId), name });
      setPositions((prev) => [...prev, created]);
      setFormData((prev) => ({
        ...prev,
        position: shortPositionName(created.name, selectedBagian),
      }));
      setNewPositionName("");
      setShowPositionForm(false);
    } catch (err) {
      setQuickError(err instanceof ApiError ? err.message : "Gagal menambah jabatan.");
    } finally {
      setSavingQuick(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    // Bagian is the role group, so the printed department always follows it.
    const department = selectedBagian?.label ?? formData.department.trim();
    const position = shortPositionName(formData.position.trim(), selectedBagian);

    if (
      !formData.username ||
      !formData.email ||
      !formData.roleId ||
      !formData.fullName.trim() ||
      !formData.position.trim() ||
      !department ||
      (!editingId && !formData.password)
    ) {
      setError("Lengkapi semua data.");
      return;
    }

    if (formData.password && formData.password.length < 8) {
      setError("Password minimal 8 karakter.");
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateUser(editingId, {
          username: formData.username,
          email: formData.email,
          roleId: Number(formData.roleId),
          fullName: formData.fullName.trim(),
          position,
          department,
          phone: formData.phone.trim() || null,
          ...(formData.password ? { password: formData.password } : {}),
        });
      } else {
        await createUser({
          username: formData.username,
          email: formData.email,
          password: formData.password,
          roleId: Number(formData.roleId),
          fullName: formData.fullName.trim(),
          position,
          department,
          ...(formData.phone.trim() ? { phone: formData.phone.trim() } : {}),
        });
      }
      reload();
      setShowModal(false);
      setEditingId(null);
      setFormData(emptyForm);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan user.");
    } finally {
      setSaving(false);
    }
  };

  const getRoleIcon = (name: string) => {
    switch (name.toLowerCase()) {
      case "superadmin": return <ShieldCheck className="w-4 h-4" />;
      case "ppic": return <UserCog className="w-4 h-4" />;
      case "gudang": return <Package className="w-4 h-4" />;
      case "purchasing": return <ShoppingCart className="w-4 h-4" />;
      case "keuangan":
      case "finance": return <Wallet className="w-4 h-4" />;
      default: return <Users className="w-4 h-4" />;
    }
  };

  const getRoleColor = (name: string) => {
    switch (name.toLowerCase()) {
      case "superadmin": return "bg-blue-100 text-blue-600";
      case "ppic": return "bg-purple-100 text-purple-600";
      case "gudang": return "bg-orange-100 text-orange-600";
      case "purchasing": return "bg-teal-100 text-teal-600";
      case "keuangan":
      case "finance": return "bg-emerald-100 text-emerald-700";
      default: return "bg-gray-100 text-gray-600";
    }
  };

  const selectedRoleId = Number(formData.roleId);
  const selectedBagian = bagianOptions.find((option) => option.roleIds.includes(selectedRoleId));
  // Only the jabatan of the picked bagian: PPIC never offers a gudang jabatan.
  const rolePositions = positions.filter((p) => selectedBagian?.roleIds.includes(p.roleId));
  // Koor and Staf roles in one bagian have the same jabatan list, so show each name once.
  const positionOptions = positionNamesForBagian(selectedBagian);
  // A saved position missing from the master stays pickable while editing.
  const hasLegacyPosition =
    Boolean(formData.position) && !positionOptions.includes(formData.position);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-800 tracking-tight uppercase">KELOLA DATA USER</h1>
          <p className="text-gray-500 text-sm mt-1">Manajemen akun pengguna dan hak akses sistem.</p>
        </div>
        {canCreate && <button
          onClick={handleMulaiTambah}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-200 hover:bg-blue-700 active:scale-95 transition-all text-sm"
        >
          <UserPlus className="w-4 h-4" />
          Tambah User Baru
        </button>}
      </div>

      {/* Search & Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="md:col-span-3 relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-gray-400" />
          </div>
          <input
            type="text"
            placeholder="Cari nama, username, email, atau role..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
            value={searchTerm}
            maxLength={100}
            onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
          />
        </div>
        <div className="bg-white px-4 py-2.5 rounded-xl border border-gray-100 flex items-center justify-between">
          <span className="text-gray-500 text-xs font-bold uppercase tracking-wider">Total User</span>
          <span className="text-xl font-black text-blue-600">{users.length}</span>
        </div>
      </div>

      {loadError && (
        <div className="p-3 bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl">{loadError}</div>
      )}

      {/* Users Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50/50 border-b border-gray-100">
              <tr>
                <th scope="col" className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">No</th>
                <SortableTh label="Username & Email" sortKey="username" sort={sort} onSort={handleSort} className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider" />
                <SortableTh label="Role" sortKey="roleName" sort={sort} onSort={handleSort} className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider" />
                <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Jabatan & Bagian</th>
                <SortableTh label="Dibuat" sortKey="createdAt" sort={sort} onSort={handleSort} className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider" />
                <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {loading && (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-gray-400">Memuat data...</td></tr>
              )}
              {!loading && users.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                    Tidak ada data user ditemukan.
                  </td>
                </tr>
              )}
              {!loading && users.map((user, i) => (
                <tr key={user.id} className="hover:bg-gray-50/50 transition-colors group">
                  <td className="px-6 py-4 text-gray-500 text-xs">{(page - 1) * 20 + i + 1}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-full ${getRoleColor(user.roleName)} flex items-center justify-center font-bold text-xs`}>
                        {user.username.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-bold text-gray-800">{user.fullName ?? user.username}</div>
                        {user.fullName && <div className="text-xs text-gray-500">{user.username}</div>}
                        <div className="text-xs text-gray-500">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold capitalize ${getRoleColor(user.roleName)}`}>
                      {getRoleIcon(user.roleName)}
                      {user.roleName}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-gray-800 text-xs font-semibold">{user.position ?? '-'}</div>
                    <div className="text-xs text-gray-500">{user.department ?? '-'}</div>
                    {user.phone && <div className="text-xs text-gray-400">{user.phone}</div>}
                  </td>
                  <td className="px-6 py-4 text-gray-500 text-xs">
                    {user.createdAt
                      ? new Date(user.createdAt).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })
                      : '-'}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end">
                      <RowActions label={`Aksi user ${user.username}`} items={[
                        { key: 'edit', label: 'Edit user', icon: <ActionIcon action="edit" />, onClick: () => handleEdit(user), hidden: !canUpdate },
                        { key: 'delete', label: 'Hapus user', icon: <ActionIcon action="delete" />, onClick: () => handleDelete(user), danger: true, hidden: !canDelete },
                      ]} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={20} total={loaded?.total ?? 0} onPageChange={setPage} activeClass="bg-blue-500 text-white border-blue-500" />
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setShowModal(false)}></div>
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto animate-in zoom-in duration-300">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 text-blue-600 rounded-xl">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-800">{editingId ? "Edit User" : "Tambah User Baru"}</h3>
                </div>
                <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Username</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={50}
                    placeholder="johndoe"
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value.toLowerCase().replace(/\s/g, '') })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Email</label>
                  <input
                    type="email"
                    required
                    maxLength={191}
                    placeholder="john@example.com"
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    maxLength={150}
                    placeholder="Budi Santoso"
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Bagian</label>
                    <select
                      aria-label="Bagian"
                      required
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
                      value={selectedBagian?.key ?? ""}
                      onChange={(e) => handleBagianChange(e.target.value)}
                    >
                      <option value="">Pilih bagian</option>
                      {bagianOptions.map((bagian) => (
                        <option key={bagian.key} value={bagian.key}>{bagian.label}</option>
                      ))}
                    </select>
                    {roles.length === 0 && (
                      <p className="mt-1 text-xs text-gray-400">Memuat daftar bagian...</p>
                    )}
                    {canCreateRole && (
                      <div className="mt-2">
                        {!showRoleForm ? (
                          <button
                            type="button"
                            aria-label="Tambah Role Baru"
                            onClick={() => { setShowRoleForm(true); setQuickError(""); }}
                            className="text-xs font-bold text-blue-600 hover:text-blue-700"
                          >
                            + Tambah Role Baru
                          </button>
                        ) : (
                          <div className="mt-2 space-y-2 p-3 bg-blue-50/60 border border-blue-100 rounded-xl">
                            <input
                              type="text"
                              aria-label="Nama role baru"
                              maxLength={100}
                              placeholder="Nama role"
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all text-xs"
                              value={newRoleName}
                              onChange={(e) => setNewRoleName(e.target.value)}
                            />
                            <select
                              aria-label="Divisi role baru"
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all text-xs"
                              value={newRoleDomainId}
                              onChange={(e) => setNewRoleDomainId(e.target.value)}
                            >
                              <option value="">Tanpa divisi</option>
                              {domains.map((d) => (
                                <option key={d.id} value={String(d.id)}>{d.name}</option>
                              ))}
                            </select>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                aria-label="Simpan Role"
                                onClick={handleCreateRole}
                                disabled={savingQuick}
                                className="px-3 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 disabled:opacity-60"
                              >
                                Simpan Role
                              </button>
                              <button
                                type="button"
                                aria-label="Batal"
                                onClick={() => { setShowRoleForm(false); setNewRoleName(""); setNewRoleDomainId(""); setQuickError(""); }}
                                className="px-3 py-2 bg-white border border-gray-200 text-gray-500 rounded-lg text-xs font-bold hover:bg-gray-50"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Jabatan</label>
                    <select
                      aria-label="Jabatan"
                      required
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
                      value={formData.position}
                      onChange={(e) => handlePositionChange(e.target.value)}
                    >
                      <option value="">Pilih jabatan</option>
                      {positionOptions.map((name) => (
                        <option key={name} value={name}>{positionLabel(name)}</option>
                      ))}
                      {hasLegacyPosition && (
                        <option value={formData.position}>{formData.position} (jabatan lama)</option>
                      )}
                    </select>
                    {!selectedBagian && (
                      <p className="mt-1 text-xs text-gray-400">Pilih bagian dulu untuk melihat pilihan jabatan.</p>
                    )}
                    {selectedBagian && rolePositions.length === 0 && !hasLegacyPosition && (
                      <p className="mt-1 text-xs text-gray-400">Belum ada jabatan untuk bagian ini.</p>
                    )}
                    {canCreate && (
                      <div className="mt-2">
                        {!showPositionForm ? (
                          <button
                            type="button"
                            aria-label="Tambah Jabatan"
                            onClick={() => { setShowPositionForm(true); setQuickError(""); }}
                            className="text-xs font-bold text-blue-600 hover:text-blue-700"
                          >
                            + Tambah Jabatan
                          </button>
                        ) : (
                          <div className="mt-2 space-y-2 p-3 bg-blue-50/60 border border-blue-100 rounded-xl">
                            <input
                              type="text"
                              aria-label="Nama jabatan baru"
                              maxLength={100}
                              placeholder="Nama jabatan"
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all text-xs"
                              value={newPositionName}
                              onChange={(e) => setNewPositionName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleCreatePosition();
                                }
                              }}
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                aria-label="Simpan Jabatan"
                                onClick={handleCreatePosition}
                                disabled={savingQuick}
                                className="px-3 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 disabled:opacity-60"
                              >
                                Simpan Jabatan
                              </button>
                              <button
                                type="button"
                                aria-label="Batal"
                                onClick={() => { setShowPositionForm(false); setNewPositionName(""); setQuickError(""); }}
                                className="px-3 py-2 bg-white border border-gray-200 text-gray-500 rounded-lg text-xs font-bold hover:bg-gray-50"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                    No. HP <span className="font-normal text-gray-400">(opsional)</span>
                  </label>
                  <input
                    type="tel"
                    maxLength={30}
                    placeholder="0812-3456-7890"
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                    Password {editingId && <span className="font-normal">(kosongkan kalau tidak diubah)</span>}
                  </label>
                  <input
                    type="password"
                    required={!editingId}
                    minLength={8}
                    maxLength={100}
                    placeholder="Min. 8 karakter"
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  />
                </div>

                {quickError && (
                  <div className="p-3 bg-red-50 text-red-600 text-xs rounded-xl flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    {quickError}
                  </div>
                )}

                {error && (
                  <div className="p-3 bg-red-50 text-red-600 text-xs rounded-xl flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    {error}
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-200 hover:bg-blue-700 active:scale-95 transition-all text-sm disabled:opacity-60"
                  >
                    {saving ? "Menyimpan..." : "Simpan Akun User"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
