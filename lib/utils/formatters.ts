export function getInitials(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatPhone(value: string) {
  const digits = value.replace(/\D/g, "");

  if (digits.length !== 10) {
    return value;
  }

  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

export function formatSquareFootage(value: number | null) {
  if (!value) {
    return "Not set";
  }

  return `${value.toLocaleString()} sq ft`;
}

export function formatCurrency(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return "Not set";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatPercent(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return "Not set";
  }

  return `${value.toFixed(1)}%`;
}

export function compactAddress(value: string) {
  if (!value.trim()) {
    return "Not provided";
  }

  return value
    .split("\n")
    .map((segment) => segment.trim())
    .filter(Boolean)
    .join(", ");
}
