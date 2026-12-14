import { queue, topic } from "../server/quick-queue.mjs";
import { runJob, QuickError } from "../server/quick-play.mjs";

class WaitingForChain extends Error {}

export default queue.handleNodeCallback(async (job,metadata)=>{
  if (!job || !/^[1-9]\d{0,18}$/.test(job.room) || typeof job.host!=="string" || !["start","end","proof","auction","bid","timeout","public-proof"].includes(job.trigger)) return;
  if((job.trigger==="public-proof"||job.transaction!==undefined)&&!/^0x[0-9a-f]{64}$/i.test(job.transaction??"")) return;
  const state=await runJob(job);
  if (state==="wait") throw new WaitingForChain();
  if (state==="continue") {
    await queue.send(topic,{...job,observed:true},{
      delaySeconds:6,retentionSeconds:3600,idempotencyKey:`follow:${metadata.messageId}`
    });
  }
},{
  visibilityTimeoutSeconds:300,
  retry(error,metadata) {
    if (error instanceof QuickError&&error.status<500) return {acknowledge:true};
    if (metadata.deliveryCount>65) return {acknowledge:true};
    if (!(error instanceof WaitingForChain)) console.error("Quick Play queue retry",String(error?.code||error?.name||"Error").slice(0,45));
    return {afterSeconds:6};
  }
});
