import { Injectable, Logger } from '@nestjs/common';

type Job<T> = { payload: T; attempts: number };

/**
 * Meta retries any webhook we do not ACK in ~5 seconds. So the controller
 * ACKs first and the work happens here, off the request path.
 *
 * This in-process implementation is deliberate for day one: no Redis to run,
 * no extra service to deploy. It loses queued jobs on restart, which is
 * survivable only because ingest is idempotent on waMessageId and Meta retries.
 * Swap the body for BullMQ before you onboard shop #2 — the interface does
 * not change.
 */
@Injectable()
export class IngestQueue<T = unknown> {
  private readonly log = new Logger('IngestQueue');
  private queue: Job<T>[] = [];
  private running = false;
  private handler?: (payload: T) => Promise<void>;

  register(handler: (payload: T) => Promise<void>) {
    this.handler = handler;
  }

  add(payload: T) {
    this.queue.push({ payload, attempts: 0 });
    void this.drain();
  }

  get depth() { return this.queue.length; }

  private async drain() {
    if (this.running || !this.handler) return;
    this.running = true;
    while (this.queue.length) {
      const job = this.queue.shift()!;
      try {
        await this.handler(job.payload);
      } catch (err) {
        job.attempts += 1;
        if (job.attempts < 3) {
          setTimeout(() => { this.queue.push(job); void this.drain(); }, 2 ** job.attempts * 1000);
        } else {
          this.log.error(`Dropped a job after 3 attempts: ${(err as Error).message}`);
        }
      }
    }
    this.running = false;
  }
}
