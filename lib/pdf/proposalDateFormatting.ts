const PROPOSAL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function padDay(value: number) {
  return String(value).padStart(2, "0");
}

function buildFormattedDate(year: number, monthIndex: number, day: number) {
  return `${PROPOSAL_MONTHS[monthIndex]} ${padDay(day)}, ${year}`;
}

function buildShortDate(year: number, monthIndex: number, day: number) {
  return `${monthIndex + 1}/${day}/${year}`;
}

export function formatProposalDate(value: string | Date | null | undefined) {
  if (!value) {
    return "";
  }

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return "";
    }

    return buildFormattedDate(
      value.getUTCFullYear(),
      value.getUTCMonth(),
      value.getUTCDate(),
    );
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    const monthIndex = Number(month) - 1;

    if (monthIndex >= 0 && monthIndex < PROPOSAL_MONTHS.length) {
      return buildFormattedDate(Number(year), monthIndex, Number(day));
    }
  }

  const parsed = new Date(trimmed);

  if (Number.isNaN(parsed.getTime())) {
    return trimmed;
  }

  return buildFormattedDate(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate(),
  );
}

export function formatCoverDateShort(value: string | Date | null | undefined) {
  if (!value) {
    return "";
  }

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return "";
    }

    return buildShortDate(
      value.getUTCFullYear(),
      value.getUTCMonth(),
      value.getUTCDate(),
    );
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    return buildShortDate(Number(year), Number(month) - 1, Number(day));
  }

  const parsed = new Date(trimmed);

  if (Number.isNaN(parsed.getTime())) {
    return trimmed;
  }

  return buildShortDate(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate(),
  );
}
