/**
 * Operator-facing text for a Zod failure.
 * Zod's `error.message` is the raw issues JSON (`[{"code":"unrecognized_keys",...}]`);
 * never send that string to a client as-is.
 */
import { z } from 'zod';

function unrecognizedKeysOf(issue: z.ZodIssue): string[] {
  if (issue.code !== 'unrecognized_keys') return [];
  const keys = (issue as { keys?: unknown }).keys;
  return Array.isArray(keys) ? keys.map(String) : [];
}

function formatZodIssue(issue: z.ZodIssue): string {
  if (issue.code === 'unrecognized_keys') {
    const keys = unrecognizedKeysOf(issue);
    if (keys.length === 1) return `This form sent a field the server doesn't accept: ${keys[0]}.`;
    if (keys.length > 1) return `This form sent fields the server doesn't accept: ${keys.join(', ')}.`;
  }
  const path = issue.path.map(String).filter((part) => part.length > 0).join('.');
  return path ? `${path}: ${issue.message}` : issue.message;
}

export function formatZodError(error: z.ZodError): string {
  const text = error.issues.map(formatZodIssue).filter(Boolean).join(' ').trim();
  return text || 'Please check the form and try again.';
}

/** Parse unrecognized keys out of a raw Zod `error.message` (JSON issues array). */
export function unrecognizedKeysFromZodMessage(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('[')) return [];
  try {
    const issues = JSON.parse(trimmed) as Array<{ code?: string; keys?: unknown }>;
    if (!Array.isArray(issues)) return [];
    const keys: string[] = [];
    for (const issue of issues) {
      if (issue?.code === 'unrecognized_keys' && Array.isArray(issue.keys)) {
        keys.push(...issue.keys.map(String));
      }
    }
    return keys;
  } catch {
    return [];
  }
}
