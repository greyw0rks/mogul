import { QueueClient } from "@vercel/queue";

export const topic = "mogul-quick-play-turns-v1";
export const queue = new QueueClient({region:"iad1"});

export async function schedule(job) {
  const window = Math.floor(Date.now()/90000);
  const key = `mogul:${job.contract}:${job.host}:${job.room}:${job.turn}:${job.trigger}:${window}`;
  await queue.send(topic,job,{idempotencyKey:key,retentionSeconds:3600});
}
