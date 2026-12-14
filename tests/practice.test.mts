import test from "node:test";
import assert from "node:assert/strict";
import { act, botAction, newMatch, type Match } from "../lib/practice.ts";
import { START_CASH, TILES, tileRent, upgradeCost } from "../lib/board.ts";
import { botProfile } from "../lib/bots.ts";

test("the original board has 24 unique tiles and buys, upgrades, and charges upgraded rent", () => {
  assert.equal(TILES.length,24);
  assert.equal(new Set(TILES.map(t=>t.name)).size,24);
  let game = act(newMatch(),{type:"roll",dice:[1,2]});
  assert.equal(game.players[0].position,3);
  assert.equal(game.phase,"buy");
  game = act(game,{type:"buy"});
  assert.equal(game.players[0].cash,START_CASH-TILES[3].price);
  assert.equal(game.owners[3],0);
  game = act(game,{type:"upgrade",tile:3});
  assert.equal(game.levels[3],1);
  assert.equal(game.players[0].cash,START_CASH-TILES[3].price-upgradeCost(3,0));
  game = act(act(game,{type:"end"}),{type:"roll",dice:[1,2]});
  assert.equal(game.players[1].cash,START_CASH-tileRent(3,1));
  assert.equal(game.stats.rent,tileRent(3,1));
});

test("practice auctions enforce reserve and spend only the winner's bid", () => {
  let game = act(act(newMatch(),{type:"roll",dice:[1,2]}),{type:"auction"});
  assert.equal(game.phase,"auction");
  assert.equal(act(game,{type:"bid",amount:1}),game);
  assert.equal(act(game,{type:"bid",amount:START_CASH+1}),game);
  game = act(game,{type:"bid",amount:900});
  assert.equal(game.owners[3],0);
  assert.equal(game.players[0].cash,START_CASH-900);
  assert.deepEqual(game.players.slice(1).map(p=>p.cash),[START_CASH,START_CASH,START_CASH]);
  assert.equal(game.auction,null);
});

test("trade preserves property level and transfers the payment exactly once", () => {
  let game = act(act(newMatch(),{type:"roll",dice:[1,2]}),{type:"buy"});
  game = act(game,{type:"upgrade",tile:3});
  const price = 500;
  const sellerBefore = game.players[0].cash;
  game = act(game,{type:"trade",tile:3,buyer:1,amount:price});
  assert.equal(game.owners[3],1);
  assert.equal(game.levels[3],1);
  assert.equal(game.players[0].cash,sellerBefore+price);
  assert.equal(game.players[1].cash,START_CASH-price);
  assert.equal(act(game,{type:"trade",tile:3,buyer:1,amount:price}),game);
});

test("mandatory dues consume remaining cash and release the bankrupt player's property", () => {
  const game = newMatch();
  game.players[0].position=6;
  game.players[0].cash=100;
  game.owners[6]=0;
  game.levels[6]=3;
  const after=act(game,{type:"roll",dice:[1,2]});
  assert.equal(after.players[0].cash,0);
  assert.equal(after.players[0].out,true);
  assert.equal(after.owners[6],-1);
  assert.equal(after.levels[6],0);
});

test("practice continues past round eight until the last opponent goes bankrupt", () => {
  let game: Match = newMatch();
  for (let i=0;i<40;i++) game=act(act(game,{type:"roll",dice:[1,1]}),{type:"end"});
  assert.equal(game.phase,"roll");
  assert.equal(game.winner,null);
  game.players[2].out=game.players[3].out=true;
  game.players[0].cash=1;
  game.players[0].position=6;
  game=act(game,{type:"roll",dice:[1,2]});
  assert.equal(game.phase,"complete");
  assert.equal(game.winner,1);
  assert.equal(act(game,{type:"roll",dice:[1,1]}),game);
});

test("practice opponents make different decisions with the same legal board position", () => {
  const game = newMatch();
  game.turn=1;
  game.phase="buy";
  game.players[1].position=3;
  const spendingBuffer = Math.floor((botProfile("victor",1).reserve + botProfile("victoria",1).reserve) / 2);
  game.players[1].cash=TILES[3].price+spendingBuffer;
  game.players[1].botId="victor";
  assert.deepEqual(botAction(game),{type:"buy"});
  game.players[1].botId="victoria";
  assert.deepEqual(botAction(game),{type:"end"});

  game.players[1].botId="isabella";
  game.players[1].cash=START_CASH;
  game.owners[3]=1;
  game.phase="manage";
  assert.deepEqual(botAction(game),{type:"upgrade",tile:3});
  assert.deepEqual(botAction(act(game,{type:"upgrade",tile:3})),{type:"end"});
});

test("practice holds the turn and auto-passes once its two-minute deadline expires", () => {
  const held = newMatch();
  assert.equal(act(held,{type:"timeout",now:60_000}),held);
  const started = act(held,{type:"startTurn",now:1_000});
  assert.equal(started.turnDeadline,121_000);
  assert.equal(act(started,{type:"startTurn",now:5_000}),started);
  assert.equal(act(started,{type:"timeout",now:120_999}),started);
  let next = act(started,{type:"timeout",now:121_000});
  assert.equal(next.turn,1);
  assert.equal(next.turnDeadline,undefined);
  assert.equal(next.players[0].position,0);
  for (let seat=1; seat<4; seat++) {
    next=act(next,{type:"roll",dice:[1,1]});
    next=act(next,{type:"end"});
  }
  assert.equal(next.turn,0);
  assert.equal(next.turnDeadline,undefined);
  assert.equal(next.turns,4);
});
