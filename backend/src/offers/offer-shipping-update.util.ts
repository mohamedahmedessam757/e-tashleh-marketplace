/** Compare merchant shipping inputs by value. Presence alone must not reprice a stored offer. */
export function offerShippingInputsChanged(
  update: { partType?: unknown; weightKg?: unknown; cylinders?: unknown },
  existing: { partType?: unknown; weightKg?: unknown; cylinders?: unknown },
): boolean {
  if (update.partType !== undefined && String(update.partType ?? '') !== String(existing.partType ?? '')) {
    return true;
  }
  if (update.weightKg !== undefined && !sameOptionalNumber(update.weightKg, existing.weightKg)) {
    return true;
  }
  if (update.cylinders !== undefined && !sameOptionalNumber(update.cylinders, existing.cylinders)) {
    return true;
  }
  return false;
}

function sameOptionalNumber(left: unknown, right: unknown): boolean {
  const a = toOptionalNumber(left);
  const b = toOptionalNumber(right);
  if (a == null && b == null) return true;
  return a === b;
}

function toOptionalNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
