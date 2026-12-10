import { getAddress, Interface, toBeHex, zeroPadValue, type Filter, type Log } from "ethers";
import { roomContract, roomQuery, sepoliaReader, type RoomMode } from "./chain";
import abi from "./mogul.abi.json";
import { progression, type SeatRecord } from "./progression";

const events = new Interface(abi);
const joined = events.getEvent("PlayerJoined")!;
const completed = events.getEvent("MatchCompleted")!;
const configuredStart = Number(process.env.NEXT_PUBLIC_MOGUL_PROFILE_START_BLOCK);
const historyStart = Number.isSafeInteger(configuredStart) && configuredStart>0 ? configuredStart : 12303670;
const blockRange = 5000;
const sources: {mode:RoomMode;label:string}[] = [
  {mode:"",label:"Classic"}, {mode:"1",label:"Quick Play"}, {mode:"2",label:"Quick Play"},
  {mode:"ranked",label:"Ranked"}, {mode:"tournament",label:"Tournament"},
  {mode:"lending",label:"Lending Match"}, {mode:"market",label:"Market Match"}, {mode:"cities",label:"City Match"}
];
const deployments = new Map(sources.flatMap(source => {
  const address = roomContract(source.mode);
  return address ? [[address.toLowerCase(),source] as const] : [];
}));

async function historyLogs(filter:Filter, fromBlock:number, toBlock:number) {
  const logs:Log[] = [];
  for (let start=fromBlock; start<=toBlock; start+=blockRange) {
    const end = Math.min(start+blockRange-1,toBlock);
    logs.push(...await sepoliaReader.getLogs({...filter,fromBlock:start,toBlock:end}));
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
  const resultLogs:Log[] = [];
  for (const [address,seats] of byContract) {
    // Scope result lookup to rooms this wallet joined. A room ID is local to its deployment.
    for (let offset=0; offset<seats.length; offset+=50) {
      const group = seats.slice(offset,offset+50);
      resultLogs.push(...await historyLogs({
        address,topics:[completed.topicHash,group.map(record => toBeHex(record.room,32))]
      },Math.min(...group.map(record => record.block)),block));
    }
  }
  const snapshot = progression([...byContract.values()].flat(),resultLogs.map(log => ({
    contract:log.address.toLowerCase(),room:BigInt(log.topics[1]),
    winner:Number(events.decodeEventLog(completed,log.data,log.topics).winner),
    block:log.blockNumber,index:log.index,transaction:log.transactionHash,
  })));
  return {
    ...snapshot,
    history:snapshot.history.map(result => {
      const source = deployments.get(result.contract)!;
      return {...result,label:source.label,href:`/app/match?${roomQuery(result.room,source.mode)}`};
    })
  };
}
