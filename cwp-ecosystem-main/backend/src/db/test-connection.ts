
import dotenv from 'dotenv';

dotenv.config();
import { pool } from './pool';

async function testConnection() {
  try {
    const result = await pool.query(
      'SELECT NOW() AS current_time, version() AS database_version'
    );

    console.log('PostgreSQL connection successful!');
    console.log('Database time:', result.rows[0].current_time);
    console.log('Database version:', result.rows[0].database_version);
  } catch (error) {
    console.error('PostgreSQL connection failed:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

testConnection();
