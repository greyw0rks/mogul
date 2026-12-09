import { existsSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const personas = {
  victor: "Aggressive investor. Spends freely and reinvests in rent upgrades.",
  victoria: "Conservative banker. Prioritizes reserves and bargains.",
  adrian: "Auction specialist. Has the highest appetite for eligible sealed bids.",
  isabella: "District builder. Rewards neighboring holdings and develops aggressively.",
  marcus: "Negotiator. Gives the strongest valuations to direct purchase offers.",
  scarlett: "Opportunistic buyer. Pursues assets selectively at prices she can justify."
};
const limits = {
  reserve: [200, 2000],
  district: [0, 500],
  auctionRatio: [0.5, 1.4],
  development: [0, 1],
  tradeRatio: [0.75, 1.35]
};
const endpoints = {
  us: "https://api.otari.ai/api/v1/chat/completions",
  eu: "https://eu.api.otari.ai/api/v1/chat/completions"
};

export function validateStrategies(raw) {
  const text = raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i, "").replace(/\s*\x60\x60\x60$/, "");
  const output = JSON.parse(text);
  if (!output || Array.isArray(output) || Object.keys(output).length !== Object.keys(personas).length) {
    throw new Error("Otari must supply exactly six bot strategies.");
  }
  const strategies = {};
  for (const id of Object.keys(personas)) {
    const profile = output[id];
    if (!profile || Array.isArray(profile) || Object.keys(profile).length !== Object.keys(limits).length) {
      throw new Error(`Invalid strategy fields for ${id}.`);
    }
    strategies[id] = {};
    for (const [field, [min, max]] of Object.entries(limits)) {
      const value = profile[field];
      if (!Number.isFinite(value) || value < min || value > max || (["reserve", "district"].includes(field) && !Number.isInteger(value))) {
        throw new Error(`Out-of-range weight for ${id}.${field}.`);
      }
      strategies[id][field] = value;
    }
  }
  if (strategies.victoria.reserve <= strategies.victor.reserve ||
      strategies.isabella.development < 0.7 ||
      Object.entries(strategies).some(([id, profile]) =>
        (id !== "adrian" && profile.auctionRatio >= strategies.adrian.auctionRatio) ||
        (id !== "marcus" && profile.tradeRatio >= strategies.marcus.tradeRatio) ||
        (id !== "isabella" && profile.district >= strategies.isabella.district))) {
    throw new Error("Otari returned weights that did not distinguish the requested bot personalities.");
  }
  return strategies;
}

async function generate() {
  const env = fileURLToPath(new URL("../.env.local", import.meta.url));
  if (existsSync(env)) process.loadEnvFile(env);
  const apiKey = process.env.OTARI_API_KEY?.trim();
  if (!apiKey) throw new Error("Set OTARI_API_KEY in the project’s gitignored .env.local file.");
  const model = process.env.OTARI_MODEL?.trim() || "deepseek/deepseek-v4-pro-0813";
  const region = process.env.OTARI_REGION?.trim().toLowerCase() || "us";
  const endpoint = Object.hasOwn(endpoints, region) ? endpoints[region] : undefined;
  if (!endpoint) throw new Error("OTARI_REGION must be us or eu.");
  const response = await fetch(endpoint, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(120_000),
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      max_tokens: 4000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Design six distinct bot strategies for a virtual property game. Return one plain JSON object only. Include all named keys and numeric fields. Never add extra keys." },
        { role: "user", content: JSON.stringify({
          game: "Four players start at M$3,500 for eight rounds. Property prices range from M$355 to M$1,565. Auction reserves start at half the price. Each bot buys, considers one development per turn, submits eligible bids and can accept player sale offers.",
          weights: {
            reserve: "Integer cash buffer to retain",
            district: "Integer reserve reduction per property already held in the same district",
            auctionRatio: "Maximum sealed bid divided by list price",
            development: "Willingness to invest in future rent, from 0 to 1",
            tradeRatio: "Maximum direct offer price divided by property valuation"
          },
          exampleProfile: { reserve: 800, district: 100, auctionRatio: 1, development: 0.5, tradeRatio: 1.05 },
          personas,
          requirements: "Victoria reserve must exceed Victor. Isabella development is at least 0.7 and she has the highest district value. Adrian has the highest auctionRatio. Marcus has the highest tradeRatio.",
          limits
        }) }
      ]
    })
  });
  if (!response.ok) throw new Error(`Otari returned HTTP ${response.status}; the saved strategies are unchanged.`);
  const result = await response.json();
  const choice = result.choices?.[0];
  if (choice?.finish_reason === "length") throw new Error("Otari reached the completion limit before finishing the strategy JSON.");
  const raw = choice?.message?.content;
  if (typeof raw !== "string") throw new Error("Otari did not return a text strategy object.");
  let strategies;
  try {
    strategies = validateStrategies(raw);
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error("Otari did not return valid strategy JSON.");
    throw error;
  }
  const output = fileURLToPath(new URL("../lib/bot-strategies.json", import.meta.url));
  const temp = `${output}.${process.pid}.tmp`;
  writeFileSync(temp, JSON.stringify(strategies, null, 2) + "\n", { flag: "wx" });
  renameSync(temp, output);
  console.log("Saved six validated Otari strategy profiles.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  generate().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
