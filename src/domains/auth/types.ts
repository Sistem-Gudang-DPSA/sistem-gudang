export interface AuthUser {
  id: number;
  username: string;
  email: string;
  // Official identity printed on approval forms. Null for accounts made before the fields existed.
  fullName?: string | null;
  position?: string | null;
  department?: string | null;
  phone?: string | null;
  roleId: number;
  roleName: string;
  isSuperadmin: boolean;
  // Divisi of the role ("inventory", "ppic", ...). null = no divisi, so sidebar falls back to permissions only.
  domainCode?: string | null;
  permissions: string[];
}

export interface LoginResult {
  user: AuthUser;
  accessToken: string;
}
