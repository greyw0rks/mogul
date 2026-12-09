import strategies from "./bot-strategies.json" with { type: "json" };

export const BOTS = [
  { id: "victor", name: "Victor Sterling", style: "Aggressive investor" },
  { id: "victoria", name: "Victoria Chase", style: "Conservative banker" },
  { id: "adrian", name: "Adrian Blackwood", style: "Auction specialist" },
  { id: "isabella", name: "Isabella Monroe", style: "District builder" },
  { id: "marcus", name: "Marcus Cole", style: "Negotiator" },
  { id: "scarlett", name: "Scarlett Voss", style: "Opportunistic buyer" }
] as const;

export type BotId = typeof BOTS[number]["id"];

export function botProfile(id: BotId | undefined, seat: number) {
  const profile = BOTS.find(bot => bot.id === id) ?? BOTS[(seat - 1 + BOTS.length) % BOTS.length];
  return { ...profile, ...strategies[profile.id] };
}

export function pickPracticeBots() {
  const available = [...BOTS];
  return Array.from({ length: 3 }, () => available.splice(
    Math.floor(Math.random() * available.length), 1
  )[0]);
}
