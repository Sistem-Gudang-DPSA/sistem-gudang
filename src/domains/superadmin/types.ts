export interface Role {
  id: number;
  name: string;
  domainId: number | null;
  isSuperadmin: boolean;
  permissionIds: number[];
}

export interface Domain {
  id: number;
  code: string;
  name: string;
}

export interface CreateRoleInput {
  name: string;
  domainId: number | null;
  isSuperadmin: false;
}

export interface UpdateRoleInput {
  name: string;
  domainId: number | null;
}

export interface Permission {
  id: number;
  code: string;
  resource: string;
  action: string;
  domainId: number | null;
}

// Jabatan master, one list per role. The user form only offers the positions of
// the selected role, so role PPIC cannot be paired with a gudang jabatan.
export interface Position {
  id: number;
  roleId: number;
  name: string;
}

export interface CreatePositionInput {
  roleId: number;
  name: string;
}

export interface CreateUserInput {
  username: string;
  email: string;
  password: string;
  roleId: number;
  // Identity printed on approval forms, required by the API on create.
  fullName: string;
  position: string;
  department: string;
  phone?: string;
}

export interface CreatedUser {
  id: number;
  username: string;
  email: string;
  fullName: string | null;
  position: string | null;
  department: string | null;
  phone: string | null;
  roleId: number;
  roleName: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface UserAccount {
  id: number;
  username: string;
  email: string;
  fullName: string | null;
  position: string | null;
  department: string | null;
  phone: string | null;
  roleId: number;
  roleName: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface UpdateUserInput {
  username?: string;
  email?: string;
  password?: string;
  roleId?: number;
  fullName?: string;
  position?: string;
  department?: string;
  // null clears the stored phone number.
  phone?: string | null;
}

export type BugReportStatus = "OPEN" | "DIPROSES" | "SELESAI";

export interface BugReport {
  id: number;
  description: string;
  pageUrl: string;
  userAgent: string;
  screenshot: { thumb: string; display: string } | null;
  status: BugReportStatus;
  reporterName: string;
  reporterRole: string;
  handledByName: string | null;
  itNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export type AuditAction = "CREATE" | "UPDATE" | "DELETE" | "CANCEL";

export interface AuditLog {
  id: number;
  userId: number | null;
  username: string | null;
  action: AuditAction;
  tableName: string;
  recordId: number;
  oldValues: unknown;
  newValues: unknown;
  createdAt: string;
}

export interface AuditLogParams {
  page?: number;
  pageSize?: number;
  tableName?: string;
  recordId?: number;
  action?: AuditAction;
  startDate?: string;
  endDate?: string;
}
