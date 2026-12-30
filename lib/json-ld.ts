/**
 * Serializes JSON-LD structured data for safe embedding inside <script type="application/ld+json">.
 * Escapes HTML/script-breaking characters and JS line separators so untrusted database values
 * cannot break out of the script element while remaining valid JSON.
 */
export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
