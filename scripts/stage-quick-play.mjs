import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const arg=process.argv[2];
if (!arg) throw new Error("Pass an empty deployment directory.");
const destination=resolve(arg);
if (existsSync(destination)&&readdirSync(destination).length) throw new Error("Use an empty deployment directory.");
const frontend=join(root,"out");
if (!existsSync(join(frontend,"app","play","index.html"))) throw new Error("Build the Sepolia static export before staging.");
mkdirSync(destination,{recursive:true});
cpSync(frontend,join(destination,"public"),{recursive:true});
for (const relative of ["api/quick-play.js","api/quick-worker.js","api/match-action.js","api/competitive-worker.js","api/competitive-sweep.js","server/competitive-queue.mjs","server/competitive-clock.mjs","lib/match-action.mjs","lib/match-relay.abi.json","lib/ranked.abi.json","lib/tournament.abi.json","lib/lending.abi.json","lib/protection.abi.json","lib/infrastructure.abi.json","server/quick-queue.mjs","server/quick-play.mjs","lib/quick-intent.mjs","lib/bot-strategies.json","lib/mogul.abi.json","lib/market.abi.json","lib/city.abi.json","lib/bundle.abi.json","lib/development.abi.json"]) {
  const target=join(destination,relative);
  mkdirSync(dirname(target),{recursive:true});
  cpSync(join(root,relative),target);
}
const manifest=JSON.parse(readFileSync(join(root,"package.json"),"utf8"));
const lock=JSON.parse(readFileSync(join(root,"package-lock.json"),"utf8"));
const dependencies=Object.fromEntries(["ethers","@zama-fhe/relayer-sdk","@vercel/queue"].map(name=>[name,lock.packages["node_modules/"+name].version]));
const write=(name,body)=>writeFileSync(join(destination,name),JSON.stringify(body,null,2)+"\n",{flag:"wx"});
write("package.json",{name:"mogul-live-quick-play",version:"1.0.0",private:true,type:"module",engines:{node:"22.x"},dependencies,overrides:manifest.overrides});
write("vercel.json",{"$schema":"https://openapi.vercel.sh/vercel.json",framework:null,crons:[{path:"/api/competitive-sweep",schedule:"0 5 * * *"}],functions:{
  "api/quick-play.js":{maxDuration:300},
  "api/match-action.js":{maxDuration:30},
  "api/competitive-sweep.js":{maxDuration:30},
  "api/competitive-worker.js":{maxDuration:300,experimentalTriggers:[{type:"queue/v2beta",topic:"mogul-competitive-turns-v1"}]},
  "api/quick-worker.js":{maxDuration:300,experimentalTriggers:[{type:"queue/v2beta",topic:"mogul-quick-play-turns-v1"}]}
}});
console.log("Staged the public frontend and Quick Play API and turn worker.")
