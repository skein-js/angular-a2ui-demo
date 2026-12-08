import { randomUUID } from 'node:crypto';

const token = (process.env['SHOP_INTERNAL_TOKEN'] ??= randomUUID());
export const internalHeader = 'x-shop-runtime';
export const internalOrigin =
  'http://127.0.0.1:' + (process.env['SHOP_API_PORT'] ?? '2024');
export const allowedOrigins = new Set(
  [4200, 4201, 4202].flatMap((port) => [
    'http://localhost:' + port,
    'http://127.0.0.1:' + port,
  ]),
);

export function isInternal(request: Request) {
  return request.headers.get(internalHeader) === token;
}

export function runtime(
  path: string,
  method = 'GET',
  body?: unknown,
  idempotencyKey?: string,
  signal?: AbortSignal,
) {
  const headers = new Headers({ [internalHeader]: token });
  if (body !== undefined) headers.set('content-type', 'application/json');
  if (idempotencyKey) headers.set('idempotency-key', idempotencyKey);
  return fetch(internalOrigin + path, {
    method,
    headers,
    signal,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
