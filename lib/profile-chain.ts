import { getAddress, Interface, ZeroAddress, toBeHex, zeroPadValue, type Filter, type Log } from "ethers";
import { chainContract, roomContract, roomQuery, readLogs, sepoliaReader, type RoomMode } from "./chain";
import abi from "./mogul.abi.json";
import { verifiedAchievements, type PropertyEvent } from "./achievements";
import { progression, type SeatRecord, type VerifiedResult } from "./progression";

const events = new Interface(abi);
const joined = events.getEvent("PlayerJoined")!;
const playerActivity = ["MatchCompleted","AuctionClosed","AffordabilityResolved","Acquired"]
  .map(name => events.getEvent(name)!.topicHash);
const purchaseJob = 2n; // Mogul.Job.Purchase
const configuredStart = Number(process.env.NEXT_PUBLIC_MOGUL_PROFILE_START_BLOCK);
const historyStart = Number.isSafeInteger(configuredStart) && configuredStart>0 ? configuredStart : 12303670;
const blockRange = 5000;
const sources: {mode:RoomMode;label:string}[] = [
  {mode:"",label:"Classic"}, {mode:"1",label:"Quick Play"}, {mode:"2",label:"Quick Play"},
  {mode:"survival",label:"Living World Match"}, {mode:"ranked-standing",label:"Ranked"}, {mode:"tournament-standing",label:"Tournament"}, {mode:"ranked",label:"Ranked"}, {mode:"ranked-entry",label:"Ranked"}, {mode:"tournament",label:"Tournament"}, {mode:"tournament-entry",label:"Tournament"},
  {mode:"lending",label:"Lending Match"}, {mode:"market",label:"Market Match"}, {mode:"cities",label:"City Match"}, {mode:"world",label:"Living World Match"}, {mode:"protected",label:"Living World Match"}, {mode:"infrastructure",label:"Living World Match"}, {mode:"bundles",label:"Living World Match"}, {mode:"districts",label:"Living World Match"}, {mode:"classes",label:"Living World Match"}, {mode:"development",label:"Living World Match"}, {mode:"session",label:"Living World Match"}, {mode:"private-session",label:"Living World Match"}, {mode:"lifetime-session",label:"Living World Match"}, {mode:"entry-session",label:"Living World Match"}
];
const deployments = new Map(sources.flatMap(source => {
  const address = roomContract(source.mode);
  return address ? [[address.toLowerCase(),source] as const] : [];
}));

async function historyLogs(filter:Filter, fromBlock:number, toBlock:number) {
  const logs:Log[] = [];
  for (let start=fromBlock; start<=toBlock; start+=blockRange) {
    const end = Math.min(start+blockRange-1,toBlock);
    logs.push(...await readLogs({...filter,fromBlock:start,toBlock:end}));
  }
  return logs;
}

export function profileAddress(value:string) {
  try { return getAddress(value.trim()); }
  catch { return ""; }
}

export const profileUrl = (address:string) => `/app/profile?wallet=${address}`;
export const profilesAvailable = deployments.size>0;

export async function readProfile(wallet:string) {
  const block = await sepoliaReader.getBlockNumber()-1;
  const joinLogs = await historyLogs({
    address:[...deployments.keys()],
    topics:[joined.topicHash,null,zeroPadValue(wallet,32)]
  },historyStart,block);
  const byContract = new Map<string,SeatRecord[]>();
  for (const log of joinLogs) {
    const contract = log.address.toLowerCase();
    const seats = byContract.get(contract) ?? [];
    seats.push({contract,room:BigInt(log.topics[1]),
      seat:Number(events.decodeEventLog(joined,log.data,log.topics).seat),block:log.blockNumber});
    byContract.set(contract,seats);
  }
  const results:VerifiedResult[] = [];
  const propertyEvents:PropertyEvent[] = [];
  for (const [address,seats] of byContract) {
    // Scope activity to rooms this wallet joined. A room ID is local to its deployment.
    for (let offset=0; offset<seats.length; offset+=50) {
      const group = seats.slice(offset,offset+50);
      const activity = await historyLogs({
        address,topics:[playerActivity,group.map(record => toBeHex(record.room,32))]
      },Math.min(...group.map(record => record.block)),block);
      for (const log of activity) {
        const event = events.parseLog(log)!;
        const stamp = {contract:address,room:BigInt(log.topics[1]),block:log.blockNumber,
          index:log.index,transaction:log.transactionHash};
        if (event.name==="MatchCompleted") results.push({...stamp,winner:Number(event.args.winner)});
        if (event.name==="AuctionClosed") propertyEvents.push({...stamp,kind:"auction",seat:Number(event.args.winner)});
        if (event.name==="Acquired") propertyEvents.push({...stamp,kind:"acquired",seat:Number(event.args.seat)});
        if (event.name==="AffordabilityResolved"&&event.args.kind===purchaseJob&&event.args.approved) {
          propertyEvents.push({...stamp,kind:"purchase-approved"});
        }
      }
    }
  }
  const seats = [...byContract.values()].flat();
  const snapshot = progression(seats,results);
  return {
    ...snapshot,
    achievements:verifiedAchievements(seats,propertyEvents,results),
    history:await Promise.all(snapshot.history.map(async result => {
      const source = deployments.get(result.contract)!;
      const bots=(source.mode==="survival"||source.mode==="world"||source.mode==="protected"||source.mode==="infrastructure"||source.mode==="bundles"||source.mode==="districts"||source.mode==="classes"||source.mode==="development"||source.mode==="session"||source.mode==="private-session"||source.mode==="lifetime-session"||source.mode==="entry-session")?await chainContract(result.contract).quickMatchBots(result.room,{blockTag:block}):null;
      const mode=bots&&bots[0]!==ZeroAddress?(source.mode==="survival"?"17":source.mode==="entry-session"?"16":source.mode==="lifetime-session"?"15":source.mode==="private-session"?"14":source.mode==="session"?"13":source.mode==="development"?"12":source.mode==="classes"?"11":source.mode==="districts"?"10":source.mode==="bundles"?"9":source.mode==="infrastructure"?"8":source.mode==="protected"?"7":"6"):source.mode;
      return {...result,label:source.label,href:`/app/match?${roomQuery(result.room,mode)}`};
    }))
  };
}
