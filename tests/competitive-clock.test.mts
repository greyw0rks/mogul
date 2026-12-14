import assert from "node:assert/strict";
import { test } from "node:test";
import { competitiveTurnAction, scanRoomPage } from "../server/competitive-clock.mjs";

const turn = {phase:1n,deadline:120n,bankrupt:[false,false,false,false]};
const noProof = {kind:0n};

test("a competitive turn passes only after the confirmed Sepolia deadline", () => {
  assert.equal(competitiveTurnAction(turn,noProof,null,119),null);
  assert.equal(competitiveTurnAction(turn,noProof,null,120),null);
  assert.equal(competitiveTurnAction(turn,noProof,null,121),"endTurn");
  assert.equal(competitiveTurnAction({...turn,phase:6n},noProof,null,121),null);
});

test("proofs, auction refunds and scoring take precedence over an expired turn", () => {
  const auctionTurn = {...turn,phase:4n};
  const auction = {resolved:false,submittedMask:3n};
  assert.equal(competitiveTurnAction(turn,{kind:1n},null,121),"resolve");
  assert.equal(competitiveTurnAction(auctionTurn,noProof,auction,110),null);
  assert.equal(competitiveTurnAction(auctionTurn,noProof,auction,121),"requestAuction");
  assert.equal(competitiveTurnAction({...auctionTurn,bankrupt:[false,false,true,true]},noProof,auction,110),"requestAuction");
  assert.equal(competitiveTurnAction(auctionTurn,{kind:4n},auction,121),"resolve");
  assert.equal(competitiveTurnAction(auctionTurn,noProof,{...auction,resolved:true},121),"releaseBid");
  assert.equal(competitiveTurnAction({...turn,phase:5n},noProof,null,121),"scoreNext");
});

test("discovery schedules each known active room and keeps the oldest open room in its checkpoint", async () => {
  const active=new Map([[3n,turn],[10n,turn]]);
  const scheduled:bigint[]=[];
  const checkpoint=await scanRoomPage(1n,18n,async (id:bigint)=>active.get(id),
    async (id:bigint)=>{scheduled.push(id);});
  assert.deepEqual(scheduled,[3n,10n]);
  assert.equal(checkpoint,3n);
  active.clear();
  assert.equal(await scanRoomPage(checkpoint,18n,async (id:bigint)=>active.get(id),()=>assert.fail()),19n);
});
