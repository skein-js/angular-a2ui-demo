import { Auth, HTTPException } from '@langchain/langgraph-sdk/auth';
import { allowedOrigins, isInternal } from './internal.js';

export const auth = new Auth().authenticate((request) => {
  if (isInternal(request)) return { identity: 'shop-runtime', permissions: [] };
  const path = new URL(request.url).pathname;
  if (
    path.startsWith('/api/shop/') &&
    allowedOrigins.has(request.headers.get('origin') ?? '')
  ) {
    return { identity: 'shop-owner', permissions: [] };
  }
  throw new HTTPException(401, {
    message: 'Use one of the local shop demo apps.',
  });
});
