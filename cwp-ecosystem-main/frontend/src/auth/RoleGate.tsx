import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { can, ROLE_LABEL, type Permission, type Role } from './roles';

export function RoleGate({
  perm,
  children,
  fallback,
}: {
  perm: Permission | string;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { user } = useAuth() as { user: { role?: Role } | null };
  const role = (user?.role as Role) || null;

  if (!can(role, perm)) {
    if (fallback) return <>{fallback}</>;
    return (
      <div className="card" style={{ maxWidth: 520, margin: '40px auto' }}>
        <h2>Not allowed</h2>
        <p>
          Your role ({role ? ROLE_LABEL[role] || role : 'signed out'}) cannot
          perform this action.
        </p>
        <p style={{ color: '#666', fontSize: 14 }}>
          Contact an Admin if you believe this is an error.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
