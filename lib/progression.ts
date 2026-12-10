export const COMPLETION_XP = 100;
export const WIN_XP = 150;
export const XP_PER_LEVEL = 250;

export type SeatRecord = { contract:string; room:bigint; seat:number; block:number };
export type MatchEvent = { contract:string; room:bigint; block:number; index:number; transaction:string };
export type VerifiedResult = MatchEvent & { winner:number };
export const roomKey = ({contract,room}: {contract:string;room:bigint}) => `${contract.toLowerCase()}/${room}`;

export function xpForResult(won:boolean) {
  return COMPLETION_XP + (won ? WIN_XP : 0);
}

export function progression(seats:readonly SeatRecord[], results:readonly VerifiedResult[]) {
  const memberships = new Map(seats.map(seat => [roomKey(seat),seat]));
  const counted = new Set<string>();
  const history = [];
  let xp = 0, wins = 0, draws = 0;
  for (const result of results) {
    const key = roomKey(result);
    const membership = memberships.get(key);
    if (!membership || counted.has(key) || membership.block > result.block ||
      membership.seat < 1 || membership.seat > 4 || result.winner < 0 || result.winner > 4) continue;
    counted.add(key);
    const outcome = result.winner === 0 ? "Draw" : result.winner === membership.seat ? "Win" : "Loss";
    const earned = xpForResult(outcome === "Win");
    xp += earned;
    if (outcome === "Win") wins++;
    if (outcome === "Draw") draws++;
    history.push({...result,outcome,earned});
  }
  history.sort((a,b) => b.block-a.block || b.index-a.index);
  return {history,xp,wins,draws,losses:history.length-wins-draws,
    level:Math.floor(xp/XP_PER_LEVEL)+1,levelXp:xp%XP_PER_LEVEL};
}
