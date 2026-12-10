
import dotenv from 'dotenv';
dotenv.config();

import { pool } from './pool';

async function checkPermissions() {
  try {
    const result = await pool.query(`
      SELECT
        current_user AS database_user,
        has_schema_privilege(current_user, 'public', 'USAGE') AS schema_usage,
        has_schema_privilege(current_user, 'public', 'CREATE') AS schema_create,
        has_table_privilege(current_user, 'public.users', 'SELECT') AS users_read,
        has_table_privilege(current_user, 'public.users', 'INSERT') AS users_insert,
        has_table_privilege(current_user, 'public.users', 'UPDATE') AS users_update,
        has_table_privilege(current_user, 'public.jobs', 'SELECT') AS jobs_read,
        has_table_privilege(current_user, 'public.jobs', 'INSERT') AS jobs_insert,
        has_table_privilege(current_user, 'public.jobs', 'UPDATE') AS jobs_update,
        has_table_privilege(current_user, 'public.jobs', 'DELETE') AS jobs_delete,
        has_table_privilege(current_user, 'public.applications', 'SELECT') AS applications_read,
        has_table_privilege(current_user, 'public.applications', 'INSERT') AS applications_insert,
        has_table_privilege(current_user, 'public.applications', 'UPDATE') AS applications_update,
        has_table_privilege(current_user, 'public.alerts', 'SELECT') AS alerts_read,
        has_table_privilege(current_user, 'public.alerts', 'INSERT') AS alerts_insert
    `);

    console.table(result.rows);
  } catch (error) {
    console.error('Permission check failed:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

checkPermissions();
