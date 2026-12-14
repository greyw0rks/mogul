import { BrowserProvider, Contract, JsonRpcProvider, Interface, Wallet as SessionWallet, getAddress, hexlify, isAddress, keccak256, verifyTypedData, zeroPadValue, ZeroAddress, type Eip1193Provider, type Filter, type TransactionReceipt } from "ethers";
import abi from "./mogul.abi.json";
import rankedAbi from "./ranked.abi.json";
import tournamentAbi from "./tournament.abi.json";
import lendingAbi from "./lending.abi.json";
import socialAbi from "./social.abi.json";
import cityAbi from "./city.abi.json";
import marketAbi from "./market.abi.json";
import worldAbi from "./world.abi.json";
import protectionAbi from "./protection.abi.json";
import infrastructureAbi from "./infrastructure.abi.json";
import bundleAbi from "./bundle.abi.json";
import districtAbi from "./district.abi.json";
import developmentAbi from "./development.abi.json";
import matchRelayAbi from "./match-relay.abi.json";
import { matchActionDomain, matchActionTypes, matchSessionTypes, privateMatchSessionTypes, matchLifetimeTypes } from "./match-action.mjs";
import { readStoredMatchPermit, storeMatchPermit, deleteStoredMatchPermit } from "./match-permit-store";
import { type Protection, repairedTiles } from "./protection";
import type { MarketEvent } from "./market";

export const SEPOLIA = 11155111;
export const RPC = process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";
const bundled = process.env.NEXT_PUBLIC_MOGUL_ADDRESS || "";
export const CONTRACT = isAddress(bundled) && bundled !== ZeroAddress ? bundled : "";
const quickBundled = process.env.NEXT_PUBLIC_MOGUL_QUICK_WAIT_ADDRESS || "";
export const QUICK_WAIT_CONTRACT = isAddress(quickBundled) && quickBundled !== ZeroAddress ? quickBundled : "";
const timedBundled = process.env.NEXT_PUBLIC_MOGUL_QUICK_TIMED_ADDRESS || "";
export const QUICK_TIMED_CONTRACT = isAddress(timedBundled) && timedBundled !== ZeroAddress ? timedBundled : "";
const rankedBundled = process.env.NEXT_PUBLIC_MOGUL_RANKED_ADDRESS || "";
export const RANKED_CONTRACT = isAddress(rankedBundled) && rankedBundled !== ZeroAddress ? rankedBundled : "";
const tournamentBundled = process.env.NEXT_PUBLIC_MOGUL_TOURNAMENT_ADDRESS || "";
export const TOURNAMENT_CONTRACT = isAddress(tournamentBundled) && tournamentBundled !== ZeroAddress ? tournamentBundled : "";
const rankedEntryBundled = process.env.NEXT_PUBLIC_MOGUL_RANKED_ENTRY_ADDRESS || "";
export const RANKED_ENTRY_CONTRACT = isAddress(rankedEntryBundled) && rankedEntryBundled !== ZeroAddress ? rankedEntryBundled : "";
const tournamentEntryBundled = process.env.NEXT_PUBLIC_MOGUL_TOURNAMENT_ENTRY_ADDRESS || "";
export const TOURNAMENT_ENTRY_CONTRACT = isAddress(tournamentEntryBundled) && tournamentEntryBundled !== ZeroAddress ? tournamentEntryBundled : "";
function configuredAddress(address?:string) {
  return address && isAddress(address) && address!==ZeroAddress ? address : "";
}
export const SURVIVAL_CONTRACT=configuredAddress(process.env.NEXT_PUBLIC_MOGUL_SURVIVAL_ADDRESS);
export const STANDING_RANKED=configuredAddress(process.env.NEXT_PUBLIC_MOGUL_STANDING_RANKED_ADDRESS);
export const STANDING_TOURNAMENT=configuredAddress(process.env.NEXT_PUBLIC_MOGUL_STANDING_TOURNAMENT_ADDRESS);
export const ACTIVE_RANKED_CONTRACT = STANDING_RANKED || RANKED_ENTRY_CONTRACT || RANKED_CONTRACT;
export const ACTIVE_TOURNAMENT_CONTRACT = STANDING_TOURNAMENT || TOURNAMENT_ENTRY_CONTRACT || TOURNAMENT_CONTRACT;
const lendingBundled = process.env.NEXT_PUBLIC_MOGUL_LENDING_ADDRESS || "";
export const LENDING_CONTRACT = isAddress(lendingBundled) && lendingBundled !== ZeroAddress ? lendingBundled : "";
const marketBundled = process.env.NEXT_PUBLIC_MOGUL_MARKET_ADDRESS || "";
export const MARKET_CONTRACT = isAddress(marketBundled) && marketBundled !== ZeroAddress ? marketBundled : "";
const cityBundled = process.env.NEXT_PUBLIC_MOGUL_CITY_ADDRESS || "";
export const CITY_CONTRACT = isAddress(cityBundled) && cityBundled !== ZeroAddress ? cityBundled : "";
const socialBundled = process.env.NEXT_PUBLIC_MOGUL_SOCIAL_ADDRESS || "";
export const SOCIAL_CONTRACT = isAddress(socialBundled) && socialBundled !== ZeroAddress ? socialBundled : "";
const worldBundled = process.env.NEXT_PUBLIC_MOGUL_WORLD_ADDRESS || "";
export const WORLD_CONTRACT = isAddress(worldBundled) && worldBundled !== ZeroAddress ? worldBundled : "";
const protectionBundled = process.env.NEXT_PUBLIC_MOGUL_PROTECTED_ADDRESS || "";
export const PROTECTED_CONTRACT = isAddress(protectionBundled) && protectionBundled !== ZeroAddress ? protectionBundled : "";
const infrastructureBundled = process.env.NEXT_PUBLIC_MOGUL_INFRASTRUCTURE_ADDRESS || "";
export const INFRASTRUCTURE_CONTRACT = isAddress(infrastructureBundled) && infrastructureBundled !== ZeroAddress ? infrastructureBundled : "";
const bundleBundled = process.env.NEXT_PUBLIC_MOGUL_TRADE_ADDRESS || "";
export const TRADE_CONTRACT = isAddress(bundleBundled) && bundleBundled !== ZeroAddress ? bundleBundled : "";
const districtBundled = process.env.NEXT_PUBLIC_MOGUL_DISTRICT_ADDRESS || "";
export const DISTRICT_CONTRACT = isAddress(districtBundled) && districtBundled !== ZeroAddress ? districtBundled : "";
const classBundled = process.env.NEXT_PUBLIC_MOGUL_CLASS_ADDRESS || "";
export const CLASS_CONTRACT = isAddress(classBundled) && classBundled !== ZeroAddress ? classBundled : "";
const developmentBundled = process.env.NEXT_PUBLIC_MOGUL_DEVELOPMENT_ADDRESS || "";
export const DEVELOPMENT_CONTRACT = isAddress(developmentBundled) && developmentBundled !== ZeroAddress ? developmentBundled : "";
const sessionBundled = process.env.NEXT_PUBLIC_MOGUL_SESSION_ADDRESS || "";
export const SESSION_CONTRACT = isAddress(sessionBundled) && sessionBundled !== ZeroAddress ? sessionBundled : "";
const privateBundled = process.env.NEXT_PUBLIC_MOGUL_PRIVATE_SESSION_ADDRESS || "";
export const PRIVATE_SESSION_CONTRACT = isAddress(privateBundled) && privateBundled !== ZeroAddress ? privateBundled : "";
const lifetimeBundled = process.env.NEXT_PUBLIC_MOGUL_LIFETIME_SESSION_ADDRESS || "";
export const LIFETIME_SESSION_CONTRACT = isAddress(lifetimeBundled) && lifetimeBundled !== ZeroAddress ? lifetimeBundled : "";
const entryBundled = process.env.NEXT_PUBLIC_MOGUL_ENTRY_SESSION_ADDRESS || "";
export const ENTRY_SESSION_CONTRACT = isAddress(entryBundled) && entryBundled !== ZeroAddress ? entryBundled : "";
const privateMatchContract = (target:string) => Boolean(target) && (target===PRIVATE_SESSION_CONTRACT || target===LIFETIME_SESSION_CONTRACT || (target===ENTRY_SESSION_CONTRACT || target===SURVIVAL_CONTRACT));
const competitiveContract = (target:string) => Boolean(target) && ((target===RANKED_ENTRY_CONTRACT || target===STANDING_RANKED) || (target===TOURNAMENT_ENTRY_CONTRACT || target===STANDING_TOURNAMENT));
const registeredMatchContract = (target:string) => Boolean(target) && ((target===ENTRY_SESSION_CONTRACT || target===SURVIVAL_CONTRACT) || competitiveContract(target));
const developmentSponsoredMatch = (target:string) => Boolean(target) && (target===DEVELOPMENT_CONTRACT || target===SESSION_CONTRACT || privateMatchContract(target));
const sponsoredMatch = (target:string) => developmentSponsoredMatch(target) || competitiveContract(target);
export type QuickMode = "" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "11" | "12" | "13" | "14" | "15" | "16" | "17";
export type RoomMode = QuickMode | "survival" | "ranked-standing" | "tournament-standing" | "ranked" | "tournament" | "ranked-entry" | "tournament-entry" | "lending" | "market" | "cities" | "world" | "protected" | "infrastructure" | "bundles" | "districts" | "classes" | "development" | "session" | "private-session" | "lifetime-session" | "entry-session";
export const rankedRoomMode = (mode:RoomMode) => mode==="ranked-standing" || mode==="ranked" || mode==="ranked-entry";
export const tournamentRoomMode = (mode:RoomMode) => mode==="tournament-standing" || mode==="tournament" || mode==="tournament-entry";
export const competitiveEntryMode = (mode:RoomMode) => mode==="ranked-standing" || mode==="tournament-standing" || mode==="ranked-entry" || mode==="tournament-entry";
export const standingMode=(mode:RoomMode)=>mode==="survival" || mode==="17" || mode==="ranked-standing" || mode==="tournament-standing";
export const entrySessionMode = (mode:RoomMode) => mode==="survival" || mode==="entry-session" || mode==="16" || mode==="17";
export const lifetimeSessionMode = (mode:RoomMode) => entrySessionMode(mode) || mode==="lifetime-session" || mode==="15";
export const privateSessionMode = (mode:RoomMode) => lifetimeSessionMode(mode) || mode==="private-session" || mode==="14";
export const sessionMode = (mode:RoomMode) => privateSessionMode(mode) || mode==="session" || mode==="13";
export const developmentMode = (mode:RoomMode) => sessionMode(mode) || mode==="development" || mode==="12";
export const propertyClassMode = (mode:RoomMode) => developmentMode(mode) || mode==="classes" || mode==="11";
export const districtBonusMode = (mode:RoomMode) => propertyClassMode(mode) || mode==="districts" || mode==="10";
export const bundleMode = (mode:RoomMode) => districtBonusMode(mode) || mode==="bundles" || mode==="9";
export const districtMode = (mode:RoomMode) => bundleMode(mode) || mode==="infrastructure" || mode==="8";
export const protectionMode = (mode:RoomMode) => districtMode(mode) || mode==="protected" || mode==="7";
export const worldMode = (mode:RoomMode) => protectionMode(mode) || mode==="world" || mode==="6";
export const cityMode = (mode:RoomMode) => worldMode(mode) || mode==="cities" || mode==="5";
export const marketMode = (mode:RoomMode) => cityMode(mode) || mode==="market" || mode==="4";
export const managedMode = (mode:RoomMode):QuickMode => mode==="1" || timedQuickMode(mode) ? mode : "";
export function timedQuickMode(mode:RoomMode):mode is Exclude<QuickMode,""|"1"> {
  return mode==="2" || mode==="3" || mode==="4" || mode==="5" || mode==="6" || mode==="7" || mode==="8" || mode==="9" || mode==="10" || mode==="11" || mode==="12" || mode==="13" || mode==="14" || mode==="15" || mode==="16" || mode==="17";
}
const namedModes = ["survival","ranked-standing","tournament-standing","ranked-entry","tournament-entry","entry-session","lifetime-session","private-session","session","development","classes","districts","bundles","infrastructure","protected","world","cities","market","lending","tournament","ranked"] as const;
export const roomContract = (mode:RoomMode) => mode==="ranked-standing" ? STANDING_RANKED : mode==="tournament-standing" ? STANDING_TOURNAMENT : mode==="17" || mode==="survival" ? SURVIVAL_CONTRACT : mode==="ranked-entry" ? RANKED_ENTRY_CONTRACT : mode==="tournament-entry" ? TOURNAMENT_ENTRY_CONTRACT : entrySessionMode(mode) ? ENTRY_SESSION_CONTRACT : lifetimeSessionMode(mode) ? LIFETIME_SESSION_CONTRACT : privateSessionMode(mode) ? PRIVATE_SESSION_CONTRACT : sessionMode(mode) ? SESSION_CONTRACT : developmentMode(mode) ? DEVELOPMENT_CONTRACT : propertyClassMode(mode) ? CLASS_CONTRACT : districtBonusMode(mode) ? DISTRICT_CONTRACT : bundleMode(mode) ? TRADE_CONTRACT : districtMode(mode) ? INFRASTRUCTURE_CONTRACT : protectionMode(mode) ? PROTECTED_CONTRACT : worldMode(mode) ? WORLD_CONTRACT : cityMode(mode) ? CITY_CONTRACT : marketMode(mode) ? MARKET_CONTRACT : mode==="lending" || mode==="3" ? LENDING_CONTRACT : mode==="tournament" ? TOURNAMENT_CONTRACT : mode==="ranked" ? RANKED_CONTRACT : mode==="2" ? QUICK_TIMED_CONTRACT : mode==="1" ? QUICK_WAIT_CONTRACT : CONTRACT;
export const roomQuery = (id:bigint,mode:RoomMode) => `room=${id}${mode?namedModes.some(name=>name===mode)?`&${mode}=1`:`&quick=${mode}`:""}`;
export function readRoomMode(value:string|null):RoomMode {
  const named=namedModes.find(mode=>mode===value);
  switch(value) {
    case "1": case "2": case "3": case "4": case "5": case "6": case "7": case "8": case "9": case "10": case "11": case "12": case "13": case "14": case "15": case "16": case "17": return value;
    case "quick": return "1";
    default: return named??"";
  }
}
export function queryRoomMode(params:{get(name:string):string|null}):RoomMode {
  return namedModes.find(name=>params.get(name)==="1") ?? readRoomMode(params.get("quick"));
}
type PlayedRoom = { id:bigint; mode:RoomMode };
export function rememberRoom(address: string, id: bigint, mode:RoomMode) {
  try {
    const key=address.toLowerCase();
    localStorage.setItem(ACTIVE_ROOM_KEY,String(id));
    localStorage.setItem(ACTIVE_ROOM_MODE_KEY,mode);
    localStorage.setItem(`mogul-wallet-room-v1:${key}`,roomQuery(id,mode));
  } catch {
    // The explicit room URL still works when storage is unavailable.
  }
}
export function walletRoom(address: string): PlayedRoom | null {
  try {
    const params=new URLSearchParams(localStorage.getItem(`mogul-wallet-room-v1:${address.toLowerCase()}`) || "");
    const id=readRoom(params.get("room"));
    return id ? {id,mode:queryRoomMode(params)}:null;
  } catch {
    return null;
  }
}
export const ACTIVE_ROOM_MODE_KEY = "mogul-online-room-mode";
export const ACTIVE_ROOM_KEY = "mogul-online-room";
const reader = new JsonRpcProvider(RPC, SEPOLIA, { staticNetwork: true });
export { reader as sepoliaReader };
const historyReader = new JsonRpcProvider(process.env.NEXT_PUBLIC_MOGUL_HISTORY_RPC_URL || "https://sepolia.gateway.tenderly.co",
  SEPOLIA,{staticNetwork:true,batchMaxCount:1});

async function queryLogs(filter:Filter) {
  try {
    return await reader.getLogs(filter);
  } catch (failure) {
    const rpc=failure as {error?:{code?:number;message?:string};message?:string};
    if (rpc.error?.code!==4444 && !/pruned history unavailable/i.test(rpc.error?.message??rpc.message??"")) throw failure;
    return historyReader.getLogs(filter);
  }
}

export async function readLogs(filter:Filter) {
  const addresses=filter.address;
  if (!Array.isArray(addresses) || addresses.length<=10) return queryLogs(filter);
  const logs=[];
  for (let offset=0; offset<addresses.length; offset+=10) {
    logs.push(...await queryLogs({...filter,address:addresses.slice(offset,offset+10)}));
  }
  return logs;
}
const rankedMatchAbi = [...abi,...rankedAbi];
const tournamentMatchAbi = [...abi,...tournamentAbi];
const lendingMatchAbi = [...abi,...lendingAbi];
const marketMatchAbi = [...lendingMatchAbi,...marketAbi];
const cityMatchAbi = [...marketMatchAbi,...cityAbi];
const worldMatchAbi = [...cityMatchAbi,...worldAbi];
const protectedMatchAbi = [...worldMatchAbi,...protectionAbi];
const bundleMatchAbi = [...protectedMatchAbi,...bundleAbi];
const districtMatchAbi = [...bundleMatchAbi,...districtAbi];
const developmentMatchAbi = [...districtMatchAbi,...developmentAbi];
const matchAbi = (target:string) => (target===RANKED_ENTRY_CONTRACT || target===STANDING_RANKED) && target ? [...rankedMatchAbi,...developmentAbi] : (target===TOURNAMENT_ENTRY_CONTRACT || target===STANDING_TOURNAMENT) && target ? [...tournamentMatchAbi,...developmentAbi] : developmentSponsoredMatch(target) ? developmentMatchAbi : (target===DISTRICT_CONTRACT||target===CLASS_CONTRACT) ? districtMatchAbi : target===TRADE_CONTRACT ? bundleMatchAbi : target===INFRASTRUCTURE_CONTRACT || target===PROTECTED_CONTRACT ? protectedMatchAbi : target===WORLD_CONTRACT ? worldMatchAbi : target===SOCIAL_CONTRACT ? socialAbi : target===CITY_CONTRACT ? cityMatchAbi : target===MARKET_CONTRACT ? marketMatchAbi : target===LENDING_CONTRACT ? lendingMatchAbi : target===TOURNAMENT_CONTRACT ? tournamentMatchAbi : target===RANKED_CONTRACT ? rankedMatchAbi : abi;

type Wallet = Eip1193Provider & { on?: (event: string, listener: () => void) => void; removeListener?: (event: string, listener: () => void) => void };
export const wallet = () => (window as Window & {ethereum?:Wallet}).ethereum;

function isWalletUnauthorized(failure:unknown) {
  const error = failure as {code?:number|string;message?:string;data?:{originalError?:{code?:number}}} | null;
  return Number(error?.code)===4100 || error?.data?.originalError?.code===4100
    || /not (?:been )?authorized|unauthorized/i.test(error?.message??"");
}

async function readWalletAccounts(injected:Wallet) {
  try {
    const accounts=await injected.request({method:"eth_accounts"});
    return Array.isArray(accounts) ? accounts.filter((account):account is string=>typeof account==="string"&&isAddress(account)) : [];
  } catch (failure) {
    if (isWalletUnauthorized(failure)) return [];
    throw failure;
  }
}

const sepoliaHex="0xaa36a7";
export type WalletStatus = "loading" | "missing" | "disconnected" | "wrong-network" | "connected";

export async function readWallet() {
  const injected=wallet();
  if (!injected) return {address:"",status:"missing" as const};
  const [address] = await readWalletAccounts(injected);
  if (!address) return {address:"",status:"disconnected" as const};
  const chain=await injected.request({method:"eth_chainId"});
  return Number(chain)===SEPOLIA ? {address,status:"connected" as const} : {address:"",status:"wrong-network" as const};
}

export async function connectWallet() {
  const injected = wallet();
  if (!injected) throw new Error("Open MOGUL in a browser with an Ethereum wallet.");
  let accounts=await readWalletAccounts(injected);
  if (!accounts.length) {
    try {
      await injected.request({method:"eth_requestAccounts"});
    } catch (failure) {
      if (!isWalletUnauthorized(failure) || Number((failure as {code?:number})?.code)===4001) throw failure;
      try {
        await injected.request({method:"wallet_requestPermissions",params:[{eth_accounts:{}}]});
      } catch (permissionFailure) {
        const code=Number((permissionFailure as {code?:number})?.code);
        if (code===4200 || code===-32601) throw failure;
        throw permissionFailure;
      }
    }
    accounts=await readWalletAccounts(injected);
  }
  if (!accounts.length) throw new Error("Choose an account in your wallet.");
  if (Number(await injected.request({method:"eth_chainId"}))===SEPOLIA) return;
  const switchNetwork = () => injected.request({method:"wallet_switchEthereumChain",params:[{chainId:sepoliaHex}]});
  try {
    await switchNetwork();
  } catch (failure) {
    const error=failure as {code?:number;data?:{originalError?:{code?:number}}};
    if (error.code!==4902 && error.data?.originalError?.code!==4902) throw failure;
    await injected.request({method:"wallet_addEthereumChain",params:[{
      chainId:sepoliaHex,chainName:"Ethereum Sepolia",nativeCurrency:{name:"Sepolia Ether",symbol:"ETH",decimals:18},
      rpcUrls:[RPC],blockExplorerUrls:["https://sepolia.etherscan.io"]
    }]});
    if (Number(await injected.request({method:"eth_chainId"}))!==SEPOLIA) await switchNetwork();
  }
}

export function readSepoliaFunds(address:string) {
  return reader.getBalance(address);
}
export function chainContract(target = CONTRACT) {
  if (!target) throw new Error("A Sepolia contract has not been configured for this build.");
  return new Contract(target,matchAbi(target),reader);
}

export function writeAt(target: string, name: string, ...args: unknown[]) {
  if (competitiveContract(target) && (name==="joinRankedQueue" || name==="signUpTournament")) {
    return enterWithMatchKey(target,name,args);
  }
  if (target && (target===ENTRY_SESSION_CONTRACT || target===SURVIVAL_CONTRACT)) {
    if (name==="createCityMatch" || name==="createCityQuickMatch" || name==="joinMatch") return enterWithMatchKey(target,name,args);
    if (name==="startAndRoll") return sponsorAction(target,target,[target===SURVIVAL_CONTRACT?"function startAndRoll(uint256 room,uint32 turn)":"function startAndRoll(uint256 room,uint8 turn)"],name,args);
  }
  if (name==="startQuickTurn" && target!==SURVIVAL_CONTRACT) {
    const original=["function startQuickTurn(uint256,uint8)"];
    return sponsoredMatch(target)?sponsorAction(target,target,original,name,args):writeContract(target,original,name,...args);
  }
  if (sponsoredMatch(target) && !["createMatch","createCityMatch","createQuickMatch","createCityQuickMatch","joinMatch"].includes(name)) {
    return sponsorAction(target,target,matchAbi(target),name,args);
  }
  return writeContract(target,matchAbi(target),name,...args);
}

export async function fundDistrictAt(target:string,id:bigint,district:number) {
  const ledger=await chainContract(target).protectionLedger();
  if (sponsoredMatch(target)) return sponsorAction(target,ledger,infrastructureAbi,"fundDistrict",[id,district]);
  return writeContract(ledger,infrastructureAbi,"fundDistrict",id,district);
}

export async function closeBundleAt(target:string,id:bigint) {
  const ledger=await chainContract(target).bundleLedger();
  if (sponsoredMatch(target)) return sponsorAction(target,ledger,bundleAbi,"closeOffer",[id]);
  return writeContract(ledger,bundleAbi,"closeOffer",id);
}

export async function writeProtectionAt(target:string,id:bigint,tile:number,action:number) {
  const ledger=await chainContract(target).protectionLedger();
  if (sponsoredMatch(target)) return sponsorAction(target,ledger,protectionAbi,"protectProperty",[id,tile,action]);
  return writeContract(ledger,protectionAbi,"protectProperty",id,tile,action);
}

const sponsorNonces = new Map<string,bigint>();
type SessionGrant = {player:string;delegate:string;room:string;expires:number};
type MatchPermit = {grant:SessionGrant;approval:string;key:string};
const matchPermits=new Map<string,MatchPermit>();

function permitKey(game:string,relay:string,player:string,room:bigint) {
  return `mogul-${privateMatchContract(game)?"private-":""}match-permit:${relay.toLowerCase()}:${player.toLowerCase()}:${room}`;
}

function entryKey(relay:string,delegate:string) {
  return "mogul-entry-key:"+relay.toLowerCase()+":"+delegate.toLowerCase();
}

async function enterWithMatchKey(game:string,name:string,args:unknown[]) {
  const relay=await chainContract(game).matchRelay() as string;
  const player=getAddress(await connectedAddress());
  const delegate=SessionWallet.createRandom();
  const storageKey=entryKey(relay,delegate.address);
  try {
    await storeMatchPermit(storageKey,0,delegate.privateKey);
  } catch {
    throw new Error("Allow site storage in this browser before entering. MOGUL needs it to save your match key.");
  }
  try {
    if (competitiveContract(game)) {
      const method=name==="joinRankedQueue"?"joinRankedWithKey":"signUpWithKey";
      return await writeContract(game,matchAbi(game),method,...args,delegate.address);
    }
    const receipt=name==="joinMatch"
      ?await writeContract(relay,matchRelayAbi,"joinRoom",args[0],delegate.address)
      :await writeContract(relay,matchRelayAbi,"enterCity",args[0],args[1]??[ZeroAddress,ZeroAddress,ZeroAddress],delegate.address);
    const iface=new Interface(matchRelayAbi);
    for (const log of receipt.logs) {
      if (log.address!==relay) continue;
      const event=iface.parseLog(log);
      if (event?.name!=="MatchKeyRegistered" || event.args.player!==player || event.args.delegate!==delegate.address) continue;
      const room=event.args.room as bigint;
      matchPermits.set(permitKey(game,relay,player,room),{grant:{player,delegate:delegate.address,room:String(room),expires:0},approval:"0x",key:delegate.privateKey});
      break;
    }
    return receipt;
  } catch (failure) {
    // Keep the key when the transaction might still confirm after the tab closes.
    if ((failure as {code?:string})?.code==="ACTION_REJECTED") await deleteStoredMatchPermit(storageKey).catch(()=>{});
    throw failure;
  }
}

async function readRegisteredMatchPermit(game:string,relay:string,player:string,room:bigint) {
  const key=permitKey(game,relay,player,room);
  const cached=matchPermits.get(key);
  if (cached) return cached;
  const contract=new Contract(relay,matchRelayAbi,reader);
  const delegate=await contract.registeredDelegate(room,player) as string;
  const saved=await readEntryKey(relay,delegate);
  const permit={grant:{player,delegate,room:String(room),expires:0},approval:"0x",key:saved};
  matchPermits.set(key,permit);
  return permit;
}

async function readEntryKey(relay:string,delegate:string) {
  const saved=delegate===ZeroAddress?null:await readStoredMatchPermit(entryKey(relay,delegate)).catch(()=>null);
  if (!saved || new SessionWallet(saved).address!==delegate) {
    throw new Error("Open this match in the browser profile you used to enter. Its match key is unavailable here.");
  }
  return saved;
}

const sessionTypesFor=(game:string)=>game===LIFETIME_SESSION_CONTRACT?matchLifetimeTypes:privateMatchContract(game)?privateMatchSessionTypes:matchSessionTypes;

async function saveMatchPermit(key:string,permit:MatchPermit) {
  matchPermits.set(key,permit);
  const value=JSON.stringify(permit);
  try {
    await storeMatchPermit(key,permit.grant.expires,value);
  } catch {
    // Keep recovery within this tab when the browser blocks persistent storage.
    try {sessionStorage.setItem(key,value);} catch {}
    return;
  }
  try {sessionStorage.removeItem(key);} catch {}
}

async function readMatchPermit(game:string,relay:string,player:string,room:bigint) {
  const key=permitKey(game,relay,player,room);
  const valid=(saved:MatchPermit|undefined)=>{
    try {
      return saved && (game===LIFETIME_SESSION_CONTRACT?saved.grant.expires===0:saved.grant.expires>Math.floor(Date.now()/1000)+90) && saved.grant.room===String(room)
        && getAddress(saved.grant.player)===player && new SessionWallet(saved.key).address===saved.grant.delegate
        && verifyTypedData(matchActionDomain(relay),sessionTypesFor(game),saved.grant,saved.approval)===player;
    } catch {return false;}
  };
  const cached=matchPermits.get(key);
  if (cached && valid(cached)) return cached;
  matchPermits.delete(key);

  try {
    const saved=JSON.parse(await readStoredMatchPermit(key)??"null") as MatchPermit|null;
    if (saved && valid(saved)) {
      matchPermits.set(key,saved);
      return saved;
    }
  } catch {}
  try {
    const previous=JSON.parse(sessionStorage.getItem(key)??"null") as MatchPermit|null;
    if (previous && valid(previous)) {
      await saveMatchPermit(key,previous);
      return previous;
    }
    sessionStorage.removeItem(key);
  } catch {}
}

export async function matchSessionActive(game:string,address:string,room:bigint) {
  const player=getAddress(address);
  const relay=await chainContract(game).matchRelay() as string;
  return Boolean(await readMatchPermit(game,relay,player,room));
}

export async function forgetFinishedMatchSession(game:string,address:string,room:bigint) {
  const contract=chainContract(game);
  const [relay,match]=await Promise.all([contract.matchRelay(),contract.viewMatch(room)]);
  if (match.phase!==6n) return;
  const key=permitKey(game,relay,getAddress(address),room);
  matchPermits.delete(key);
  try {sessionStorage.removeItem(key);} catch {}
  if (registeredMatchContract(game)) {
    if (game===TOURNAMENT_ENTRY_CONTRACT || game===STANDING_TOURNAMENT) {
      const {bracket}=await contract.tournamentRooms(room);
      const [, , result]=await contract.viewTournament(bracket);
      if (result.winners[2]===ZeroAddress) return;
    }
    const delegate=await new Contract(relay,matchRelayAbi,reader).registeredDelegate(room,getAddress(address));
    if (delegate!==ZeroAddress) await deleteStoredMatchPermit(entryKey(relay,delegate)).catch(()=>{});
  } else {
    await deleteStoredMatchPermit(key).catch(()=>{});
  }
}

export async function authorizeMatchSession(game:string,address:string,room:bigint,relayAddress?:string) {
  const player=getAddress(address);
  const relay=relayAddress??await chainContract(game).matchRelay() as string;
  if (registeredMatchContract(game)) return readRegisteredMatchPermit(game,relay,player,room);
  const key=permitKey(game,relay,player,room);
  const saved=await readMatchPermit(game,relay,player,room);
  if (saved) return saved;
  const lifetime=game===LIFETIME_SESSION_CONTRACT;
  // A newly confirmed room may not be visible yet on the read provider.
  const phase = lifetime ? (await chainContract(game).viewMatch(room).catch(()=>null))?.phase : undefined;
  if (phase===6n) throw new Error("This match has ended.");
  const now=Math.floor(Date.now()/1000);
  const injected=wallet();
  if(!injected) throw new Error("Connect an Ethereum wallet first.");
  const signer=await new BrowserProvider(injected).getSigner(player);
  const session=SessionWallet.createRandom();
  const grant={player,delegate:session.address,room:String(room),expires:lifetime?0:now+2*60*60};
  const approval=await signer.signTypedData(matchActionDomain(relay),sessionTypesFor(game),grant);
  const permit={grant,approval,key:session.privateKey};
  await saveMatchPermit(key,permit);
  return permit;
}

async function sponsorAction(game:string,target:string,abi:ConstructorParameters<typeof Contract>[1],name:string,args:unknown[]) {
  const injected=wallet();
  if(!injected) throw new Error("Connect an Ethereum wallet first.");
  const provider=new BrowserProvider(injected);
  if (Number((await provider.getNetwork()).chainId)!==SEPOLIA) throw new Error("Switch your wallet to Sepolia.");
  const signer=registeredMatchContract(game)?null:await provider.getSigner();
  const address=signer?await signer.getAddress():await connectedAddress();
  if (!address) throw new Error("Connect your Sepolia wallet to this match.");
  const player=getAddress(address);
  const relayAddress=await chainContract(game).matchRelay();
  const relay=new Contract(relayAddress,matchRelayAbi,reader);
  const iface=abi instanceof Interface?abi:new Interface(abi);
  const input=iface.encodeFunctionData(name,args);
  const nonceKey=relayAddress.toLowerCase()+"/"+player.toLowerCase();
  const readNonce=await relay.nonces(player) as bigint;
  const observed=sponsorNonces.get(nonceKey)??0n;
  const nonce=readNonce>observed?readNonce:observed;
  let permit:MatchPermit|undefined;
  const cancelling=competitiveContract(game) && (name==="leaveRankedQueue" || name==="withdrawTournament");
  if (cancelling) {
    const scope=name==="leaveRankedQueue"?0n:BigInt(String(args[0]));
    const delegate=await chainContract(game).entryDelegate(scope,player);
    const key=await readEntryKey(relayAddress,delegate);
    permit={grant:{player,delegate,room:String(scope),expires:0},approval:"0x",key};
  } else if(game===SESSION_CONTRACT || privateMatchContract(game) || competitiveContract(game)) {
    const room=name==="acceptBundle"||name==="closeOffer"
      ?(await new Contract(await chainContract(game).bundleLedger(),bundleAbi,reader).viewOffer(args[0])).room as bigint
      :name==="accept"||name==="closeDeal"?(await chainContract(game).viewDeal(args[0])).gameId as bigint
      :BigInt(String(args[0]));
    permit=await authorizeMatchSession(game,player,room,relayAddress);
  }
  const deadline=Math.min(Math.floor(Date.now()/1000)+5*60,permit?.grant.expires||Infinity);
  const message={player,target,inputHash:keccak256(input),nonce,deadline};
  const actor=permit?new SessionWallet(permit.key):signer;
  if (!actor) throw new Error("Your browser match key is unavailable.");
  const signature=await actor.signTypedData(matchActionDomain(relayAddress),matchActionTypes,message);
  const response=await fetch("/api/match-action",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({game,player,target,input,nonce:String(nonce),deadline,signature,session:permit?.grant,approval:permit?.approval}),signal:AbortSignal.timeout(28000)});
  const result=await response.json().catch(()=>null);
  if(!response.ok||typeof result?.transaction!=="string") {
    if(typeof result?.nextNonce==="string"&&/^\d+$/.test(result.nextNonce)) {
      sponsorNonces.set(nonceKey,BigInt(result.nextNonce));
    }
    throw new Error(result?.error??"The match relay is unavailable. Try again.");
  }
  const receipt=await reader.waitForTransaction(result.transaction,1,120000);
  if (!receipt || receipt.status!==1) throw new Error("The sponsored action did not confirm. Refresh the match before retrying.");
  const latest=sponsorNonces.get(nonceKey)??0n;
  if(nonce>=latest) sponsorNonces.set(nonceKey,nonce+1n);
  if(cancelling&&permit) await deleteStoredMatchPermit(entryKey(relayAddress,permit.grant.delegate)).catch(()=>{});
  return receipt;
}

async function writeContract(target:string, contractAbi:ConstructorParameters<typeof Contract>[1], name:string, ...args:unknown[]): Promise<TransactionReceipt> {
  const injected = wallet();
  if (!injected) throw new Error("Connect an Ethereum wallet first.");
  const provider = new BrowserProvider(injected);
  if (Number((await provider.getNetwork()).chainId)!==SEPOLIA) throw new Error("Switch your wallet to Sepolia.");
  const contract = new Contract(target,contractAbi,await provider.getSigner());
  const action = contract.getFunction(name);
  const startsRooms = (target===TOURNAMENT_CONTRACT || (target===TOURNAMENT_ENTRY_CONTRACT || target===STANDING_TOURNAMENT)) && ["signUpTournament","signUpWithKey","concedeTournament","resolve","endTurn"].includes(name);
  const lendingProof=(target===LENDING_CONTRACT||target===MARKET_CONTRACT||target===CITY_CONTRACT||target===WORLD_CONTRACT||target===PROTECTED_CONTRACT||target===INFRASTRUCTURE_CONTRACT||target===TRADE_CONTRACT||(target===DISTRICT_CONTRACT||target===CLASS_CONTRACT||sponsoredMatch(target))) && ["borrow","repayLoan","resolve"].includes(name);
  let gasLimit:bigint|undefined;
  if (startsRooms||lendingProof||name==="joinRoom"||name==="joinRankedWithKey") {
    const estimated=await action.estimateGas(...args);
    // Another sign-up or semifinal can confirm before this transaction is mined.
    // Budget for the room initialization that may follow the ordinary action.
    const reserve=name==="joinRoom"?100_000n:name==="joinRankedWithKey"?4_000_000n:startsRooms?5_000_000n:300_000n;
    gasLimit=estimated+reserve;
  }
  const receipt = await (await action(...args,...(gasLimit?[{gasLimit}]:[]))).wait();
  if (!receipt) throw new Error("The transaction is still unconfirmed.");
  return receipt as TransactionReceipt;
}

export const write = (name: string, ...args: unknown[]) => writeAt(CONTRACT,name,...args);

export async function connectedAddress() {
  return (await readWallet()).address;
}

export async function findRecentRoom(address: string): Promise<PlayedRoom|null> {
  const modes: RoomMode[]=["survival","ranked-standing","tournament-standing","","1","2","ranked","tournament","ranked-entry","tournament-entry"];
  const contracts=[...modes,"lending" as const,"market" as const,"cities" as const,"world" as const,"protected" as const,"infrastructure" as const,"bundles" as const,"districts" as const,"classes" as const,"development" as const,"session" as const,"private-session" as const,"lifetime-session" as const,"entry-session" as const].map(mode=>({mode,target:roomContract(mode)})).filter(entry=>entry.target);
  if (!contracts.length) return null;
  const event=new Interface(abi).getEvent("PlayerJoined");
  if (!event) throw new Error("Room membership events are unavailable.");
  const tip=await reader.getBlockNumber();
  const batchSize=500;
  const results=await Promise.all(Array.from({length:6},(_,i)=>readLogs({
    address:contracts.map(entry=>entry.target),
    fromBlock:Math.max(0,tip-((i+1)*batchSize)+1),toBlock:Math.max(0,tip-i*batchSize),
    topics:[event.topicHash,null,zeroPadValue(address,32)]
  })));
  const latest=results.flat().sort((a,b)=>b.blockNumber-a.blockNumber||b.index-a.index)[0];
  const entry=latest&&contracts.find(item=>item.target.toLowerCase()===latest.address.toLowerCase());
  if (!entry) return null;
  const id=BigInt(latest.topics[1]);
  if (entry.mode==="lending" || entry.mode==="market" || entry.mode==="cities" || entry.mode==="world" || entry.mode==="protected" || entry.mode==="infrastructure" || bundleMode(entry.mode)) {
    const bots=await chainContract(entry.target).quickMatchBots(id);
    return {id,mode:bots[0]===ZeroAddress?entry.mode:entry.mode==="survival"?"17":entrySessionMode(entry.mode)?"16":lifetimeSessionMode(entry.mode)?"15":privateSessionMode(entry.mode)?"14":sessionMode(entry.mode)?"13":developmentMode(entry.mode)?"12":propertyClassMode(entry.mode)?"11":districtBonusMode(entry.mode)?"10":entry.mode==="bundles"?"9":entry.mode==="infrastructure"?"8":entry.mode==="protected"?"7":entry.mode==="world"?"6":entry.mode==="cities"?"5":entry.mode==="market"?"4":"3"};
  }
  return {id,mode:entry.mode};
}

async function setupRelayer() {
  const { createInstance, initSDK, SepoliaConfig } = await import("@zama-fhe/relayer-sdk/web");
  await initSDK({thread:1});
  return createInstance({...SepoliaConfig, network:RPC});
}

let relayer: ReturnType<typeof setupRelayer> | undefined;
function getRelayer() {
  relayer ??= setupRelayer().catch(error => { relayer=undefined; throw error; });
  return relayer;
}

export async function seal(address: string, amount: number, target = CONTRACT) {
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > 0xffffffff) throw new Error("Enter a valid whole number of Mogul Cash.");
  // The sponsored transaction reaches FHE.fromExternal through the verified relay.
  const caller=sponsoredMatch(target)?await chainContract(target).matchRelay():address;
  const input = (await getRelayer()).createEncryptedInput(target,caller);
  input.add32(amount);
  const encrypted = await input.encrypt();
  return [hexlify(encrypted.handles[0]),hexlify(encrypted.inputProof)] as const;
}

const grantedReads = new Set<string>();

export async function reveal(handle: string, address: string, target = CONTRACT, scope?: {room:bigint;seat:number;offer?:bigint}): Promise<bigint> {
  const injected = wallet();
  if (!injected) throw new Error("Connect an Ethereum wallet first.");
  let decryptAs = getAddress(address);
  let signer: Pick<SessionWallet,"signTypedData">;
  const privateRead = (privateMatchContract(target)||competitiveContract(target)) && scope;
  if (privateRead) {
    const permit = await authorizeMatchSession(target,decryptAs,privateRead.room);
    const delegate = new SessionWallet(permit.key);
    decryptAs = delegate.address;
    signer = delegate;
    const permission = `${target}/${decryptAs}/${handle}`;
    if (!grantedReads.has(permission)) {
      await writeAt(target,"revealPrivate",privateRead.room,privateRead.seat,privateRead.offer??0n,handle,decryptAs);
      grantedReads.add(permission);
    }
  } else {
    signer = await new BrowserProvider(injected).getSigner(decryptAs);
  }
  const sdk = await getRelayer();
  const keys = sdk.generateKeypair();
  const block = await reader.getBlock("latest");
  if (!block) throw new Error("Could not read Sepolia time. Try opening the vault again.");
  const issued = block.timestamp - 60;
  const days = 1;
  const authorization = sdk.createEIP712(keys.publicKey,[target],issued,days);
  const signature = await signer.signTypedData(authorization.domain,
    {UserDecryptRequestVerification:[...authorization.types.UserDecryptRequestVerification]},authorization.message);
  const retries = privateRead ? 5 : 1;
  for (let attempt=1; attempt<=retries; attempt++) {
    try {
      const result = await sdk.userDecrypt([{handle, contractAddress:target}],keys.privateKey,keys.publicKey,
        signature,[target],decryptAs,issued,days);
      const value = result[handle as keyof typeof result];
      if (typeof value !== "bigint") throw new Error("The relayer did not return a balance or price for this wallet.");
      return value;
    } catch (failure) {
      if (attempt === retries || !/allow|entitle|permi|authoriz/i.test(describe(failure))) throw failure;
      await new Promise(resolve=>setTimeout(resolve,2500*attempt));
    }
  }
  throw new Error("The private value could not be opened.");
}

export async function verifyRoom(room: bigint, handle: string, target = CONTRACT) {
  const result = await (await getRelayer()).publicDecrypt([handle]);
  return writeAt(target,"resolve",room,result.abiEncodedClearValues,result.decryptionProof);
}

export async function recoverRoomProof(room: bigint, handle: string, address: string, target: string, onProofReady: () => void) {
  const contract = chainContract(target);
  const isPending = async () => {
    const job = await contract.pendingJob(room);
    return job.kind !== 0n && job.handle === handle;
  };
  if (!await isPending()) return false;
  const abort = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      abort.abort();
      reject(new Error("Zama is still preparing this proof. Retry verification in a moment."));
    }, 25_000);
  });
  const proof = await Promise.race([
    getRelayer().then(sdk => sdk.publicDecrypt([handle], {signal:abort.signal})),
    deadline
  ]).catch(() => {
    throw new Error("Zama’s proof is unavailable right now. Retry verification in a moment.");
  }).finally(() => clearTimeout(timer));

  if (!await isPending()) return false;
  if ((await readWallet()).address.toLowerCase() !== address.toLowerCase()) {
    throw new Error("Your wallet changed. Connect to Sepolia and retry verification.");
  }
  onProofReady();
  try {
    await writeAt(target,"resolve",room,proof.abiEncodedClearValues,proof.decryptionProof);
    return true;
  } catch (failure) {
    if (await isPending().catch(() => true)) throw failure;
    return false;
  }
}

export async function advanceOrdinaryTurn(id: bigint, turn: number, deadline: number, target: string) {
  const block = await reader.getBlock("latest");
  if (!block) throw new Error("Couldn’t check the Sepolia deadline. Try again.");
  const contract = chainContract(target);
  const [view, pending] = await Promise.all([
    contract.viewMatch(id,{blockTag:block.number}), contract.pendingJob(id,{blockTag:block.number})
  ]);
  if (Number(view.turns)!==turn || Number(view.deadline)!==deadline || view.phase<1n || view.phase>3n || pending.kind!==0n) {
    throw new Error("The room changed. Check the updated board before advancing.");
  }
  if (block.timestamp<=deadline) throw new Error("Waiting for Sepolia to confirm the turn expired. Try again in a moment.");
  return writeAt(target,"endTurn",id);
}

export function readRoom(value: string | null) {
  return value && /^[1-9]\d{0,19}$/.test(value) ? BigInt(value) : null;
}

function matchHoldings(view: {owners:Iterable<bigint>;levels:Iterable<bigint>},development=false) {
  const stored=Array.from(view.levels,Number);
  return {
    owners:Array.from(view.owners,value=>Number(value)-1),
    levels:development?stored.map(level=>level&15):stored,
    rentDevelopments:development?stored.map(level=>level>>4):null
  };
}

function verifyRoomMode(ranked:boolean,tournament:{bracket:bigint}|null) {
  if (!ranked) throw new Error("This room was not created through ranked matchmaking.");
  if (tournament?.bracket===0n) throw new Error("This room is outside the tournament bracket.");
}

function normalizeMarket(value:Record<Exclude<keyof MarketEvent,"restoredTiles">,bigint>|null):MarketEvent|null {
  if (!value?.round) return null;
  return {round:Number(value.round),district:Number(value.district),eventType:Number(value.eventType),
    valueBps:Number(value.valueBps),rentBps:Number(value.rentBps)};
}

export async function readPortfolio(id:bigint,mode:RoomMode) {
  const contract=chainContract(roomContract(mode));
  const at={blockTag:await reader.getBlockNumber()};
  const [view,ranked,tournament,market,city,world,protections,district,rentBonuses]=await Promise.all([contract.viewMatch(id,at),mode==="ranked"?contract.rankedMatches(id,at):true,
    mode==="tournament"?contract.tournamentRooms(id,at):null,marketMode(mode)?contract.viewMarket(id,at):null,cityMode(mode)?contract.cityOf(id,at):0,
    protectionMode(mode)&&!districtMode(mode)?contract.viewWorld(id,at):null,protectionMode(mode)?readProtections(id,contract,at):null,
    districtMode(mode)?readDistrictState(id,contract,at):null,
    districtBonusMode(mode)?contract.districtRentBonuses(id,at):[]]);
  verifyRoomMode(ranked,tournament);
  const activeMarket=normalizeMarket(market);
  if (activeMarket&&protections) activeMarket.restoredTiles=repairedTiles(protections,district?.forecast??normalizeMarket(world?.at(-1))??undefined,activeMarket.round);
  return {...matchHoldings(view,developmentMode(mode)),players:Array.from(view.players) as string[],phase:Number(view.phase),
    classed:propertyClassMode(mode),round:Math.floor(Number(view.turns)/4)+1,market:activeMarket,city:Number(city),rentBonuses:Array.from(rentBonuses as bigint[],Number),upgrades:activeDistricts(district?.projects??null,Number(view.turns))};
}

type Project = {sponsor:number;opensRound:number};
async function readDistrictState(id:bigint,contract:Contract,at:{blockTag:number}) {
  const ledger=new Contract(await contract.protectionLedger(at),infrastructureAbi,reader);
  const [warning,projects]=await ledger.districtState(id,at);
  return {forecast:normalizeMarket(warning),projects:Array.from(projects as {sponsor:bigint;opensRound:bigint}[],
    project=>({sponsor:Number(project.sponsor)-1,opensRound:Number(project.opensRound)}))};
}

function activeDistricts(projects:Project[]|null,turns:number) {
  const round=Math.floor(turns/4)+1;
  return projects?.flatMap((project,district)=>project.opensRound&&project.opensRound<=round?[district]:[])??[];
}

async function readProtections(id:bigint, contract:Contract, at:{blockTag:number}):Promise<Protection[]> {
  const ledger=new Contract(await contract.protectionLedger(at),protectionAbi,reader);
  const entries:Iterable<Record<keyof Protection,bigint>>=await ledger.viewProtection(id,at);
  return Array.from(entries,asset=>({coveredRound:Number(asset.coveredRound),claimedForecast:Number(asset.claimedForecast),
    repairedForecast:Number(asset.repairedForecast),readyRound:Number(asset.readyRound)}));
}

export type BundleOffer = {
  id:bigint;tiles:number[];seller:number;buyer:number;author:number;expires:number;
  status:number;previous:bigint;replacement:bigint;handle:string;
};

async function readBundles(id:bigint,contract:Contract,offset:number,at:{blockTag:number}):Promise<BundleOffer[]> {
  const offers=new Contract(await contract.bundleLedger(at),bundleAbi,reader);
  const ids:bigint[]=await offers.recentOffers(id,offset,at);
  return Promise.all(ids.map(async offerId=>{
    const offer=await offers.viewOffer(offerId,at);
    const tiles=Array.from({length:24},(_,tile)=>tile).filter(tile=>(Number(offer.bundle)&(1<<tile))!==0);
    return {id:offerId,tiles,seller:Number(offer.seller)-1,buyer:Number(offer.buyer)-1,author:Number(offer.author)-1,
      expires:Number(offer.expires),status:Number(offer.status),previous:offer.previous,replacement:offer.replacement,handle:offer.price};
  }));
}

export async function fetchRoom(id: bigint, address: string, dealPage: number | null, target = CONTRACT) {
  const contract = chainContract(target);
  const blockTag = await reader.getBlockNumber();
  const at = {blockTag};
  const [view,job,ranked,tournament,market,city,world] = await Promise.all([contract.viewMatch(id,at),contract.pendingJob(id,at),
    (target===RANKED_CONTRACT||(target===RANKED_ENTRY_CONTRACT || target===STANDING_RANKED))?contract.rankedMatches(id,at):true,(target===TOURNAMENT_CONTRACT||(target===TOURNAMENT_ENTRY_CONTRACT || target===STANDING_TOURNAMENT))?contract.tournamentRooms(id,at):null,
    target===MARKET_CONTRACT||target===CITY_CONTRACT||target===WORLD_CONTRACT||target===PROTECTED_CONTRACT||target===INFRASTRUCTURE_CONTRACT||target===TRADE_CONTRACT||(target===DISTRICT_CONTRACT||target===CLASS_CONTRACT||developmentSponsoredMatch(target))?contract.viewMarket(id,at):null,
    target===CITY_CONTRACT||target===WORLD_CONTRACT||target===PROTECTED_CONTRACT||target===INFRASTRUCTURE_CONTRACT||target===TRADE_CONTRACT||(target===DISTRICT_CONTRACT||target===CLASS_CONTRACT||developmentSponsoredMatch(target))?contract.cityOf(id,at):0,
    target===WORLD_CONTRACT||target===PROTECTED_CONTRACT?contract.viewWorld(id,at):null]);
  verifyRoomMode(ranked,tournament);
  const missedTurns=target===STANDING_RANKED || target===STANDING_TOURNAMENT
    ? Number(await contract.missedTurns(id,Number(view.turn)-1,at)) : 0;
  const phase = Number(view.phase);
  const players = Array.from(view.players) as string[];
  const seat = address ? players.findIndex(p=>p.toLowerCase()===address.toLowerCase()) : -1;
  const [auction, triedPurchase, score, ids, ownHandle, loan, protections,district,bundles,rentBonuses] = await Promise.all([
    phase===4 ? contract.viewAuction(id,at) : null,
    phase===2 ? contract.purchaseAttempted(id,at) : false,
    phase===5 ? contract.scoringProgress(id,at) : 0,
    dealPage===null || target===TRADE_CONTRACT || (target===DISTRICT_CONTRACT||target===CLASS_CONTRACT||developmentSponsoredMatch(target)) ? [] : contract.recentDeals(id,dealPage,at),
    seat<0 ? undefined : contract.viewBalance(id,seat+1,at) as Promise<string>,
    seat>=0 && (target===LENDING_CONTRACT||target===MARKET_CONTRACT||target===CITY_CONTRACT||target===WORLD_CONTRACT||target===PROTECTED_CONTRACT||target===INFRASTRUCTURE_CONTRACT||target===TRADE_CONTRACT||(target===DISTRICT_CONTRACT||target===CLASS_CONTRACT||developmentSponsoredMatch(target))) ? contract.viewLoan(id,seat+1,{...at,from:address}):null,
    target===PROTECTED_CONTRACT||target===INFRASTRUCTURE_CONTRACT||target===TRADE_CONTRACT||(target===DISTRICT_CONTRACT||target===CLASS_CONTRACT||developmentSponsoredMatch(target))?readProtections(id,contract,at):null,
    target===INFRASTRUCTURE_CONTRACT||target===TRADE_CONTRACT||(target===DISTRICT_CONTRACT||target===CLASS_CONTRACT||developmentSponsoredMatch(target))?readDistrictState(id,contract,at):null,
    target===TRADE_CONTRACT || (target===DISTRICT_CONTRACT||target===CLASS_CONTRACT||developmentSponsoredMatch(target)) ? (dealPage===null ? [] : readBundles(id,contract,dealPage,at)) : null,
    (target===DISTRICT_CONTRACT||target===CLASS_CONTRACT||developmentSponsoredMatch(target))?contract.districtRentBonuses(id,at):[]
  ]);
  const balanceHandles = players.map((_,i)=>i===seat ? ownHandle : undefined);
  const deals = await Promise.all((Array.from(ids) as bigint[]).map(async dealId => {
    const d = await contract.viewDeal(dealId,at);
    return {id:dealId,seller:Number(d.seller)-1,buyer:Number(d.buyer)-1,tile:Number(d.tile),expires:Number(d.expires),state:Number(d.state),handle:d.price as string};
  }));
  const forecasts=district ? (district.forecast?[district.forecast]:[]) : world===null ? null : Array.from(world as Iterable<Record<Exclude<keyof MarketEvent,"restoredTiles">,bigint>>,forecast=>normalizeMarket(forecast)!);
  const activeMarket=normalizeMarket(market);
  if (activeMarket&&protections) activeMarket.restoredTiles=repairedTiles(protections,forecasts?.at(-1),activeMarket.round);
  return {
    players, positions:Array.from(view.positions,Number),
    bankrupt:Array.from(view.bankrupt) as boolean[], ...matchHoldings(view,developmentSponsoredMatch(target)),
    seats:Number(view.seats), turn:Number(view.turn)-1,
    unlimited:target===SURVIVAL_CONTRACT,missedTurns,turns:Number(view.turns), winner:Number(view.winner)-1, dice:Number(view.lastDice), phase:Number(view.phase),
    deadline:Number(view.deadline), job:Number(job.kind), jobHandle:job.handle as string,
    auction:{tile:Number(auction?.tile ?? 0), mask:Number(auction?.submittedMask ?? 0), resolved:Boolean(auction?.resolved),
      winner:Number(auction?.winner ?? 0)-1, refunds:Number(auction?.refundCursor ?? 0)},
    triedPurchase:Boolean(triedPurchase), score:Number(score), deals, bundles, balanceHandles,
    loan:loan?{tile:Number(loan.collateral)-1,handle:loan.outstanding as string,status:Number(loan.status)}:null,
    tournamentId:(tournament?.bracket??0n) as bigint,classed:target===CLASS_CONTRACT||developmentSponsoredMatch(target),market:activeMarket,city:Number(city),rentBonuses:Array.from(rentBonuses as bigint[],Number),world:forecasts,protections,projects:district?.projects??null,upgrades:activeDistricts(district?.projects??null,Number(view.turns))
  };
}
export async function readTournament(requested:bigint|null,target=ACTIVE_TOURNAMENT_CONTRACT) {
  const [id,current,bracket]=await chainContract(target).viewTournament(requested??0n);
  return {
    id:id as bigint,current:current as bigint,
    entrants:Array.from(bracket.entrants) as string[],signedUp:Number(bracket.signedUp),
    rooms:Array.from(bracket.rooms) as bigint[],winners:Array.from(bracket.winners) as string[]
  };
}

const rankedDeployments = Array.from(new Set([ACTIVE_RANKED_CONTRACT,RANKED_ENTRY_CONTRACT,RANKED_CONTRACT].filter(Boolean)));

export async function readRankedQueue(address:string) {
  const queues=await Promise.all(rankedDeployments.map(async target=>{
    const [room,active,expires,waiting]=await chainContract(target).rankedQueue(address);
    const mode:RoomMode=target===STANDING_RANKED?"ranked-standing":target===RANKED_ENTRY_CONTRACT?"ranked-entry":"ranked";
    return {room:room as bigint,active:Boolean(active),expires:Number(expires),waiting:Number(waiting),target,mode};
  }));
  const current=queues.find(queue=>queue.active)??queues.find(queue=>queue.expires>0)??queues[0];
  const last=queues.find(queue=>queue.room!==0n);
  return {...current,lastRoom:last?.room??0n,lastMode:last?.mode??current.mode};
}

async function rankedEntries(target:string,blockTag:number) {
  const contract=chainContract(target);
  const [total,first] = await contract.rankedStandings(0,{blockTag});
  const entries=[...first] as {player:string;matches:bigint;wins:bigint}[];
  const size=32;
  for (let start=size;start<Number(total);start+=size*4) {
    const chunks = Math.min(4,Math.ceil((Number(total)-start)/size));
    const replies = await Promise.all(Array.from({length:chunks},(_,i)=>contract.rankedStandings(start+i*size,{blockTag})));
    entries.push(...replies.flatMap(([,records])=>[...records]));
  }
  return entries;
}

export async function readRankedLeaderboard() {
  const blockTag=await reader.getBlockNumber();
  const all=await Promise.all(rankedDeployments.map(target=>rankedEntries(target,blockTag)));
  const merged=new Map<string,{player:string;matches:bigint;wins:bigint}>();
  for (const record of all.flat()) {
    const key=record.player.toLowerCase();
    const prior=merged.get(key);
    merged.set(key,{player:record.player,matches:record.matches+(prior?.matches??0n),wins:record.wins+(prior?.wins??0n)});
  }
  const entries=[...merged.values()];
  return entries.map(({player,matches,wins})=>{
    const rate=matches===0n?0:Number(wins*10_000n/matches)/100;
    return {player,matches:Number(matches),wins:Number(wins),losses:Number(matches-wins),points:Number(wins*3n),rate};
  }).sort((a,b)=>b.points-a.points||b.rate-a.rate||a.player.toLowerCase().localeCompare(b.player.toLowerCase()));
}

export type Room = Awaited<ReturnType<typeof fetchRoom>>;
export const shortAddress = (address: string) => address.slice(0,6) + "…" + address.slice(-4);
export function describe(error: unknown) {
  const err = (error ?? {}) as { code?: string | number; shortMessage?: string; message?: string };
  if (err.code==="ACTION_REJECTED" || err.code===4001) return "You declined the wallet request.";
  if (isWalletUnauthorized(error)) return "Unlock your wallet and approve access for this site in your wallet’s connected sites, then select Connect Wallet again.";
  if (err.code===-32002) return "Open your wallet to finish the pending connection request.";
  if (err.code==="CALL_EXCEPTION") return "The contract rejected this action. The room may have advanced, or the action is unavailable.";
  if (err.code==="INSUFFICIENT_FUNDS") return "This wallet needs Sepolia ETH for gas.";
  return err.shortMessage || err.message || "Something went wrong. Try again.";
}
