import { atDay, shiftDay } from "./model";
export function habitStreaks(
  logs: string[],
  schedule: number[],
  today: string,
) {
  const valid = logs.filter(
    (day) => day <= today && schedule.includes(atDay(day).getDay()),
  );
  if (!schedule.length || !valid.length) return { current: 0, longest: 0 };
  const ordered = [...new Set(valid)].sort();
  const previousScheduled = (date: string) => {
    let next = shiftDay(date, -1);
    while (!schedule.includes(atDay(next).getDay())) next = shiftDay(next, -1);
    return next;
  };
  let run = 0,
    longest = 0,
    previous = "";
  for (const date of ordered) {
    run = previousScheduled(date) === previous ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = date;
  }
  const isCurrent = previous === today || previous === previousScheduled(today);
  return { current: isCurrent ? run : 0, longest };
}
