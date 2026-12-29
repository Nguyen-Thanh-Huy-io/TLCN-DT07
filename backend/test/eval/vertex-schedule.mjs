import { setTimeout as sleep } from 'node:timers/promises';
export const GAP_MS = 5000;
export const RETRY_MS = [15000, 30000, 60000];
export const ROUNDS = 3;
export const rateLimited = (row) =>
  row.http.some((event) => event.status === 429);

export async function runSerial(queue, { load, execute, save, wait = sleep }) {
  let ran = false;
  for (const job of queue) {
    let previous;
    for (let attempt = 1; attempt <= RETRY_MS.length + 1; attempt++) {
      const cached = load(job, attempt);
      if (!cached && (ran || previous))
        await wait(previous ? RETRY_MS[attempt - 2] : GAP_MS);
      const result = cached ?? (await execute(job, attempt));
      if (!cached) {
        save(job, attempt, result);
        ran = true;
      }
      if (!rateLimited(result)) break;
      previous = result;
    }
  }
}
