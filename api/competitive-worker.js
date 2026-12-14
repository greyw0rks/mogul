import { competitiveQueue, scheduleCompetitiveScan, scheduleCompetitiveTurn } from "../server/competitive-queue.mjs";
import { competitiveGames } from "../server/quick-play.mjs";

const roomNumber=/^[1-9]\d{0,18}$/;
class AwaitingSepolia extends Error {}

export default competitiveQueue.handleNodeCallback(async job=>{
  if (!job || typeof job!=="object") return;
  if (job.kind==="scan") {
    let checkedAt=job.checkedAt||0;
    const now=Date.now();
    if (process.env.VERCEL_ENV==="production" && now-checkedAt>300000) {
      const host=process.env.MOGUL_COMPETITIVE_HOST||process.env.VERCEL_PROJECT_PRODUCTION_URL;
      const response=await fetch(`https://${host}/api/competitive-sweep?deployment=1`,{
        headers:{Authorization:`Bearer ${process.env.CRON_SECRET}`},signal:AbortSignal.timeout(10000)
      });
      if (response.status===404) return;
      if (!response.ok) throw new Error("Production deployment check unavailable.");
      if ((await response.json()).id!==process.env.VERCEL_DEPLOYMENT_ID) return;
      checkedAt=now;
    }
    const cursors={};
    await Promise.all(Object.entries(competitiveGames).map(async ([mode,entry])=>{
      const previous=job.cursors?.[mode];
      const cursor=previous?.contract===entry.address && roomNumber.test(previous.next) ? BigInt(previous.next) : 1n;
      cursors[mode]={contract:entry.address,next:String(cursor)};
      try {
        const next=await entry.game.scanCompetitiveRooms(cursor,(room,view)=>scheduleCompetitiveTurn(mode,entry.address,room,view));
        cursors[mode].next=String(next);
      } catch(error) {
        console.error("Competitive room scan will retry",mode,error?.code||error?.name);
      }
    }));
    await scheduleCompetitiveScan(cursors,checkedAt);
    return;
  }
  if (job.kind!=="turn" || !["ranked","tournament","standingRanked","standingTournament"].includes(job.mode)
    || !roomNumber.test(job.room) || !Number.isInteger(job.turn) || job.turn<0 || job.turn>0xffffffff) return;
  const entry=competitiveGames[job.mode];
  if (!entry || job.contract!==entry.address) return;
  if (await entry.game.runCompetitiveTurn(job)==="wait") throw new AwaitingSepolia();
},{
  visibilityTimeoutSeconds:180,
  retry(error,metadata) {
    if (!(error instanceof AwaitingSepolia)) console.error("Competitive worker will retry",error?.code||error?.name);
    if (error instanceof AwaitingSepolia && metadata.deliveryCount>20) return {acknowledge:true};
    return {afterSeconds:6};
  }
});
