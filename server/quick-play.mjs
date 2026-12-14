import { Interface, Contract, JsonRpcProvider, Wallet, getAddress, hexlify, isAddress, parseEther, verifyMessage, verifyTypedData } from "ethers";
import { createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk/node";
import { matchActionDomain, matchSessionTypes, privateMatchSessionTypes, matchLifetimeTypes } from "../lib/match-action.mjs";
import { quickIntent } from "../lib/quick-intent.mjs";
import abi from "../lib/mogul.abi.json" with { type: "json" };
import cityAbi from "../lib/city.abi.json" with { type: "json" };
import marketAbi from "../lib/market.abi.json" with { type: "json" };
import bundleAbi from "../lib/bundle.abi.json" with { type: "json" };
import matchRelayAbi from "../lib/match-relay.abi.json" with { type: "json" };
import developmentAbi from "../lib/development.abi.json" with { type: "json" };
import rankedAbi from "../lib/ranked.abi.json" with { type: "json" };
import tournamentAbi from "../lib/tournament.abi.json" with { type: "json" };
import { competitiveTurnAction, scanRoomPage } from "./competitive-clock.mjs";
import profiles from "../lib/bot-strategies.json" with { type: "json" };

const legacyAddress = "0xFb4eE5Af42D03A8c419c34C1bBc72f5e6AA53A13";
const rpc = "https://ethereum-sepolia-rpc.publicnode.com";
const chain = { name: "sepolia", chainId: 11155111 };
const provider = new JsonRpcProvider(rpc, chain, { staticNetwork: true });
const roles = [
  { id:"victor", name:"Victor Sterling", style:"Aggressive investor" },
  { id:"victoria", name:"Victoria Chase", style:"Conservative banker" },
  { id:"adrian", name:"Adrian Blackwood", style:"Auction specialist" }
];
const auctionMax = 300n;
const intentMax = 2 * 60 * 60;
const minimumGas = parseEther("0.00005");
const blocked = new Set([0, 5, 9, 13, 17, 21]);
const price = tile => blocked.has(tile) ? 0 : 300 + 55 * tile;
const limit = 3_000_000n;
let relayer;
let roster;
let sponsor;

class QuickError extends Error {
  constructor(status,message) {
    super(message);
    this.status=status;
  }
}
function bots() {
  if (roster) return roster;
  const raw = process.env.MOGUL_QUICK_PLAY_KEYS;
  if (!raw) throw new QuickError(503,"Quick Play is being configured.");
  try {
    const keys = JSON.parse(raw);
    if (!Array.isArray(keys) || keys.length !== 3) throw new Error("Incorrect bot count");
    const next = keys.map((key,index) => ({ ...roles[index], wallet:new Wallet(key,provider) }));
    if (new Set(next.map(bot=>bot.wallet.address)).size!==3) throw new Error("Duplicate bot wallet");
    roster=next;
    return roster;
  } catch {
    throw new QuickError(503,"Bot signers are unavailable.");
  }
}
function competitiveSponsor() {
  if (!process.env.MOGUL_MATCH_SPONSOR_KEY) throw new QuickError(503,"The competitive sponsor is unavailable.");
  sponsor ??= {name:"MOGUL's competitive sponsor",wallet:new Wallet(process.env.MOGUL_MATCH_SPONSOR_KEY,provider)};
  return sponsor;
}
function getRelayer() {
  relayer ??= createInstance({...SepoliaConfig,network:rpc}).catch(error=>{
    relayer=undefined;
    throw error;
  });
  return relayer;
}
function viewBots(team) {
  return team.map(({id,name,style,wallet})=>({id,name,style,address:wallet.address}));
}

function service(address,queued,timed=false,lending=false,market=false,cities=false,world=false,protection=false,infrastructure=false,bundles=false,districtBonuses=false,propertyClasses=false,developmentPaths=false,sessionKeys=false) {
  const tournament=[process.env.MOGUL_STANDING_TOURNAMENT_CONTRACT,process.env.MOGUL_TOURNAMENT_ENTRY_CONTRACT].some(target=>target?.toLowerCase()===address.toLowerCase());
  const survival=address.toLowerCase()===process.env.MOGUL_SURVIVAL_CONTRACT?.toLowerCase();
  const competitive=tournament||address.toLowerCase()===process.env.MOGUL_STANDING_RANKED_CONTRACT?.toLowerCase()||address.toLowerCase()===process.env.MOGUL_RANKED_ENTRY_CONTRACT?.toLowerCase();
  const game=new Contract(address,competitive?[...abi,...developmentAbi,...(tournament?tournamentAbi:rankedAbi)]:developmentPaths?[...abi,...marketAbi,...cityAbi,...bundleAbi,...developmentAbi]:bundles?[...abi,...marketAbi,...cityAbi,...bundleAbi]:cities?[...abi,...marketAbi,...cityAbi]:market?[...abi,...marketAbi]:abi,provider);
  const locks=new Set();
  const registered=survival||address===process.env.MOGUL_QUICK_ENTRY_SESSION_CONTRACT;
  const lifetime=registered||address===process.env.MOGUL_QUICK_LIFETIME_SESSION_CONTRACT;
  async function requireIntent(input,origin,now) {
    if (!input || typeof input !== "object" || typeof input.room !== "string" || !/^[1-9]\d{0,18}$/.test(input.room) ||
        typeof input.signature !== "string" || !/^0x[0-9a-f]{130}$/i.test(input.signature) ||
        typeof input.address !== "string" || !isAddress(input.address) ||
        !Number.isSafeInteger(input.expires) ||
        (sessionKeys ? !isAddress(input.delegate)||(lifetime?input.expires!==0:input.expires<=now||input.expires>now+28800) : queued ? input.expires!==0 : input.expires<=now || input.expires>now+intentMax+120)) {
      throw new QuickError(400,"Authorize this room with your Sepolia wallet.");
    }
    const host=getAddress(input.address);
    const message=quickIntent({origin, contract:address, address:host, room:input.room,expires:input.expires});
    let signer;
    let expected=host;
    try {
      if (registered) {
        const relay=new Contract(await game.matchRelay(),matchRelayAbi,provider);
        expected=getAddress(input.delegate);
        if (await relay.registeredDelegate(input.room,host)!==expected) throw new Error();
        signer=verifyMessage(message,input.signature);
      } else {
        signer=sessionKeys
          ?verifyTypedData(matchActionDomain(await game.matchRelay()),lifetime?matchLifetimeTypes:address===process.env.MOGUL_QUICK_PRIVATE_SESSION_CONTRACT?privateMatchSessionTypes:matchSessionTypes,
            {player:host,delegate:input.delegate,room:input.room,expires:input.expires},input.signature)
          :verifyMessage(message,input.signature);
      }
    } catch {}
    if (signer!==expected) throw new QuickError(403,"The connected wallet did not authorize this room.");
    return {room:BigInt(input.room),host};
  }
  async function availableBots() {
    const team=bots();
    const sponsorKey=developmentPaths?process.env.MOGUL_MATCH_SPONSOR_KEY:null;
    const [balances,sponsorBalance]=await Promise.all([
      Promise.all(team.map(bot=>provider.getBalance(bot.wallet.address))),
      sponsorKey?provider.getBalance(new Wallet(sponsorKey).address):0n
    ]);
    return { bots:viewBots(team), waitingTurns:queued, timedTurns:timed, lending, market, cities, world, protection, infrastructure, bundles, districtBonuses, propertyClasses, developmentPaths, sessionKeys, available:balances.every(balance=>balance>=minimumGas)&&(!developmentPaths||sponsorBalance>=minimumGas), chainId:chain.chainId, contract:address };
  }

  async function broadcast(bot,method,args) {
    const {wallet}=bot;
    const [latest,pending,fees,balance]=await Promise.all([
      provider.getTransactionCount(wallet.address,"latest"),provider.getTransactionCount(wallet.address,"pending"),
      provider.getFeeData(),provider.getBalance(wallet.address)
    ]);
    if (pending!==latest) return null;
    if (balance<minimumGas) throw new QuickError(409,`${bot.name} needs Sepolia gas.`);
    const fee=fees.maxFeePerGas;
    if (fee===null || fees.maxPriorityFeePerGas===null) throw new QuickError(503,"Sepolia gas quotes are unavailable.");
    const data=game.interface.encodeFunctionData(method,args);
    const tx={from:wallet.address,to:address,data};
    const estimate=await provider.estimateGas(tx);
    const reserve=tournament && (method==="endTurn"||method==="resolve") ? 2_000_000n : lending&&method==="resolve" ? 300_000n : 0n;
    const gasLimit=estimate*115n/100n+reserve;
    if (gasLimit>(tournament?5_000_000n:limit) || balance<gasLimit*fee) throw new QuickError(409,`${bot.name} cannot cover this Sepolia transaction.`);
    try {
      const raw=await wallet.signTransaction({
        chainId:chain.chainId,type:2,to:address,data,nonce:latest,gasLimit,
        maxFeePerGas:fee,maxPriorityFeePerGas:fees.maxPriorityFeePerGas
      });
      const submitted=await provider.broadcastTransaction(raw);
      return submitted.hash;
    } catch(error) {
      if (["NONCE_EXPIRED","REPLACEMENT_UNDERPRICED","TRANSACTION_REPLACED"].includes(error?.code) ||
          /already known|already imported/i.test(error?.shortMessage||"")) return null;
      throw error;
    }
  }
  async function openForBot(handle,bot,head) {
    const sdk=await getRelayer();
    const keys=sdk.generateKeypair();
    const start=head.timestamp-60;
    const typed=sdk.createEIP712(keys.publicKey,[address],start,1);
    const signature=await bot.wallet.signTypedData(typed.domain,{UserDecryptRequestVerification:typed.types.UserDecryptRequestVerification},typed.message);
    const result=await sdk.userDecrypt([{handle,contractAddress:address}],keys.privateKey,keys.publicKey,
      signature,[address],bot.wallet.address,start,1);
    if (typeof result[handle]!=="bigint") throw new Error("Bot balance unavailable");
    return Number(result[handle]);
  }
  async function openOwn(room,seat,bot,head) {
    return openForBot(await game.viewBalance(room,seat),bot,head);
  }
  async function quote(room,tile,level) {
    if (!market) {
      const value=price(tile);
      return {price:value,value:value+Math.floor(value/2)*level,rent:Math.floor(value/5)*(level+1)};
    }
    const [cost,value,rent]=await game.quoteProperty(room,tile);
    return {price:Number(cost),value:Number(value),rent:Number(rent)};
  }
  async function tradeOffer(room,view,seat,bot,head,profile) {
    const ledger=bundles?new Contract(await game.bundleLedger(),bundleAbi,provider):null;
    const ids=ledger?await ledger.recentOffers(room,0):await game.recentDeals(room,0);
    if (!ids.length) return null;
    const offers=await Promise.all(ids.map(id=>ledger?ledger.viewOffer(id):game.viewDeal(id)));
    for (const [index,deal] of offers.entries()) {
      if ((ledger?deal.status:deal.state)!==1n || Number(deal.buyer)!==seat ||
        deal.seller!==1n || (ledger&&deal.author!==deal.seller) || deal.expires<=BigInt(head.timestamp)) continue;
      const tiles=ledger?Array.from({length:24},(_,tile)=>tile).filter(tile=>(Number(deal.bundle)&(1<<tile))!==0):[Number(deal.tile)];
      if (!tiles.length||tiles.some(tile=>view.owners[tile]!==deal.seller)) continue;
      const [asking,cash,properties]=await Promise.all([openForBot(deal.price,bot,head),openOwn(room,seat,bot,head),
        Promise.all(tiles.map(tile=>quote(room,tile,Number(view.levels[tile]))))]);
      const value=properties.reduce((total,property)=>total+property.value,0);
      const cashReserve=Math.max(...tiles.map(tile=>reserve(view,seat,tile,profile)));
      if (asking>0&&asking<=Math.min(value*profile.tradeRatio,cash-cashReserve)) return ids[index];
    }
    return null;
  }
  function reserve(view,seat,tile,profile) {
    const owned=view.owners.reduce((count,owner,id)=>count+(id!==tile&&Number(owner)===seat&&Math.floor(id/6)===Math.floor(tile/6)?1:0),0);
    return Math.max(200,profile.reserve-profile.district*owned);
  }
  async function takeTurn(room,view,bot,head) {
    const phase=Number(view.phase);
    const seat=Number(view.turn);
    const tile=Number(view.positions[seat-1]);
    const label=bot.name;
    const run=(action,args,message)=>broadcast(bot,action,args).then(transaction=>({state:"bot",message,transactions:transaction?[transaction]:[]}));
    if (BigInt(head.timestamp)>view.deadline) return run("endTurn",[room],`${label} advanced the expired turn.`);
    if (phase===1) return run("roll",[room],`${label} is rolling the dice.`);
    const profile=profiles[bot.id];
    if (phase===2 && !await game.purchaseAttempted(room)) {
      const [cash,property]=await Promise.all([openOwn(room,seat,bot,head),quote(room,tile,0)]);
      if (cash-property.price>=reserve(view,seat,tile,profile)) return run("buy",[room],`${label} is acquiring a property.`);
    }
    if (phase===3) {
      const offer=await tradeOffer(room,view,seat,bot,head,profile);
      if (offer!==null) return run(bundles?"acceptBundle":"accept",[offer],`${label} is accepting your private offer.`);
    }
    if (phase===3 && Number(view.owners[tile])===seat && view.levels[tile]===0n) {
      const basePrice=cities?Number(await game.basePriceForRoom(room,tile)):price(tile);
      const cost=Math.floor(basePrice/2);
      const planningHorizon=survival?7:8-Math.floor(Number(view.turns)/4)-1;
      const property=await quote(room,tile,0);
      const rentalReturn=property.rent*planningHorizon*profile.development;
      if (rentalReturn>=cost || (developmentPaths&&property.value*.75>=cost)) {
        const cash=await openOwn(room,seat,bot,head);
        if (cash-cost>=reserve(view,seat,tile,profile)) {
          return developmentPaths
            ? run("develop",[room,tile,rentalReturn>=property.value],`${label} is developing a property.`)
            : run("upgrade",[room,tile],`${label} is developing a property.`);
        }
      }
    }
    return run("endTurn",[room],`${label} is ending the turn.`);
  }
  async function runAuction(room,view,team,head) {
    const a=await game.viewAuction(room);
    const tile=Number(a.tile);
    const elapsed=BigInt(head.timestamp)>view.deadline;
    if (a.resolved || elapsed || view.bankrupt.every((out,i)=>out||(Number(a.submittedMask)&(1<<i)))) {
      const hash=await broadcast(team[0],a.resolved?"releaseBid":"requestAuction",[room]);
      return {state:"auction",message:a.resolved?"Releasing bid escrow.":"Requesting the sealed auction result.",transactions:hash?[hash]:[]};
    }
    // Each request prepares one still-eligible bot bid. Separate wallet nonces and
    // the on-chain bid mask protect retries while the proof is being computed.
    const seat=view.players.findIndex((player,i)=>i>0&&!view.bankrupt[i]&&!(Number(a.submittedMask)&(1<<i))&&team.some(bot=>bot.wallet.address===player))+1;
    if (!seat) return {state:"human",message:"Place your sealed bid or pass."};
    if (view.deadline-BigInt(head.timestamp)>auctionMax) throw new Error("Unexpected auction deadline");
    const bot=team.find(entry=>entry.wallet.address===view.players[seat-1]);
    const profile=profiles[bot.id];
    const [cash,property]=await Promise.all([openOwn(room,seat,bot,head),quote(room,tile,0)]);
    const cap=Math.min(cash-reserve(view,seat,tile,profile),Math.floor(property.price*profile.auctionRatio));
    const amount=cap>=Math.floor(property.price/2)?cap:0;
    const input=(await getRelayer()).createEncryptedInput(address,bot.wallet.address);
    input.add32(amount);
    const sealed=await input.encrypt();
    const current=await provider.getBlock("latest");
    if (!current || BigInt(current.timestamp)>view.deadline) return {state:"auction",message:"The auction window closed. Settling submitted bids."};
    const hash=await broadcast(bot,"bid",[room,hexlify(sealed.handles[0]),hexlify(sealed.inputProof)]);
    return {state:"auction",message:`${bot.name} is placing a sealed bid.`,transactions:hash?[hash]:[]};
  }

  async function settleProof(room,job,signer) {
    const proof=await (await getRelayer()).publicDecrypt([job.handle]);
    const hash=await broadcast(signer,"resolve",[room,proof.abiEncodedClearValues,proof.decryptionProof]);
    return {state:"proof",message:"Verifying the Zama result on Sepolia.",transactions:hash?[hash]:[]};
  }

  async function advance(room,host,team) {
    const [view,head]=await Promise.all([
      game.viewMatch(room).catch(()=>null),provider.getBlock("latest")
    ]);
    if (!view) throw new QuickError(404,"Sepolia room not found.");
    if (!head || view.players[0]!==host || team.some(bot=>bot.wallet.address===host)) throw new QuickError(403,"Only the human room host can start Quick Play.");
    if (queued) {
      const assigned=await game.quickMatchBots(room);
      if (assigned.some((wallet,i)=>wallet!==team[i].wallet.address)) throw new QuickError(403,"This room does not reserve the managed bot seats.");
    }
    const members=view.players.slice(1,Number(view.seats));
    if (members.some(player=>!team.some(bot=>bot.wallet.address===player))) {
      throw new QuickError(409,"A human joined this room. Use the normal multiplayer lobby or create a new Quick Play room.");
    }
    if (view.phase===6n) return {state:"complete",message:"The Sepolia match is complete."};
    if (view.phase===0n) {
      const missing=team.filter(bot=>!members.includes(bot.wallet.address));
      const receipts=await Promise.all(missing.map(bot=>broadcast(bot,"joinMatch",[room])));
      return {state:"joining",message:"Confirming the three bot seats on Sepolia.",transactions:receipts.filter(Boolean)};
    }
    const job=await game.pendingJob(room);
    if (job.kind!==0n) return settleProof(room,job,team[0]);
    if (view.phase===5n) {
      const hash=await broadcast(team[0],"scoreNext",[room]);
      return {state:"scoring",message:"Scoring the match on Sepolia.",transactions:hash?[hash]:[]};
    }
    if (view.phase===4n) return runAuction(room,view,team,head);
    const active=team.find(bot=>bot.wallet.address===view.players[Number(view.turn)-1]);
    return active ? takeTurn(room,view,active,head) : {state:"human",message:"Your turn."};
  }

  async function quickStep(input,origin) {
    const team=bots();
    const {room,host}=await requireIntent(input,origin,Math.floor(Date.now()/1000));
    const key=String(room);
    if (locks.has(key)) return {state:"working",message:"Waiting for the current bot action."};
    locks.add(key);
    try {
      const result=await advance(room,host,team);
      return { ...result,bots:viewBots(team) };
    } finally {
      locks.delete(key);
    }
  }
  async function prepareJob(input,origin) {
    const now=Math.floor(Date.now()/1000);
    const {room,host}=await requireIntent(input,origin,now);
    const {trigger,turn}=input;
    const start=trigger==="start";
    if (!["start","end","proof","auction","bid",...(timed?["timeout"]:[])].includes(trigger) || !Number.isInteger(turn) || turn<0 || turn>0xffffffff) {
      throw new QuickError(400,"Invalid Quick Play handoff.");
    }
    const team=bots();
    const [view,assigned]=await Promise.all([game.viewMatch(room).catch(()=>null),game.quickMatchBots(room).catch(()=>null)]);
    if (!view || !assigned || view.players[0]!==host || assigned.some((wallet,i)=>wallet!==team[i].wallet.address)) {
      throw new QuickError(403,"This wallet does not own a reserved Quick Play room.");
    }
    if (view.phase===6n || (!start && (Number(view.turns)!==turn || view.turn!==1n))) {
      throw new QuickError(409,"The game has already advanced. Refresh the room state.");
    }
    return {room:String(room),host,trigger,turn,contract:address,watchUntil:now+300,stopAt:now+2700};
  }
  async function competitiveRoom(room, blockTag) {
    const at={blockTag};
    const member=tournament?(await game.tournamentRooms(room,at)).bracket!==0n:await game.rankedMatches(room,at);
    return member ? game.viewMatch(room,at) : null;
  }

  async function scanCompetitiveRooms(cursor, schedule) {
    const head=await provider.getBlock("latest");
    if (!head) throw new Error("Sepolia head unavailable.");
    const blockTag=head.number-2;
    const last=await game.matchCount({blockTag});
    if (last+1n<cursor) return 1n;
    return scanRoomPage(cursor,last,async room=>{
      const view=await competitiveRoom(room,blockTag);
      if (!view || view.phase===6n) return null;
      const pending=await game.pendingJob(room,{blockTag});
      return {view,proofPending:pending.kind!==0n};
    },schedule);
  }

  async function runCompetitiveTurn(job) {
    const room=BigInt(job.room);
    const head=await provider.getBlock("latest");
    if (!head) throw new Error("Sepolia head unavailable.");
    const at={blockTag:head.number};
    const view=await competitiveRoom(room,at.blockTag);
    if (!view || view.phase===6n || view.turns!==BigInt(job.turn)) return "done";
    const [pending,auction]=await Promise.all([
      game.pendingJob(room,at),view.phase===4n?game.viewAuction(room,at):null
    ]);
    const method=competitiveTurnAction(view,pending,auction,head.timestamp);
    if (!method) return job.deadline===String(view.deadline) ? "wait" : "done";

    const signer=competitiveSponsor();
    if (view.players.includes(signer.wallet.address)) throw new QuickError(503,"The competitive sponsor must be separate from the players.");
    const hash=method==="resolve"
      ? (await settleProof(room,pending,signer)).transactions[0]
      : await broadcast(signer,method,[room]);
    if (hash) console.info("Competitive worker submitted",job.mode,job.room,job.turn,method,hash);
    // Confirm the new on-chain state before attempting another action.
    return "wait";
  }

  async function runJob(job) {
    const room=BigInt(job.room);
    if (job.trigger==="public-proof") {
      const receipt=await provider.getTransactionReceipt(job.transaction);
      if(!receipt) return "wait";
      if(receipt.status!==1 || receipt.to?.toLowerCase()!==(await game.matchRelay()).toLowerCase()) return "done";
      const head=await provider.getBlock("latest");
      if(!head||head.number<receipt.blockNumber) return "wait";
      const pending=await game.pendingJob(room,{blockTag:head.number});
      if (competitive) {
        const view=await game.viewMatch(room,{blockTag:head.number});
        if (view.phase===6n) return "done";
        const signer=competitiveSponsor();
        if (view.players.includes(signer.wallet.address)) return "done";
        if (pending.kind!==0n) {
          await settleProof(room,pending,signer);
          return "wait";
        }
        if (view.phase===5n) {
          await broadcast(signer,"scoreNext",[room]);
          return "wait";
        }
        return "done";
      }
      const request=receipt.logs.find(log=>log.address===address&&log.topics[0]===game.interface.getEvent("ProofRequested").topicHash);
      if(!request) return "done";
      const event=game.interface.parseLog(request);
      if(event.args.gameId!==room) return "done";
      const landingPayment=registered && event.args.kind===1n && pending.kind===3n;
      if(pending.kind===0n || (pending.handle!==event.args.handle&&!landingPayment)) return "done";
      await settleProof(room,pending,bots()[0]);
      return "wait";
    }
    const team=bots();
    if (job.trigger==="timeout" && job.transaction) {
      const receipt=await provider.getTransactionReceipt(job.transaction);
      if (!receipt) return "wait";
      if (receipt.status!==1 || receipt.to?.toLowerCase()!==(await game.matchRelay()).toLowerCase()) return "done";
      const events=survival?game.interface:new Interface(["event QuickTurnActivated(uint256 indexed gameId,uint8 indexed turns,uint64 deadline)"]);
      const topic=events.getEvent("QuickTurnActivated").topicHash;
      const activation=receipt.logs.find(log=>log.address===address&&log.topics[0]===topic);
      if (!activation) return "done";
      const event=events.parseLog(activation);
      if (event.args.gameId!==room || Number(event.args.turns)!==job.turn) return "done";
    }
    const view=await game.viewMatch(room);
    if (view.phase===6n || Math.floor(Date.now()/1000)>=job.stopAt) return "done";
    const human=view.turn===1n;
    const turn=Number(view.turns);
    const now=Math.floor(Date.now()/1000);
    if (job.trigger==="timeout") {
      if (!timed) return "done";
      if (human && turn===job.turn && view.phase<5n) {
        if (view.deadline===(1n<<64n)-1n) return now<job.watchUntil?"wait":"done";
        const pending=await game.pendingJob(room);
        // This job is scheduled before the turn starts. It can settle a proof even
        // when the separate action handoff was lost or the player closed the tab.
        if (pending.kind!==0n) {
          await settleProof(room,pending,team[0]);
          return "continue";
        }
        const head=await provider.getBlock("latest");
        if (!head || BigInt(head.timestamp)<=view.deadline) return "wait";
        if (view.phase<4n) {
          await broadcast(team[0],"endTurn",[room]);
          return "continue";
        }
      }
      if (human && turn>=job.turn+4 && view.phase<5n) return "done";
    } else if (job.trigger==="end") {
      if (turn===job.turn && human) return now<job.watchUntil?"wait":"done";
      if (turn>=job.turn+4 && human) return "done";
    } else if (job.trigger!=="start") {
      if (turn!==job.turn) return "done";
      const pending=await game.pendingJob(room);
      if (job.trigger==="proof" && pending.kind===0n && !job.observed) return now<job.watchUntil?"wait":"done";
      if (job.trigger==="auction" && view.phase!==4n && !job.observed) return now<job.watchUntil?"wait":"done";
      if (job.trigger==="bid" && view.phase===4n && pending.kind===0n) {
        const auction=await game.viewAuction(room);
        if ((Number(auction.submittedMask)&1)===0 && !auction.resolved && !job.observed) return now<job.watchUntil?"wait":"done";
      }
    }
    const result=await advance(room,job.host,team);
    return result.state==="human" || result.state==="complete" ? "done" : "continue";
  }
  return {availableBots,quickStep,prepareJob,runJob,scanCompetitiveRooms,runCompetitiveTurn};
}

const legacy=service(legacyAddress,false);
function configuredService(name,timed,loans=false,market=false,cities=false,world=false,protection=false,infrastructure=false,bundles=false,districtBonuses=false,propertyClasses=false,developmentPaths=false,sessionKeys=false) {
  const address=process.env[name];
  return address&&isAddress(address)?{address:getAddress(address),game:service(getAddress(address),true,timed,loans,market,cities,world,protection,infrastructure,bundles,districtBonuses,propertyClasses,developmentPaths,sessionKeys)}:null;
}
const durable=configuredService("MOGUL_QUICK_WAIT_CONTRACT",false);
const timed=configuredService("MOGUL_QUICK_TIMED_CONTRACT",true);
const lending=configuredService("MOGUL_QUICK_LENDING_CONTRACT",true,true);
const standingRanked=configuredService("MOGUL_STANDING_RANKED_CONTRACT",false);
const standingTournament=configuredService("MOGUL_STANDING_TOURNAMENT_CONTRACT",false);
const survivalRooms=configuredService("MOGUL_SURVIVAL_CONTRACT",true,true,true,true,true,true,true,true,true,true,true,true);
const rankedEntry=configuredService("MOGUL_RANKED_ENTRY_CONTRACT",false);
const tournamentEntry=configuredService("MOGUL_TOURNAMENT_ENTRY_CONTRACT",false);
const entrySessions=configuredService("MOGUL_QUICK_ENTRY_SESSION_CONTRACT",true,true,true,true,true,true,true,true,true,true,true,true);
const lifetimeSessions=configuredService("MOGUL_QUICK_LIFETIME_SESSION_CONTRACT",true,true,true,true,true,true,true,true,true,true,true,true);
const privateSessions=configuredService("MOGUL_QUICK_PRIVATE_SESSION_CONTRACT",true,true,true,true,true,true,true,true,true,true,true,true);
const sessions=configuredService("MOGUL_QUICK_SESSION_CONTRACT",true,true,true,true,true,true,true,true,true,true,true,true);
const development=configuredService("MOGUL_QUICK_DEVELOPMENT_CONTRACT",true,true,true,true,true,true,true,true,true,true,true);
const classes=configuredService("MOGUL_QUICK_CLASS_CONTRACT",true,true,true,true,true,true,true,true,true,true);
const district=configuredService("MOGUL_QUICK_DISTRICT_CONTRACT",true,true,true,true,true,true,true,true,true);
const bundles=configuredService("MOGUL_QUICK_TRADE_CONTRACT",true,true,true,true,true,true,true,true);
const infrastructure=configuredService("MOGUL_QUICK_INFRASTRUCTURE_CONTRACT",true,true,true,true,true,true,true);
const protectedWorld=configuredService("MOGUL_QUICK_PROTECTED_CONTRACT",true,true,true,true,true,true);
const world=configuredService("MOGUL_QUICK_WORLD_CONTRACT",true,true,true,true,true);
const cities=configuredService("MOGUL_QUICK_CITY_CONTRACT",true,true,true,true);
const market=configuredService("MOGUL_QUICK_MARKET_CONTRACT",true,true,true);

function quickService(address) {
  if (!address) return durable?.game;
  return [standingRanked,standingTournament,survivalRooms,rankedEntry,tournamentEntry,entrySessions,lifetimeSessions,privateSessions,sessions,development,classes,district,bundles,infrastructure,protectedWorld,world,cities,market,lending,timed,durable].find(entry=>entry?.address.toLowerCase()===String(address).toLowerCase())?.game;
}

export const availableBots=()=>(survivalRooms?.game??entrySessions?.game??lifetimeSessions?.game??privateSessions?.game??sessions?.game??development?.game??classes?.game??district?.game??bundles?.game??infrastructure?.game??protectedWorld?.game??world?.game??cities?.game??market?.game??lending?.game??timed?.game??durable?.game??legacy).availableBots();
export const quickStep=(input,origin)=>legacy.quickStep(input,origin);
export function prepareJob(input,origin) {
  const game=quickService(input?.contract);
  if (!game) throw new QuickError(503,"Background Quick Play is unavailable.");
  return game.prepareJob(input,origin);
}
export function runJob(job) {
  const game=quickService(job.contract);
  if (!game) throw new QuickError(503,"Background Quick Play is unavailable.");
  return game.runJob(job);
}
export { QuickError };


export const competitiveGames=Object.fromEntries(Object.entries({ranked:rankedEntry,tournament:tournamentEntry,standingRanked,standingTournament}).filter(([,entry])=>entry));
