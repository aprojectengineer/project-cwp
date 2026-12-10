# CWP Job Portal — Role Matrix (v7.4)

Aligned with official Roles & Responsibilities document.

## Hierarchy

```
Chief Admin
  └── Admin
        ├── Editor (content quality)
        ├── Moderator (safety & reports)
        └── Data Entry (data management)
```

Public roles: **Seeker**, **Recruiter**

## Permission matrix (backend enforced)

| Functionality            | Chief | Admin      | Editor       | Moderator | Data Entry     |
|--------------------------|-------|------------|--------------|-----------|----------------|
| Manage Admin accounts    | Yes   | Limited    | No           | No        | No             |
| Manage staff roles       | Yes   | Authorized | No           | No        | No             |
| Manage users             | Yes   | Yes        | No           | Flag only | No             |
| Add job listings         | Yes   | Yes        | No           | No        | Yes            |
| Edit job content         | Yes   | Yes        | Content only | No        | Own/authorized |
| Approve / publish jobs   | Yes   | Yes        | If authorized| No        | No             |
| Moderate reported jobs   | Yes   | Yes        | Flag only    | Yes       | No             |
| Manage applications      | Yes   | Yes        | No           | No        | No             |
| View audit logs          | Yes   | Authorized | No           | Own       | Own            |
| Platform settings        | Yes   | Limited    | No           | No        | No             |

## Workflow rules

1. **Data Entry** creates jobs with status `pending_review` (cannot publish).
2. **Admin / Chief** approve → `published` (or reject).
3. **Moderator** can hide jobs (`hidden`) and review reports.
4. **Editor** focuses on content quality; no role management.
5. **Admin** cannot create or modify Chief Admin accounts.
6. Public job list only shows `published` jobs by default.

## Routes

| Role        | Primary dashboard        |
|-------------|--------------------------|
| Seeker      | /portal/dashboard        |
| Data Entry  | /portal/upload           |
| Moderator   | /portal/moderate         |
| Editor      | /portal/edit             |
| Admin       | /portal/admin            |
| Chief Admin | /portal/chief            |
