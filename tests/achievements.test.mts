import assert from "node:assert/strict";
import {test} from "node:test";
import {verifiedAchievements,type PropertyEvent} from "../lib/achievements.ts";
import type {MatchEvent,VerifiedResult} from "../lib/progression.ts";

const tx = (transaction:string,index=0,block=10,room=1n,contract="0xA"):MatchEvent =>
  ({transaction,index,block,room,contract});
const approve = (...args:Parameters<typeof tx>):PropertyEvent =>
  ({...tx(...args),kind:"purchase-approved"});
const awarded = (seat:number,...args:Parameters<typeof tx>):PropertyEvent =>
  ({...tx(...args),kind:"acquired",seat});
const auction = (seat:number,...args:Parameters<typeof tx>):PropertyEvent =>
  ({...tx(...args),kind:"auction",seat});
const finish = (winner:number,...args:Parameters<typeof tx>):VerifiedResult => ({...tx(...args),winner});
const seats = [{contract:"0xa",room:1n,seat:2,block:9},{contract:"0xb",room:1n,seat:1,block:9}];

test("requires a successful direct purchase for the wallet’s seat in the same room and receipt",()=>{
  const unearned = [
    awarded(2,"auction",1),auction(2,"auction",2),
    awarded(2,"trade"),awarded(2,"unapproved"),
    approve("wrong-order",2),awarded(2,"wrong-order",1),
    approve("wrong-seat",0),awarded(3,"wrong-seat",1),awarded(2,"wrong-seat",2),
    approve("other-contract",0,10,1n,"0xB"),awarded(2,"other-contract",1),
    approve("different-transaction"),awarded(2,"no-proof",2),
    approve("before-joining",0,8),awarded(2,"before-joining",1,8),
  ];
  const wonAuction = verifiedAchievements(seats,unearned,[]);
  assert.equal(wonAuction.auction?.transaction,"auction");
  assert.equal(wonAuction.purchase,undefined);
  const purchase = [awarded(2,"direct",3,15),approve("direct",1,15)];
  assert.equal(verifiedAchievements(seats,[...purchase,...unearned],[]).purchase?.transaction,"direct");
});

test("retains the earliest confirmed badge across deployments and awards wins only to the winner",()=>{
  const earned = verifiedAchievements(seats,[
    auction(1,"first-auction",4,11,1n,"0xb"),auction(2,"later-auction",0,12),
    auction(0,"no-sale",0,10),auction(1,"another-seat",0,10),
    approve("later-purchase",0,14),awarded(2,"later-purchase",1,14),
    approve("first-purchase",2,12,1n,"0xb"),awarded(1,"first-purchase",3,12,1n,"0xb"),
  ],[
    finish(2,"later-match",0,14),finish(0,"draw"),finish(1,"loss",2,10),
    finish(1,"foreign",0,9,1n,"0xC"),finish(1,"first-match",1,12,1n,"0xB"),
  ]);
  assert.deepEqual(Object.fromEntries(Object.entries(earned).map(([key,value])=>[key,value.transaction])),{
    auction:"first-auction",match:"first-match",purchase:"first-purchase"
  });
});
