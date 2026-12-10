import { ChatGoogle } from '@langchain/google/node';

/** Lazy construction keeps builds and deterministic tests independent of Vertex credentials. */
export function createModel() {
  const projectId = process.env['GOOGLE_CLOUD_PROJECT'];
  if (!projectId)
    throw new Error(
      'Set GOOGLE_CLOUD_PROJECT and sign in with Application Default Credentials.',
    );
  return new ChatGoogle({
    apiKey: '',
    platformType: 'gcp',
    googleAuthOptions: { projectId },
    location: process.env['GOOGLE_CLOUD_LOCATION'] || 'global',
    model: process.env['GEMINI_MODEL'] || 'gemini-3.5-flash-lite',
    maxRetries: 1,
  });
}
