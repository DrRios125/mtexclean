function expandHex(hex: string) {
  if (hex.length === 4) {
    const r = hex[1];
    const g = hex[2];
    const b = hex[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }

  return hex.toUpperCase();
}

export function normalizeHexColor(value: string, fallback: string) {
  const trimmed = value.trim();
  if (!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed)) {
    return fallback;
  }

  return expandHex(trimmed);
}

export function getReadableTextColor(hex: string) {
  const normalized = normalizeHexColor(hex, "#10373A").slice(1);
  const red = Number.parseInt(normalized.slice(0, 2), 16);
  const green = Number.parseInt(normalized.slice(2, 4), 16);
  const blue = Number.parseInt(normalized.slice(4, 6), 16);
  const luminance = (red * 0.299 + green * 0.587 + blue * 0.114) / 255;

  return luminance > 0.65 ? "#0E1F24" : "#F9FBFA";
}
