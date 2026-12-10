/**
 * CWP Job Portal — Roles & Permissions
 * Aligned with official Roles & Responsibilities document.
 *
 * Hierarchy:
 *   Chief Admin > Admin > Editor | Moderator | Data Entry
 *   + Seeker / Recruiter (public roles)
 */

export type Role =
  | 'seeker'
  | 'recruiter'
  | 'data_entry'
  | 'moderator'
  | 'editor'
  | 'admin'
  | 'chief_admin';

export const ROLE_LABEL: Record<Role, string> = {
  seeker: 'Job Seeker',
  recruiter: 'Recruiter',
  data_entry: 'Data Entry',
  moderator: 'Moderator',
  editor: 'Editor',
  admin: 'Admin',
  chief_admin: 'Chief Admin',
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  seeker: 'Browse jobs, apply, track applications, save jobs.',
  recruiter: 'Post jobs (if enabled), view applicants for own jobs.',
  data_entry:
    'Add new job listings. Entries go to review — cannot publish directly.',
  moderator:
    'Review reported jobs, flag suspicious content, hide listings when authorized.',
  editor:
    'Review and improve job content quality (grammar, clarity, guidelines).',
  admin:
    'Day-to-day platform operations: users, jobs, applications, staff tasks.',
  chief_admin:
    'Full platform control: admins, roles, security, audit, settings.',
};

/** Permission keys used by RoleGate and backend */
export type Permission =
  | 'add_job'              // Data Entry, Admin, Chief, Recruiter
  | 'edit_job_content'     // Editor (content), Admin, Chief, own Data Entry
  | 'approve_publish_job'  // Admin, Chief (Editor only if authorized)
  | 'moderate_jobs'        // Moderator, Admin, Chief
  | 'flag_job'             // Moderator, Editor, Admin, Chief
  | 'hide_job'             // Moderator (temp), Admin, Chief
  | 'manage_applications'  // Admin, Chief
  | 'manage_users'         // Admin, Chief
  | 'manage_staff_roles'   // Chief, Admin (authorized)
  | 'manage_admin_accounts'// Chief only (Admin limited)
  | 'view_audit'           // Chief, Admin (authorized)
  | 'platform_settings'    // Chief, Admin limited
  | 'apply_job'            // Seeker, Recruiter
  | 'save_job'             // Seeker
  | 'post_job_recruiter'  // Recruiter
  // ---- Ecosystem modules (Directory / News / Events) ----
  | 'review_content'       // Moderator, Editor, Admin, Chief: staff review queues
  | 'write_news'           // Data Entry, Editor, Admin, Chief
  | 'submit_listing';      // Any signed-in user (listings go to review)

const PERM_MAP: Record<Permission, Role[]> = {
  add_job: ['data_entry', 'admin', 'chief_admin', 'recruiter'],
  edit_job_content: ['editor', 'admin', 'chief_admin', 'data_entry'],
  approve_publish_job: ['admin', 'chief_admin'],
  moderate_jobs: ['moderator', 'admin', 'chief_admin'],
  flag_job: ['moderator', 'editor', 'admin', 'chief_admin'],
  hide_job: ['moderator', 'admin', 'chief_admin'],
  manage_applications: ['admin', 'chief_admin'],
  manage_users: ['admin', 'chief_admin'],
  manage_staff_roles: ['admin', 'chief_admin'],
  manage_admin_accounts: ['chief_admin'], // Admin cannot create/modify Chief
  view_audit: ['admin', 'chief_admin'],
  platform_settings: ['chief_admin'],
  apply_job: ['seeker', 'recruiter'],
  save_job: ['seeker'],
  post_job_recruiter: ['recruiter', 'admin', 'chief_admin'],
  review_content: ['moderator', 'editor', 'admin', 'chief_admin'],
  write_news: ['data_entry', 'editor', 'admin', 'chief_admin'],
  submit_listing: ['seeker', 'recruiter', 'data_entry', 'moderator', 'editor', 'admin', 'chief_admin'],
};

export function can(role: Role | null | undefined, perm: Permission | string): boolean {
  if (!role) return false;
  if (role === 'chief_admin') return true; // full access
  const allowed = PERM_MAP[perm as Permission];
  if (!allowed) return false;
  return allowed.includes(role);
}

export function dashboardFor(role: Role | null | undefined): string {
  if (!role) return '/portal';
  const map: Record<Role, string> = {
    seeker: '/portal/dashboard',
    recruiter: '/portal/employer',
    data_entry: '/portal/upload',
    moderator: '/portal/moderate',
    editor: '/portal/edit',
    admin: '/portal/admin',
    chief_admin: '/portal/chief',
  };
  return map[role] || '/portal';
}

/** Staff operational roles (invite-only) */
export const STAFF_ROLES: Role[] = [
  'data_entry',
  'moderator',
  'editor',
  'admin',
  'chief_admin',
];

export function isStaff(role: Role | null | undefined): boolean {
  return !!role && STAFF_ROLES.includes(role);
}
