import assert from "node:assert/strict";
import {test} from "node:test";
import {progression,type VerifiedResult} from "../lib/progression.ts";

const finish = (contract:string,room:bigint,winner:number,block:number,index=0): VerifiedResult => ({
  contract,room,winner,block,index,transaction:`${contract}/${room}`,
});

test("matches verified results to the wallet seat and counts each deployment and room once",()=>{
  const seats = [
    {contract:"0xA",room:1n,seat:4,block:6},
    {contract:"0xb",room:1n,seat:1,block:5},
    {contract:"0xb",room:2n,seat:2,block:9},
    {contract:"0xb",room:3n,seat:1,block:8},
    {contract:"0xb",room:4n,seat:1,block:3},
  ];
  const a = finish("0xa",1n,4,12,2);
  const b = finish("0xB",1n,2,12,1);
  const draw = finish("0xb",4n,0,10);
  const result = progression(seats,[b,draw,a,a,finish("0xb",2n,2,7),finish("0xC",1n,4,14)]);
  assert.deepEqual(result.history.map(row=>[row.room,row.outcome,row.earned]),[
    [1n,"Win",250],[1n,"Loss",100],[4n,"Draw",100]
  ]);
  assert.deepEqual({xp:result.xp,level:result.level,step:result.levelXp}, {xp:450,level:2,step:200});
  assert.deepEqual([result.wins,result.losses,result.draws],[1,1,1]);
});

test("starts at level one and advances exactly at each 250 XP threshold",()=>{
  const seat = {contract:"0xa",room:1n,seat:4,block:2};
  const empty = progression([seat],[]);
  assert.deepEqual([empty.level,empty.xp,empty.levelXp],[1,0,0]);
  const winner = progression([seat],[finish("0xA",1n,4,3)]);
  assert.deepEqual([winner.level,winner.xp,winner.levelXp],[2,250,0]);
});
