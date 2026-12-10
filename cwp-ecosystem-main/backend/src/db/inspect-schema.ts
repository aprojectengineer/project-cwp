
import dotenv from 'dotenv';

dotenv.config();
import { pool } from './pool';

async function inspectSchema() {
  try {
    const tables = [
      'users',
      'jobs',
      'applications',
      'alerts',
      'invites',
      'password_resets',
      'email_verifications',
      'audit_logs',
    ];

    const columns = await pool.query(
      `SELECT table_name, column_name, data_type,
              is_nullable, column_default
       FROM information_schema.columns
       WHERE table_schema = 'public'
       AND table_name = ANY($1)
       ORDER BY table_name, ordinal_position`,
      [tables]
    );

    const constraints = await pool.query(
      `SELECT conrelid::regclass::text AS table_name,
              conname AS constraint_name,
              pg_get_constraintdef(oid) AS definition
       FROM pg_constraint
       WHERE connamespace = 'public'::regnamespace
       ORDER BY conrelid::regclass::text, conname`
    );

    const rls = await pool.query(
      `SELECT c.relname AS table_name,
              c.relrowsecurity AS rls_enabled,
              c.relforcerowsecurity AS force_rls
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public'
       AND c.relkind = 'r'
       ORDER BY c.relname`
    );

    const policies = await pool.query(
      `SELECT tablename, policyname, cmd, roles
       FROM pg_policies
       WHERE schemaname = 'public'
       ORDER BY tablename, policyname`
    );

    console.log('\n=== DATABASE COLUMNS ===');
    console.table(columns.rows);

    console.log('\n=== DATABASE CONSTRAINTS ===');
    console.table(constraints.rows);

    console.log('\n=== ROW LEVEL SECURITY ===');
    console.table(rls.rows);

    console.log('\n=== RLS POLICIES ===');
    console.table(policies.rows);
  } catch (error) {
    console.error('Schema inspection failed:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

inspectSchema();
