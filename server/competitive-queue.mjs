import { QueueClient } from "@vercel/queue";

export const competitiveTopic="mogul-competitive-turns-v1";
export const competitiveQueue=new QueueClient({region:"iad1"});

const scanInterval=30;
const epoch=()=>Math.floor(Date.now()/1000);

export function scheduleCompetitiveScan(cursors, checkedAt) {
  const now=epoch();
  const next=(Math.floor(now/scanInterval)+1)*scanInterval;
  return competitiveQueue.send(competitiveTopic,{kind:"scan",cursors,checkedAt},{
    delaySeconds:next-now,idempotencyKey:`competitive-scan:${next}`,retentionSeconds:3600
  });
}

export function scheduleCompetitiveTurn(mode, contract, room, {view,proofPending}) {
  const now=epoch();
  const due=Number(view.deadline)+1;
  const immediate=proofPending||view.phase>=4n||due<=now;
  const job={kind:"turn",mode,contract,room:String(room),turn:Number(view.turns)};
  const key=`competitive-turn:${contract}:${room}:${job.turn}`;
  if (immediate) {
    return competitiveQueue.send(competitiveTopic,job,{
      idempotencyKey:`${key}:recheck:${Math.floor(now/scanInterval)}`,retentionSeconds:180
    });
  }
  return competitiveQueue.send(competitiveTopic,{...job,deadline:String(view.deadline)},{
    delaySeconds:due-now,idempotencyKey:`${key}:deadline:${view.deadline}`,retentionSeconds:600
  });
}
