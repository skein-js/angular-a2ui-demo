import { parse, deparse } from 'pgsql-parser';
import { database } from './database.js';

const allowedViews = new Set(['expenses', 'sales', 'stock']);
const aggregates = new Set(['count', 'sum', 'avg', 'min', 'max']);
const operators = new Set(['=', '<>', '!=', '<', '<=', '>', '>=']);
const allowedNodes = new Set([
  'ResTarget',
  'A_Const',
  'ColumnRef',
  'String',
  'A_Star',
  'A_Expr',
  'BoolExpr',
  'SortBy',
  'FuncCall',
  'NullTest',
]);
const fields = new Set([
  'val',
  'name',
  'fields',
  'sval',
  'ival',
  'fval',
  'boolval',
  'isnull',
  'kind',
  'lexpr',
  'rexpr',
  'boolop',
  'args',
  'node',
  'sortby_dir',
  'sortby_nulls',
  'arg',
  'nulltesttype',
  'argisrow',
  'funcname',
  'funcformat',
  'agg_star',
  'location',
]);
const selectFields = new Set([
  'targetList',
  'fromClause',
  'whereClause',
  'groupClause',
  'havingClause',
  'sortClause',
  'limitCount',
  'limitOption',
  'op',
]);

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function tokens(list: unknown) {
  return Array.isArray(list)
    ? list.map((part) => record(record(part)['String'])['sval'])
    : [];
}

function supportedExpression(value: unknown): boolean {
  if (Array.isArray(value)) return value.every(supportedExpression);
  if (value === null || typeof value !== 'object') return true;
  for (const [key, child] of Object.entries(record(value))) {
    if (!allowedNodes.has(key) && !fields.has(key)) return false;
    const node = record(child);
    if (key === 'FuncCall') {
      const names = tokens(node['funcname']);
      if (names.length !== 1 || !aggregates.has(String(names[0]))) return false;
    }
    if (key === 'A_Expr') {
      const names = tokens(node['name']);
      if (
        node['kind'] !== 'AEXPR_OP' ||
        names.length !== 1 ||
        !operators.has(String(names[0]))
      )
        return false;
    }
    if (!supportedExpression(child)) return false;
  }
  return true;
}

export async function checkedSelect(sql: string) {
  if (sql.length > 2000)
    throw new Error('Keep the reporting query under 2,000 characters.');
  const parsed = await parse(sql);
  const first = parsed.stmts?.[0]?.stmt;
  const select = record(record(first)['SelectStmt']);
  const from = select['fromClause'];
  const relation =
    Array.isArray(from) && from.length === 1
      ? record(record(from[0])['RangeVar'])
      : {};
  const expressions = Object.entries(select).filter(
    ([key]) => key !== 'fromClause',
  );
  if (
    parsed.stmts?.length !== 1 ||
    relation['schemaname'] !== 'reporting' ||
    relation['catalogname'] !== undefined ||
    !allowedViews.has(String(relation['relname'])) ||
    !expressions.every(
      ([key, expression]) =>
        selectFields.has(key) && supportedExpression(expression),
    ) ||
    select['op'] !== 'SETOP_NONE'
  ) {
    throw new Error(
      'Use one simple SELECT from reporting.expenses, reporting.sales, or reporting.stock.',
    );
  }
  // Deparse the single, inspected statement rather than concatenating model text.
  return (await deparse(parsed)).trim().replace(/;$/, '');
}

export async function queryReporting(sql: string) {
  const statement = await checkedSelect(sql);
  const client = await database('sql').connect();
  try {
    await client.query('BEGIN READ ONLY');
    await client.query("SET LOCAL statement_timeout = '1500ms'");
    await client.query('SET LOCAL search_path = pg_catalog');
    const result = await client.query({
      text: 'SELECT * FROM (' + statement + ') AS report_rows LIMIT $1',
      values: [51],
    });
    return {
      sql: statement,
      rows: result.rows.slice(0, 50),
      truncated: result.rows.length > 50,
    };
  } finally {
    try {
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
  }
}
