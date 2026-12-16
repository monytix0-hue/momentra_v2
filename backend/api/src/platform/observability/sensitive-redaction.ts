const SENSITIVE_KEY =
  /(note|description|body|amount|token|authorization|password|signed.?url|download.?url|mood|feeling|memory|content|push.?token|secret|invite.?code)/i;

const SENSITIVE_VALUE =
  /(bearer\s+[a-z0-9._-]{12,}|eyJ[A-Za-z0-9_-]{12,}|[?&]token=|supabase\.co\/storage\/v1\/object\/sign\/)/i;

/** Raw company invite codes must never appear in request path logs (WP-P2.3). */
const COMPANY_INVITE_PATH =
  /(\/v1\/biz\/company-invites\/|\/api\/v1\/biz\/company-invites\/)([^/?#]+)/gi;

const REDACTED = '[redacted]';

/** Mask raw company invite codes embedded in HTTP paths. */
export function redactRequestPath(path: string): string {
  return path.replace(COMPANY_INVITE_PATH, '$1[redacted]');
}

/** Strip notes, memory/mood text, amounts, tokens, and signed URLs before a value is logged. */
export function redactForLog(value: unknown, key?: string): unknown {
  if (key && SENSITIVE_KEY.test(key)) return REDACTED;
  if (typeof value === 'string') {
    if (key === 'route' || key === 'path' || key === 'url') {
      return redactRequestPath(SENSITIVE_VALUE.test(value) ? REDACTED : value);
    }
    return SENSITIVE_VALUE.test(value) ? REDACTED : value;
  }
  if (Array.isArray(value)) return value.map((item) => redactForLog(item));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [childKey, child] of Object.entries(value as Record<string, unknown>)) {
      out[childKey] = redactForLog(child, childKey);
    }
    return out;
  }
  return value;
}
