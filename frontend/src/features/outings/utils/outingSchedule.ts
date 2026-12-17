/** Earlier clock times belong to the next calendar day, not a negative duration. */
export function outingEndDateTime(date: string, startTime: string, endTime: string): string {
  if (!date) return "";
  if (!endTime) return `${date}T`;
  if (startTime && endTime < startTime) {
    const [year, month, day] = date.split("-").map(Number);
    const nextDay = new Date(Date.UTC(year, month - 1, day + 1));
    return `${nextDay.toISOString().slice(0, 10)}T${endTime}`;
  }
  return `${date}T${endTime}`;
}
