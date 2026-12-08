import pg from 'pg';
import { z } from 'zod';

const roles = {
  reader: 'SHOP_READER_URI',
  sql: 'SHOP_SQL_URI',
  writer: 'SHOP_WRITER_URI',
} as const;

const pools: Partial<Record<keyof typeof roles, pg.Pool>> = {};

export function database(role: keyof typeof roles) {
  const setting = roles[role];
  const connectionString = z.url().parse(process.env[setting]);
  return (pools[role] ??= new pg.Pool({
    connectionString,
    max: 3,
    connectionTimeoutMillis: 3000,
  }));
}

export async function readRows(text: string, values: unknown[] = []) {
  const { rows } = await database('reader').query(text, values);
  return rows;
}

export async function closeDatabases() {
  await Promise.all(Object.values(pools).map((pool) => pool.end()));
}
