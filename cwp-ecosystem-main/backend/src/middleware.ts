// Role helpers are implemented in index.ts for this version.
// Kept for compatibility with older imports.
export function requireAuth(req: any, res: any, next: any) {
  if (!req.sessionUser) return res.status(401).json({ error: 'Sign in required' });
  next();
}
export function requireRole(...roles: string[]) {
  return (req: any, res: any, next: any) => {
    if (!req.sessionUser) return res.status(401).json({ error: 'Sign in required' });
    if (req.sessionUser.role === 'chief_admin' || roles.includes(req.sessionUser.role)) return next();
    return res.status(403).json({ error: 'Role not allowed' });
  };
}
export function requireChief(req: any, res: any, next: any) {
  if (req.sessionUser?.role !== 'chief_admin') return res.status(403).json({ error: 'Chief Admin only' });
  next();
}
