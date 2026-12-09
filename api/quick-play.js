import { availableBots, quickStep, prepareJob, QuickError } from "../server/quick-play.mjs";

import { schedule } from "../server/quick-queue.mjs";

export default async function handler(req,res) {
  res.setHeader("Cache-Control","no-store");
  if (req.method!=="GET" && req.method!=="POST") {
    res.setHeader("Allow","GET, POST");
    return res.status(405).json({error:"Method unavailable."});
  }
  try {
    if (req.method==="GET") return res.status(200).json(await availableBots());
    const origin=req.headers.origin;
    const host=req.headers.host;
    if (typeof host!=="string" || typeof origin!=="string" || (origin!==`https://${host}` &&
        !(process.env.VERCEL_ENV!=="production" && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)))) {
      return res.status(403).json({error:"Open Quick Play from the MOGUL site."});
    }
    if (!String(req.headers["content-type"]).startsWith("application/json") ||
        Number(req.headers["content-length"])>2048) return res.status(400).json({error:"Invalid Quick Play request."});
    let input;
    try { input=typeof req.body==="string"?JSON.parse(req.body):req.body; }
    catch { return res.status(400).json({error:"Invalid Quick Play request."}); }
    if (input?.trigger) {
      await schedule(await prepareJob(input,origin));
      return res.status(202).json({state:"queued"});
    }
    return res.status(200).json(await quickStep(input,origin));
  } catch(error) {
    if (error instanceof QuickError) return res.status(error.status).json({error:error.message});
    // Keep private balance handles, wallet keys and encrypted bid payloads out of hosting logs.
    console.error("Quick Play action pending",String(error?.code||error?.name||"Error").slice(0,45));
    return res.status(503).json({error:"Sepolia or the Zama relayer is still processing. Retrying."});
  }
}
