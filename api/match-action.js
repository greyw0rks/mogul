import { setTimeout as pause } from "node:timers/promises";
import { Contract, Interface, JsonRpcProvider, Wallet, getAddress, isAddress, keccak256, verifyTypedData } from "ethers";
import { ZeroAddress } from "ethers";
import baseAbi from "../lib/mogul.abi.json" with {type:"json"};
import bundleAbi from "../lib/bundle.abi.json" with {type:"json"};
import developmentAbi from "../lib/development.abi.json" with {type:"json"};
import loanAbi from "../lib/lending.abi.json" with {type:"json"};
import protectionAbi from "../lib/protection.abi.json" with {type:"json"};
import infrastructureAbi from "../lib/infrastructure.abi.json" with {type:"json"};
import rankedAbi from "../lib/ranked.abi.json" with {type:"json"};
import tournamentAbi from "../lib/tournament.abi.json" with {type:"json"};
import relayAbi from "../lib/match-relay.abi.json" with {type:"json"};
import { matchActionDomain, matchActionTypes, matchSessionTypes, privateMatchSessionTypes, matchLifetimeTypes } from "../lib/match-action.mjs";

import { queue, topic } from "../server/quick-queue.mjs";

const provider=new JsonRpcProvider(process.env.SEPOLIA_RPC_URL||"https://ethereum-sepolia-rpc.publicnode.com",11155111,{staticNetwork:true,batchMaxCount:1});
const gameAbi=[...baseAbi,...bundleAbi,...developmentAbi,...loanAbi,...protectionAbi,...rankedAbi,...tournamentAbi];
const gameInterface=new Interface([...gameAbi,"function startAndRoll(uint256 room,uint8 turn)","function startAndRoll(uint256 room,uint32 turn)","function startQuickTurn(uint256,uint8)"]);
const ledgerInterface=new Interface([...protectionAbi,...infrastructureAbi]);
const bundleInterface=new Interface(bundleAbi);
const matchMethods=new Set(["startQuickTurn","startAndRoll","roll","buy","upgrade","develop","endTurn","openAuction","bid","requestAuction","releaseBid",
  "submitBundle","acceptBundle","revealPrivate","borrow","repayLoan","scoreNext","resolve","propose","accept","closeDeal","concedeRanked","concedeTournament","leaveRankedQueue","withdrawTournament"]);

class ActionError extends Error {
  constructor(status,message,nextNonce) {super(message);this.status=status;this.nextNonce=nextNonce;}
}

async function sponsor(request) {
  const input=typeof request==="string"?JSON.parse(request):request;
  if (!input||!isAddress(input.player)||!isAddress(input.target)
    || typeof input.input!=="string"||input.input.length>48_000||!/^0x(?:[\da-f]{2}){4,}$/i.test(input.input)
    || typeof input.nonce!=="string"||!/^\d{1,20}$/.test(input.nonce)
    || !Number.isSafeInteger(input.deadline)||typeof input.signature!=="string"||!/^0x[\da-f]{130}$/i.test(input.signature)) {
    throw new ActionError(400,"The signed match action was invalid.");
  }
  const now=Math.floor(Date.now()/1000);
  if(input.deadline<now||input.deadline>now+360) throw new ActionError(400,"The match signature expired. Please sign again.");
  const competitiveGames=[process.env.MOGUL_STANDING_TOURNAMENT_CONTRACT,process.env.MOGUL_STANDING_RANKED_CONTRACT,process.env.MOGUL_RANKED_ENTRY_CONTRACT,process.env.MOGUL_TOURNAMENT_ENTRY_CONTRACT].filter(Boolean);
  const privateSessions=[...competitiveGames,process.env.MOGUL_SURVIVAL_CONTRACT,process.env.MOGUL_QUICK_ENTRY_SESSION_CONTRACT,process.env.MOGUL_QUICK_LIFETIME_SESSION_CONTRACT,process.env.MOGUL_QUICK_PRIVATE_SESSION_CONTRACT].filter(Boolean);
  const sessions=[...privateSessions,process.env.MOGUL_QUICK_SESSION_CONTRACT].filter(Boolean);
  const active=[...sessions,process.env.MOGUL_QUICK_DEVELOPMENT_CONTRACT].filter(Boolean);
  const address=input.game
    ? active.find(candidate=>isAddress(input.game)&&getAddress(candidate)===getAddress(input.game))
    : process.env.MOGUL_QUICK_DEVELOPMENT_CONTRACT;
  const key=process.env.MOGUL_MATCH_SPONSOR_KEY;
  if(!address||!key) throw new ActionError(503,"The match relay is unavailable. No gas was charged to your wallet.");

  const player=getAddress(input.player),target=getAddress(input.target);
  const gameAddress=getAddress(address);
  const game=new Contract(gameAddress,gameAbi,provider);
  const relayAddress=await game.matchRelay();
  const message={player,target,inputHash:keccak256(input.input),nonce:input.nonce,deadline:input.deadline};
  const permit=input.session;
  const competitive=competitiveGames.includes(address);
  const registered=competitive||address===process.env.MOGUL_SURVIVAL_CONTRACT||address===process.env.MOGUL_QUICK_ENTRY_SESSION_CONTRACT;
  const operation=target===gameAddress?gameInterface.parseTransaction({data:input.input}):null;
  const cancelling=competitive && (operation?.name==="leaveRankedQueue" || operation?.name==="withdrawTournament");
  const scope=cancelling?(operation.name==="leaveRankedQueue"?0n:operation.args[0]):null;
  const lifetime=registered||address===process.env.MOGUL_QUICK_LIFETIME_SESSION_CONTRACT;
  const domain=matchActionDomain(relayAddress);
  try {
    let signer=player;
    if (registered && !permit) throw new Error();
    if (permit) {
      if (!sessions.includes(address) || !isAddress(permit.player) || getAddress(permit.player)!==player || !isAddress(permit.delegate)
        || !(cancelling?/^\d{1,20}$/:/^[1-9]\d{0,19}$/).test(permit.room) || !Number.isSafeInteger(permit.expires) || (lifetime?permit.expires!==0:permit.expires<input.deadline || permit.expires>now+28800)) throw new Error();
      signer=getAddress(permit.delegate);
      if (registered) {
        const relay=new Contract(relayAddress,relayAbi,provider);
        const registeredKey=cancelling?await game.entryDelegate(scope,player):await relay.registeredDelegate(permit.room,player);
        if (input.approval!=="0x" || signer===ZeroAddress || registeredKey!==signer) throw new Error();
      } else {
        const types=lifetime?matchLifetimeTypes:privateSessions.includes(address)?privateMatchSessionTypes:matchSessionTypes;
        if (verifyTypedData(domain,types,permit,input.approval)!==player) throw new Error();
      }
    }
    if(verifyTypedData(domain,matchActionTypes,message,input.signature)!==signer) throw new Error();
  } catch {
    throw new ActionError(403,"The seated wallet must sign this action.");
  }

  let room;
  let privateRead=false;
  let combinedTurn=null;
  if(target===gameAddress) {
    if(!operation||!matchMethods.has(operation.name)) throw new ActionError(403,"That action is not covered by the match relay.");
    privateRead=operation.name==="revealPrivate";
    if (operation.name==="startAndRoll") {
      if (!registered) throw new ActionError(403,"This room uses the original turn controls.");
      combinedTurn=Number(operation.args[1]);
    }
    if(privateRead && (!permit || !privateSessions.includes(address))) {
      throw new ActionError(403,"Approve private reveals for this match.");
    }
    if (cancelling) {
      room=scope;
    } else if (competitive && ["accept","closeDeal"].includes(operation.name)) {
      room=(await game.viewDeal(operation.args[0])).gameId;
    } else if(operation.name==="acceptBundle") {
      const ledger=new Contract(await game.bundleLedger(),bundleAbi,provider);
      room=(await ledger.viewOffer(operation.args[0])).room;
    } else room=operation.args[0];
  } else {
    const [ledger,bundles]=await Promise.all([game.protectionLedger(),game.bundleLedger()]);
    if(target===ledger) {
      const operation=ledgerInterface.parseTransaction({data:input.input});
      if(!operation||!["protectProperty","fundDistrict"].includes(operation.name)) throw new ActionError(403,"That property action is unavailable.");
      room=operation.args[0];
    } else if(target===bundles) {
      const operation=bundleInterface.parseTransaction({data:input.input});
      if(operation?.name!=="closeOffer") throw new ActionError(403,"That Deal Room action is unavailable.");
      room=(await new Contract(bundles,bundleAbi,provider).viewOffer(operation.args[0])).room;
    } else throw new ActionError(403,"This destination is outside the live match.");
  }
  if (permit && BigInt(permit.room)!==room) throw new ActionError(403,"This approval is for a different match.");
  let ordinary=false;
  if (!cancelling) {
    const [board,bots]=await Promise.all([game.viewMatch(room),game.quickMatchBots(room)]);
    ordinary=bots[0]===ZeroAddress;
    if(!board.players.includes(player)||board.phase===0n||(board.phase===6n&&(lifetime||!privateRead))) {
      throw new ActionError(403,"Connect a wallet seated in this live match.");
    }
  }
  const wallet=new Wallet(key,provider);
  const relay=new Contract(relayAddress,relayAbi,wallet);
  const nextNonce=await relay.nonces(player);
  if(nextNonce!==BigInt(input.nonce)) throw new ActionError(409,"The match signature expired or was used. Sign the action again.",String(nextNonce));
  const method=cancelling?relay.cancelEntry:permit?relay.executeSession:relay.execute;
  const action={target,input:input.input,nonce:BigInt(input.nonce),deadline:input.deadline};
  const args=cancelling?[player,action,input.signature]:permit
    ? [permit,input.approval,action,input.signature]
    : [player,target,input.input,BigInt(input.nonce),input.deadline,input.signature];
  const estimate=await method.estimateGas(...args);
  const finalRoomReserve=(address===process.env.MOGUL_STANDING_TOURNAMENT_CONTRACT||address===process.env.MOGUL_TOURNAMENT_ENTRY_CONTRACT) && ["resolve","endTurn","concedeTournament"].includes(operation?.name)?2_000_000n:0n;
  if(estimate>4_000_000n) throw new ActionError(400,"This match action exceeds the relayer transaction limit.");
  let minimumNonce=0;
  for(let attempt=0;attempt<5;attempt++){
    // Read pending directly so parallel requests do not reuse ethers' cached nonce.
    const pending=Number(await provider.send("eth_getTransactionCount",[wallet.address,"pending"]));
    const nonce=Math.max(minimumNonce,pending);
    try {
      const transaction=await method(...args,{nonce,gasLimit:estimate*120n/100n+finalRoomReserve});
      if (combinedTurn!==null || (ordinary&&!privateRead)) {
        const trigger=combinedTurn===null?"public-proof":"timeout";
        const job={room:String(room),contract:gameAddress,host:player,trigger,transaction:transaction.hash};
        if (combinedTurn!==null) Object.assign(job,{turn:combinedTurn,watchUntil:now+300,stopAt:now+2700});
        await queue.send(topic,job,{idempotencyKey:"proof:"+transaction.hash,retentionSeconds:3600}).catch(()=>{
          console.error("Automatic match proof enqueue failed");
        });
      }
      return {transaction:transaction.hash};
    } catch (failure) {
      if(attempt===4||!["NONCE_EXPIRED","REPLACEMENT_UNDERPRICED"].includes(failure?.code)) throw failure;
      if(failure.code==="REPLACEMENT_UNDERPRICED") minimumNonce=nonce+1;
      if(await relay.nonces(player)!==nextNonce) throw new ActionError(409,"The match action was already used. Refresh the board.");
      await pause(300*(attempt+1));
    }
  }
}

export default async function handler(req,res) {
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="POST") {res.setHeader("Allow","POST");return res.status(405).json({error:"Method unavailable."});}
  const origin=req.headers.origin;
  if(typeof origin!=="string" || origin!==`https://${req.headers.host}`
    && !(process.env.VERCEL_ENV!=="production"&&/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))) {
    return res.status(403).json({error:"Open the match from the MOGUL site."});
  }
  if(!String(req.headers["content-type"]).startsWith("application/json")||Number(req.headers["content-length"])>55_000) {
    return res.status(400).json({error:"The signed match action was invalid."});
  }
  try {return res.status(202).json(await sponsor(req.body));}
  catch(failure){
    if(failure instanceof ActionError)return res.status(failure.status).json({error:failure.message,nextNonce:failure.nextNonce});
    if(failure?.code==="CALL_EXCEPTION")return res.status(409).json({error:"The room changed or rejected the move. Refresh before retrying."});
    console.error("Sponsored game action pending",String(failure?.code||failure?.name||"Error").slice(0,45));
    return res.status(503).json({error:"The match relay did not submit the action. Try again in a moment."});
  }
}
