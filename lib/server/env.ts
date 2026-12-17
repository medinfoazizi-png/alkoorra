import { getCloudflareContext } from '@opennextjs/cloudflare';

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  throw new Error('lib/server/env.ts is server-only and must not be imported in client bundles.');
}

export type ServerSecretName = 'API_FOOTBALL_KEY' | 'DEBUG_SECRET' | 'SSTATS_API_KEY';

export type ServerSecretSource =
  | 'cloudflare-worker-secret'
  | 'cloudflare-secrets-store'
  | 'process-env'
  | 'none';

export interface ServerSecretStatus {
  configured: boolean;
  source: ServerSecretSource;
}

interface SecretsStoreSecretBinding {
  get: () => Promise<string | null | undefined>;
}

interface ResolvedServerSecret extends ServerSecretStatus {
  value: string | null;
}

function isSecretsStoreBinding(binding: unknown): binding is SecretsStoreSecretBinding {
  return (
    typeof binding === 'object' &&
    binding !== null &&
    'get' in binding &&
    typeof (binding as { get?: unknown }).get === 'function'
  );
}

function normalizeSecretString(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function resolveServerSecret(name: ServerSecretName): Promise<ResolvedServerSecret> {
  try {
    const cfContext = await getCloudflareContext({ async: true });
    const env = cfContext?.env as Record<string, unknown> | undefined;
    const binding = env?.[name];

    const directValue = normalizeSecretString(binding);
    if (directValue !== null) {
      return {
        configured: true,
        source: 'cloudflare-worker-secret',
        value: directValue,
      };
    }

    if (isSecretsStoreBinding(binding)) {
      try {
        const resolved = await binding.get();
        const storeValue = normalizeSecretString(resolved);
        if (storeValue !== null) {
          return {
            configured: true,
            source: 'cloudflare-secrets-store',
            value: storeValue,
          };
        }
      } catch {
        // Secrets Store binding lookup failed; safely fall through to process.env / none
      }
    }
  } catch {
    // Cloudflare runtime context unavailable (e.g. local Bun/Node/tests); fall back to process.env
  }

  const processValue =
    typeof process !== 'undefined' && process.env
      ? normalizeSecretString(process.env[name])
      : null;

  if (processValue !== null) {
    return {
      configured: true,
      source: 'process-env',
      value: processValue,
    };
  }

  return {
    configured: false,
    source: 'none',
    value: null,
  };
}

/**
 * Returns the resolved server secret string for outbound API authentication or request validation.
 * Never logs, caches globally, or exposes secret values.
 */
export async function getServerSecretValue(name: ServerSecretName): Promise<string | null> {
  const resolved = await resolveServerSecret(name);
  return resolved.value;
}

/**
 * Returns non-secret diagnostic metadata describing whether a secret is configured and its source type.
 */
export async function getServerSecretStatus(name: ServerSecretName): Promise<ServerSecretStatus> {
  const resolved = await resolveServerSecret(name);
  return {
    configured: resolved.configured,
    source: resolved.source,
  };
}
