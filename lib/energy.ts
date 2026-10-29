export type MonthlyReading = {
  year: number;
  month: number;
  electricityKwh: number | null;
};
export type Building = {
  id: string;
  name: string;
  type: "office" | "retail" | "industrial";
  readings: MonthlyReading[];
};
export const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
export function annual(readings: MonthlyReading[], year: number) {
  const rows = readings.filter((r) => r.year === year);
  const issues: string[] = [];
  const values = months.map((month, i) => {
    const matches = rows.filter((r) => r.month === i + 1);
    if (matches.length !== 1) {
      issues.push(
        `${month}: ${matches.length ? "duplicate readings" : "missing reading"}`,
      );
      return null;
    }
    const value = matches[0].electricityKwh;
    if (value === null || !Number.isFinite(value) || value < 0) {
      issues.push(
        `${month}: ${value === null ? "missing reading" : "invalid reading"}`,
      );
      return null;
    }
    return value;
  });
  if (
    rows.some((r) => !Number.isInteger(r.month) || r.month < 1 || r.month > 12)
  )
    issues.push("Invalid month number");
  return {
    values,
    issues,
    complete: values.filter((v) => v !== null).length,
    total: issues.length
      ? null
      : values.reduce<number>((sum, v) => sum + (v ?? 0), 0),
  };
}
export function analyze(building: Building, year: number) {
  const current = annual(building.readings, year),
    previous = annual(building.readings, year - 1);
  const incomplete = current.total === null || previous.total === null;
  const increased = !incomplete && current.total! > previous.total!;
  const change =
    incomplete || previous.total === 0
      ? null
      : ((current.total! - previous.total!) / previous.total!) * 100;
  const status = incomplete
    ? "Incomplete data"
    : previous.total === 0
      ? "Zero baseline"
      : increased
        ? "Usage increased"
        : "No increase";
  return { current, previous, incomplete, increased, change, status };
}
