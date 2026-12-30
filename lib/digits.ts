// Canonical ASCII digits at query, PIN and phone boundaries.
export function asciiDigits(input: string) {
  return input.replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6));
}

// Display only. Inputs, identifiers and persisted quantities retain their canonical representation.
export function displayNumber(value: number, isBn = false, decimals?: 1 | 2) {
  return value.toLocaleString(
    isBn ? 'bn-IN' : 'en-IN',
    decimals ? { minimumFractionDigits: decimals, maximumFractionDigits: decimals } : undefined
  );
}
