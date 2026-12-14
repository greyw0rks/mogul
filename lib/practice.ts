import { COLORS, ROUNDS, START_CASH, TILES, propertyValue, tileRent, upgradeCost } from "./board.ts";

import { botProfile, pickPracticeBots, type BotId } from "./bots.ts";

export const PRACTICE_KEY = "mogul-practice-v1";
export type Player = { name: string; color: string; cash: number; position: number; out: boolean; botId?: BotId };
export type Auction = { tile: number; bids: (number | null)[] };
export type Match = {
  id: string;
  players: Player[]; owners: number[]; levels: number[]; turn: number; turns: number;
  phase: "roll" | "buy" | "manage" | "auction" | "complete"; dice: [number, number] | null;
  botUpgraded?: boolean; turnDeadline?: number; auction: Auction | null; winner: number | null; log: string[];
  stats: { acquired: number; rent: number; auctions: number };
};
export type Action =
  | { type: "startTurn" | "timeout"; now: number }
  | { type: "roll"; dice: [number, number] }
  | { type: "buy" | "auction" | "end" }
  | { type: "upgrade"; tile: number }
  | { type: "bid"; amount: number }
  | { type: "trade"; tile: number; buyer: number; amount: number };

const practiceId = () => Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join("-");

export function newMatch(name = "You"): Match {
  return {
    id: practiceId(),
    players: [{ name, id: undefined }, ...pickPracticeBots()].map((player, i) => ({
      name: player.name, botId: player.id, color: COLORS[i], cash: START_CASH, position: 0, out: false
    })),
    owners: TILES.map(() => -1), levels: TILES.map(() => 0), turn: 0, turns: 0, phase: "roll", dice: null,
    auction: null, winner: null, log: ["Welcome to Emerald City. Your move."], stats: { acquired: 0, rent: 0, auctions: 0 }
  };
}

export function readPractice(): Match | null {
  try {
    const saved = localStorage.getItem(PRACTICE_KEY);
    if (!saved) return null;
    const match = JSON.parse(saved) as Match;
    if (!Array.isArray(match.players) || match.players.length!==4 || match.owners.length!==24) return null;
    match.id ||= practiceId();
    return match;
  } catch {
    return null;
  }
}

export function dice(): [number, number] {
  const die = () => {
    let value: number;
    do { value = crypto.getRandomValues(new Uint8Array(1))[0]; } while (value >= 252);
    return value % 6 + 1;
  };
  return [die(), die()];
}

const note = (game: Match, text: string) => { game.log = [text, ...game.log].slice(0, 40); };
export const worth = (game: Match, player: number) => game.players[player].cash + game.owners.reduce(
  (sum, owner, id) => owner === player ? sum + propertyValue(id, game.levels[id]) : sum, 0
);

function award(game: Match, tile: number, buyer: number, amount: number, auction = false) {
  game.players[buyer].cash -= amount;
  game.owners[tile] = buyer;
  if (buyer === 0) {
    game.stats.acquired++;
    if (auction) game.stats.auctions++;
  }
  note(game, `${game.players[buyer].name} acquired ${TILES[tile].name}${auction ? " at auction" : ""}.`);
}

function obligation(game: Match, amount: number, owner = -1) {
  const player = game.players[game.turn];
  const paid = Math.min(player.cash, amount);
  player.cash -= paid;
  if (owner >= 0) {
    game.players[owner].cash += paid;
    if (owner === 0) game.stats.rent += paid;
  }
  if (paid < amount) {
    player.out = true;
    game.owners.forEach((o, id) => {
      if (o !== game.turn) return;
      game.owners[id] = -1;
      game.levels[id] = 0;
    });
    note(game, `${player.name} went bankrupt.`);
  } else {
    note(game, `${player.name} paid ${owner >= 0 ? "rent" : "city dues"}.`);
  }
}

function botReserve(game: Match, seat: number, tileId: number) {
  const profile = botProfile(game.players[seat].botId, seat);
  const district = TILES[tileId].district;
  const neighboring = game.owners.filter((owner, id) => id !== tileId && owner === seat && TILES[id].district === district).length;
  return Math.max(200, profile.reserve - neighboring * profile.district);
}

export const PRACTICE_TURN_SECONDS = 120;

export function act(previous: Match, action: Action): Match {
  if (previous.phase === "complete") return previous;
  if (action.type==="startTurn") {
    if (previous.turn!==0 || previous.turnDeadline) return previous;
    return {...previous,turnDeadline:action.now+PRACTICE_TURN_SECONDS*1000};
  }
  if (action.type==="timeout") {
    if (previous.turn!==0 || !previous.turnDeadline || action.now<previous.turnDeadline) return previous;
    const settled=previous.phase==="auction"?act(previous,{type:"bid",amount:0}):previous;
    const next=act({...settled,phase:settled.phase==="roll"?"manage":settled.phase},{type:"end"});
    note(next,"Time expired. Your turn passed.");
    return next;
  }
  const game: Match = structuredClone(previous);
  const player = game.players[game.turn];
  const tile = TILES[player.position];
  switch (action.type) {
    case "roll": {
      if (game.phase !== "roll" || !action.dice.every(n => Number.isInteger(n) && n >= 1 && n <= 6)) return previous;
      game.dice = action.dice;
      const next = player.position + action.dice[0] + action.dice[1];
      if (next >= 24) player.cash += 350;
      player.position = next % 24;
      const landed = TILES[player.position];
      const owner = game.owners[landed.id];
      note(game, `${player.name} landed on ${landed.name}.`);
      game.phase = "manage";
      if (landed.property && owner < 0) game.phase = "buy";
      if (owner >= 0 && owner !== game.turn) obligation(game, tileRent(landed.id, game.levels[landed.id]), owner);
      if (landed.bonus > 0) player.cash += landed.bonus;
      if (landed.bonus < 0) obligation(game, -landed.bonus);
      break;
    }
    case "buy":
      if (game.phase !== "buy" || player.cash < tile.price) return previous;
      award(game, tile.id, game.turn, tile.price);
      game.phase = "manage";
      break;
    case "auction":
      if (game.phase !== "buy") return previous;
      game.phase = "auction";
      game.auction = { tile: tile.id, bids: game.players.map(p => p.out ? 0 : null) };
      note(game, `Sealed bidding opened for ${tile.name}.`);
      break;
    case "bid": {
      const auction = game.auction;
      if (game.phase !== "auction" || !auction || auction.bids[0] !== null) return previous;
      if (!Number.isSafeInteger(action.amount) || action.amount < 0 || action.amount > game.players[0].cash) return previous;
      const reserve = Math.floor(TILES[auction.tile].price / 2);
      if (action.amount !== 0 && action.amount < reserve) return previous;
      auction.bids[0] = action.amount;
      game.players.forEach((bidder, index) => {
        if (index === 0 || bidder.out) return;
        const profile = botProfile(bidder.botId, index);
        const budget = bidder.cash - botReserve(game, index, auction.tile);
        const valuation = Math.floor(TILES[auction.tile].price * profile.auctionRatio);
        const bid = Math.min(budget, valuation);
        auction.bids[index] = bid >= reserve ? bid : 0;
      });
      let best = -1;
      auction.bids.forEach((bid, i) => {
        if (bid !== null && bid >= reserve && (best < 0 || bid > auction.bids[best]!)) best = i;
      });
      if (best >= 0) award(game, auction.tile, best, auction.bids[best]!, true);
      else note(game, "The auction closed without a sale.");
      game.auction = null;
      game.phase = "manage";
      break;
    }
    case "upgrade": {
      const level = game.levels[action.tile];
      if (game.phase !== "manage" || player.out || game.owners[action.tile] !== game.turn || level >= 4) return previous;
      const cost = upgradeCost(action.tile, level);
      if (player.cash < cost) return previous;
      player.cash -= cost;
      game.levels[action.tile]++;
      if (game.turn !== 0) game.botUpgraded = true;
      note(game, `${player.name} developed ${TILES[action.tile].name}.`);
      break;
    }
    case "trade": {
      const buyer = game.players[action.buyer];
      if (game.turn !== 0 || game.phase !== "manage" || game.owners[action.tile] !== 0 || !buyer || buyer.out || action.buyer === 0) return previous;
      const profile = botProfile(buyer.botId, action.buyer);
      const budget = buyer.cash - botReserve(game, action.buyer, action.tile);
      const valuation = propertyValue(action.tile, game.levels[action.tile]) * profile.tradeRatio;
      if (!Number.isSafeInteger(action.amount) || action.amount < 1 || action.amount > Math.min(budget, valuation)) return previous;
      buyer.cash -= action.amount;
      player.cash += action.amount;
      game.owners[action.tile] = action.buyer;
      note(game, `A private deal transferred ${TILES[action.tile].name} to ${buyer.name}.`);
      break;
    }
    case "end": {
      if (game.phase !== "manage" && game.phase !== "buy") return previous;
      game.turns++;
      delete game.turnDeadline;
      game.botUpgraded = false;
      const remaining = game.players.map((p, i) => p.out ? -1 : i).filter(i => i >= 0);
      do {
        game.turn = (game.turn + 1) % 4;
        if (game.players[game.turn].out) game.turns++;
      } while (game.players[game.turn].out && remaining.length);
      if (game.turns >= 4 * ROUNDS || remaining.length <= 1) {
        game.winner = remaining.sort((a, b) => worth(game, b) - worth(game, a) || a - b)[0] ?? null;
        game.phase = "complete";
      } else {
        game.phase = "roll";
      }
      break;
    }
  }
  return game;
}

export function botAction(game: Match): Action {
  if (game.phase === "roll") return { type: "roll", dice: dice() };
  const seat = game.turn;
  const player = game.players[seat];
  const tile = TILES[player.position];
  if (game.phase === "buy" && player.cash - tile.price >= botReserve(game, seat, tile.id)) {
    return { type: "buy" };
  }
  if (game.phase === "manage" && !player.out && !game.botUpgraded) {
    const profile = botProfile(player.botId, seat);
    const roundsLeft = Math.max(0, ROUNDS - Math.floor(game.turns / 4) - 1);
    const options = TILES.flatMap(property => {
      const level = game.levels[property.id];
      if (game.owners[property.id] !== seat || level >= 4) return [];
      const cost = upgradeCost(property.id, level);
      if (player.cash - cost < botReserve(game, seat, property.id)) return [];
      const expectedRent = property.rent * roundsLeft * profile.development;
      return expectedRent >= cost ? [{ tile: property.id, score: expectedRent / cost }] : [];
    });
    const best = options.sort((a,b) => b.score-a.score || a.tile-b.tile)[0];
    if (best) return { type: "upgrade", tile: best.tile };
  }
  return { type: "end" };
}

export type Progress = { acquired: number; rent: number; auctions: number; districts: number; last: string };
const PROGRESS_KEY = "mogul-practice-progress-v1";
export const emptyProgress: Progress = { acquired: 0, rent: 0, auctions: 0, districts: 0, last: "" };
export function readProgress(): Progress {
  try {
    const stored = localStorage.getItem(PROGRESS_KEY);
    return stored ? { ...emptyProgress, ...JSON.parse(stored) } : emptyProgress;
  } catch {
    return emptyProgress;
  }
}
export function storePractice(game: Match) {
  try {
    localStorage.setItem(PRACTICE_KEY,JSON.stringify(game));
    if (game.phase!=="complete") return;
    const progress = readProgress();
    if (game.id===progress.last) return;
    const districts = [0,1,2,3].filter(district => TILES.every(tile =>
      !tile.property || tile.district!==district || game.owners[tile.id]===0)).length;
    const total = {
      acquired: progress.acquired+game.stats.acquired, rent: progress.rent+game.stats.rent,
      auctions: progress.auctions+game.stats.auctions, districts: progress.districts+districts, last: game.id
    };
    localStorage.setItem(PROGRESS_KEY,JSON.stringify(total));
  } catch {
    // A storage-restricted browser can still run a practice session in memory.
  }
}
