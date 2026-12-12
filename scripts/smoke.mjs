import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const url = process.env.MOGUL_SMOKE_URL || "http://localhost:3500";
const browser = await chromium.launch({headless:true});
const errors = [];
try {
  const page = await browser.newPage({viewport:{width:1440,height:990}, reducedMotion:"reduce"});
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto(url+"/app");
  await page.getByRole("heading",{name:"Game Modes"}).waitFor();
  await page.getByRole("button",{name:/Ranked Competitive/}).click();
  await page.getByText(/Competitive matches\. This mode is planned for a future release\.|Compete in four-wallet Sepolia matches and climb the leaderboard with verified wins\./).waitFor();
  await page.getByRole("button",{name:/Classic Property/}).click();
  await page.keyboard.press("Control+k");
  await page.getByRole("textbox",{name:"Search MOGUL"}).fill("privacy");
  await page.getByRole("link",{name:"Privacy Center",exact:true}).click();
  await page.getByRole("heading",{name:"Privacy Center"}).waitFor();
  await page.getByRole("link",{name:"Play Practice"}).click();
  const roll=page.getByRole("button",{name:"Roll Dice"});
  await page.getByRole("button",{name:"Play Turn",exact:true}).click();
  await page.getByRole("timer").waitFor();
  await roll.waitFor();
  assert.equal(await page.locator("[data-tile]").count(),24);
  await page.getByRole("button",{name:"Show Balance"}).click();
  await page.getByText("M$ 3,500",{exact:true}).waitFor();

  // Use a reproducible dice sample in the browser test, with the real game reducer.
  await page.evaluate(() => {
    crypto.getRandomValues = array => {
      if (array instanceof Uint8Array && array.length===1) { array[0]=2; return array; }
      return Crypto.prototype.getRandomValues.call(crypto,array);
    };
  });
  await roll.click();
  const buy=page.getByRole("button",{name:/^Buy for/});
  await buy.click();
  await page.getByRole("button",{name:/^Develop/}).click();
  await page.getByText("Level 2 of 5",{exact:true}).waitFor();
  await page.reload();
  await page.getByText("Level 2 of 5",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Offer a Trade"}).click();
  await page.getByLabel("Asking price (M$)").fill("630");
  await page.getByRole("button",{name:"Send Offer"}).click();
  await page.getByText(/^A private deal transferred Paper Lantern Market to /).first().waitFor();

  if (process.env.MOGUL_SCREENSHOTS) {
    await page.screenshot({path:process.env.MOGUL_SCREENSHOTS+"/match.png",fullPage:true});
    await page.goto(url+"/app");
    await page.getByRole("heading",{name:"Game Modes"}).waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:process.env.MOGUL_SCREENSHOTS+"/dashboard.png",fullPage:true});
  }
  await page.goto(url+"/app/match");
  await page.getByRole("button",{name:"Restart Practice"}).click();
  await page.getByRole("button",{name:"Start Over"}).click();
  await page.evaluate(() => {
    crypto.getRandomValues = array => {
      if (array instanceof Uint8Array && array.length===1) { array[0]=2; return array; }
      return Crypto.prototype.getRandomValues.call(crypto,array);
    };
  });
  await page.getByRole("button",{name:"Play Turn",exact:true}).click();
  await page.getByRole("button",{name:"Roll Dice"}).click();
  await page.getByRole("button",{name:"Auction",exact:true}).click();
  await page.getByLabel("Your bid (M$)").fill("900");
  await page.getByRole("button",{name:"Submit Bid"}).click();
  await page.getByText("You acquired Paper Lantern Market at auction.").first().waitFor();
  const mobile = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  mobile.on("pageerror",error=>errors.push(error.message));
  await mobile.goto(url+"/app");
  await mobile.getByRole("heading",{name:"Game Modes"}).waitFor();
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
  assert.equal(await mobile.getByRole("navigation",{name:"Main navigation"}).getByRole("link",{name:"Play",exact:true}).isVisible(),true);
  if (process.env.MOGUL_SCREENSHOTS) await mobile.screenshot({path:process.env.MOGUL_SCREENSHOTS+"/mobile.png",fullPage:true});
  await mobile.goto(url+"/app/lobby");
  await mobile.getByRole("heading",{name:/Sepolia deployment needed|Create a room/}).waitFor();
  assert.deepEqual(errors,[]);
  console.log("Desktop and mobile smoke passed: dashboard, search, 24-tile board, vault, roll, purchase, development, save, sealed practice auction and private trade.");
} finally {
  await browser.close();
}
