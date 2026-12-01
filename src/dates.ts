/** Deterministic UTC calendar dates. No local/UTC mixing after reading today's date. */
export type Unit = 'day' | 'week' | 'month' | 'year';
export type Alignment = 'none' | 'next-monday' | 'calendar';
export interface PlanInput {
  startDate?: string;
  fromDate?: string; // PowerShell v0.1 compatibility
  sprintLengthDays?: number; // PowerShell v0.1 compatibility
  unit?: Unit;
  every?: number;
  align?: Alignment;
  count?: number;
  prefix?: string;
}
export interface PlannedIteration {
  name: string;
  startDate: string;
  finishDate: string;
}
export interface ResolvedPlan {
  unit: Unit;
  every: number;
  align: Alignment;
  count: number;
  anchorDate: string;
  entries: PlannedIteration[];
}

const MS_DAY = 86_400_000;
const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

function assertRange(n: number, min: number, max: number, label: string): void {
  if (!Number.isSafeInteger(n) || n < min || n > max) {
    throw new Error(`${label} must be an integer from ${min} to ${max}.`);
  }
}

function makeDate(y: number, m: number, d: number): Date {
  if (!Number.isInteger(y) || y < 1 || y > 9999) {
    throw new Error('Iteration date is outside the supported years 0001–9999.');
  }
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(y, m - 1, d);
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    throw new Error('Invalid calendar date.');
  }
  return date;
}
function daysInMonth(y: number, m: number): number {
  // Last day of month m; use the year 2000 trick to avoid JS Date's year 0-99 coercion.
  const date = makeDate(y, m, 1);
  date.setUTCMonth(date.getUTCMonth() + 1);
  date.setUTCDate(0);
  return date.getUTCDate();
}
export function parseIsoDate(raw: string): Date {
  if (!isoDatePattern.test(raw)) {
    throw new Error(`Date '${raw}' must use yyyy-MM-dd (ISO 8601 date-only format).`);
  }
  const [y, m, d] = raw.split('-').map(Number);
  try { return makeDate(y!, m!, d!); }
  catch { throw new Error(`Invalid calendar date '${raw}'.`); }
}
export function formatIsoDate(date: Date): string {
  if (date.getUTCFullYear() < 1 || date.getUTCFullYear() > 9999 || !Number.isFinite(date.getTime())) {
    throw new Error('Iteration date is outside the supported years 0001–9999.');
  }
  return `${String(date.getUTCFullYear()).padStart(4, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}
function addDays(origin: Date, number: number): Date {
  if (!Number.isSafeInteger(number)) throw new Error('Date offset exceeds supported range.');
  const date = new Date(origin.getTime() + number * MS_DAY);
  formatIsoDate(date); // enforce supported range
  return date;
}
function addMonths(origin: Date, months: number): Date {
  if (!Number.isSafeInteger(months)) throw new Error('Month offset exceeds supported range.');
  const count = (origin.getUTCFullYear() - 1) * 12 + origin.getUTCMonth() + months;
  const year = Math.floor(count / 12) + 1;
  const month = ((count % 12) + 12) % 12 + 1;
  if (year < 1 || year > 9999) throw new Error('Iteration date is outside the supported years 0001–9999.');
  return makeDate(year, month, Math.min(origin.getUTCDate(), daysInMonth(year, month)));
}
function addYears(origin: Date, years: number): Date {
  if (!Number.isSafeInteger(years)) throw new Error('Year offset exceeds supported range.');
  const year = origin.getUTCFullYear() + years;
  if (year < 1 || year > 9999) throw new Error('Iteration date is outside the supported years 0001–9999.');
  const month = origin.getUTCMonth() + 1;
  return makeDate(year, month, Math.min(origin.getUTCDate(), daysInMonth(year, month)));
}
function periodStart(anchor: Date, unit: Unit, every: number, position: number): Date {
  const offset = every * position;
  switch (unit) {
    case 'day': return addDays(anchor, offset);
    case 'week': return addDays(anchor, offset * 7);
    case 'month': return addMonths(anchor, offset);
    case 'year': return addYears(anchor, offset);
  }
}
function todayLocalAsUtcDate(): Date {
  const local = new Date();
  return makeDate(local.getFullYear(), local.getMonth() + 1, local.getDate());
}

export function buildPlan(input: PlanInput, referenceDate?: string): ResolvedPlan {
  if (input.startDate !== undefined && input.fromDate !== undefined) {
    throw new Error('Specify only one of --start-date and --from-date.');
  }
  if (input.sprintLengthDays !== undefined && (input.unit !== undefined || input.every !== undefined)) {
    throw new Error('--sprint-length-days cannot be combined with --unit or --every.');
  }
  if (input.unit !== undefined && !['day', 'week', 'month', 'year'].includes(input.unit)) {
    throw new Error(`Unsupported --unit: ${input.unit}`);
  }
  if (input.align !== undefined && !['none', 'next-monday', 'calendar'].includes(input.align)) {
    throw new Error(`Unsupported --align: ${input.align}`);
  }
  const unit: Unit = input.unit ?? 'week';
  const count = input.count ?? 6;
  assertRange(count, 1, 100, '--count');
  const every = input.sprintLengthDays !== undefined
    ? input.sprintLengthDays / 7
    : input.every ?? (unit === 'week' ? 2 : 1);
  if (input.sprintLengthDays !== undefined && (!Number.isInteger(input.sprintLengthDays / 7) || input.sprintLengthDays < 7)) {
    throw new Error('--sprint-length-days must be a positive multiple of 7.');
  }
  assertRange(every, 1, 120, '--every');
  const align: Alignment = input.align ?? (unit === 'week' && input.startDate === undefined ? 'next-monday' : 'none');
  if (align === 'next-monday' && unit !== 'week') {
    throw new Error('--align next-monday is supported only for --unit week.');
  }
  const prefix = input.prefix ?? 'Sprint';
  if (!prefix.trim() || /[\\/:*?"<>|#$&+\p{Cc}]/u.test(prefix)) {
    throw new Error('Prefix is empty or contains forbidden Azure DevOps iteration node characters.');
  }
  const rawDate = input.startDate ?? input.fromDate ?? referenceDate;
  const date = rawDate === undefined ? todayLocalAsUtcDate() : parseIsoDate(rawDate);
  let anchor = date;
  if (align === 'next-monday') {
    const daysToMonday = (8 - date.getUTCDay()) % 7;
    anchor = addDays(date, daysToMonday);
  } else if (align === 'calendar') {
    if (unit === 'week') anchor = addDays(date, -((date.getUTCDay() + 6) % 7));
    else if (unit === 'month') anchor = makeDate(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
    else if (unit === 'year') anchor = makeDate(date.getUTCFullYear(), 1, 1);
  }
  const entries: PlannedIteration[] = [];
  for (let i = 0; i < count; i++) {
    // Always advance from the original anchor; avoid 31 January -> 28 February -> 28 March drift.
    const start = periodStart(anchor, unit, every, i);
    const finish = addDays(periodStart(anchor, unit, every, i + 1), -1);
    const startDate = formatIsoDate(start);
    const finishDate = formatIsoDate(finish);
    const name = `${prefix} ${startDate}`;
    if (name.length > 255) throw new Error(`Azure DevOps iteration name exceeds 255 characters: '${name}'.`);
    entries.push({name, startDate, finishDate});
  }
  return {unit, every, align, count, anchorDate: formatIsoDate(anchor), entries};
}

/** Normalize Azure DevOps API date-only/midnight-UTC values for comparisons. */
export function parseApiDate(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return formatIsoDate(value);
  if (typeof value !== 'string') throw new Error('Unexpected Azure DevOps iteration date type.');
  const raw = value.trim();
  if (!raw) return null;
  if (isoDatePattern.test(raw)) return formatIsoDate(parseIsoDate(raw));
  if (/^\d{4}-\d{2}-\d{2}T/.test(raw)) {
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) throw new Error(`Invalid API iteration date '${raw}'.`);
    return formatIsoDate(parsed);
  }
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s|$)/.exec(raw);
  if (us) return formatIsoDate(makeDate(Number(us[3]), Number(us[1]), Number(us[2])));
  throw new Error(`Unrecognized API iteration date '${raw}'.`);
}
