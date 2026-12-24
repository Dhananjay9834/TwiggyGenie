const SENSITIVE_FIELDS = new Set([
  'authorization',
  'confirmationid',
  'deliveryaddress',
  'token',
]);
const MAX_DEPTH = 6;
const MAX_ARRAY_ITEMS = 20;
const MAX_OBJECT_FIELDS = 50;
const MAX_STRING_LENGTH = 1000;

function sanitizeToolTraceValue(value, key = '', depth = 0) {
  if (SENSITIVE_FIELDS.has(key.toLowerCase())) return '[redacted]';
  if (typeof value === 'string') {
    return value.length > MAX_STRING_LENGTH
      ? `${value.slice(0, MAX_STRING_LENGTH)} [truncated]`
      : value;
  }
  if (value === null || typeof value !== 'object') return value;
  if (depth >= MAX_DEPTH) return '[truncated]';

  if (Array.isArray(value)) {
    const items = value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => sanitizeToolTraceValue(item, '', depth + 1));
    if (value.length > MAX_ARRAY_ITEMS) {
      items.push({ _truncatedItems: value.length - MAX_ARRAY_ITEMS });
    }
    return items;
  }

  const entries = Object.entries(value);
  const sanitized = Object.fromEntries(
    entries
      .slice(0, MAX_OBJECT_FIELDS)
      .map(([field, fieldValue]) => [
        field,
        sanitizeToolTraceValue(fieldValue, field, depth + 1),
      ]),
  );
  if (entries.length > MAX_OBJECT_FIELDS) {
    sanitized._truncatedFields = entries.length - MAX_OBJECT_FIELDS;
  }
  return sanitized;
}

module.exports = { sanitizeToolTraceValue };
