import { timingSafeEqual } from "node:crypto";
import { scheduleCompetitiveScan } from "../server/competitive-queue.mjs";

export default async function handler(req,res) {
  res.setHeader("Cache-Control","no-store");
  if (req.method!=="GET") {
    res.setHeader("Allow","GET");
    return res.status(405).end();
  }
  const secret=process.env.CRON_SECRET;
  const supplied=Buffer.from(req.headers.authorization||"");
  const expected=Buffer.from(`Bearer ${secret}`);
  if (!secret || supplied.length!==expected.length || !timingSafeEqual(supplied,expected)) return res.status(401).end();
  if (req.url?.endsWith("?deployment=1")) return res.status(200).json({id:process.env.VERCEL_DEPLOYMENT_ID});
  try {
    await scheduleCompetitiveScan();
    return res.status(202).json({state:"queued"});
  } catch(error) {
    console.error("Competitive scan scheduling failed",error?.code||error?.name);
    return res.status(503).json({error:"Competitive scan is unavailable."});
  }
}
