// scripts/buyTickets.js
const { ethers } = require("hardhat");
require("dotenv").config();

async function main() {
  const signers = await ethers.getSigners();
  const me = signers[0];
  console.log("Buyer:", me.address);

  const RAFFLE = process.env.RAFFLE_ADDRESS;
  const POINTS = process.env.POINTS_ADDRESS;
  const ID = BigInt(process.env.RAFFLE_ID ?? "0");
  const COUNT = BigInt(process.env.BUY_COUNT ?? "1");

  if (!RAFFLE || !POINTS) {
    throw new Error("RAFFLE_ADDRESS and POINTS_ADDRESS required in .env");
  }

  // Load ABI from artifacts to avoid HH701 error
  const raffleAbi = require("../artifacts/contracts/RaffleManager.sol/RaffleManager.json").abi;
  const erc20Abi = [
    "function approve(address spender, uint256 amount) external returns (bool)",
    "function balanceOf(address a) view returns (uint256)",
    "function allowance(address owner, address spender) view returns (uint256)"
  ];

  const raffle = new ethers.Contract(RAFFLE, raffleAbi, me);
  const points = new ethers.Contract(POINTS, erc20Abi, me);

  try {
    // Get comprehensive raffle state
    const raffleData = await raffle.raffles(ID);
    const currentTickets = await raffle.walletTickets(ID, me.address);
    
    // Extract fields from tuple (based on your struct layout)
    const title = raffleData[0];
    const endTime = BigInt(raffleData[2]);
    const maxTickets = BigInt(raffleData[3]);
    const ticketsSold = BigInt(raffleData[4]);
    const ticketPrice = BigInt(raffleData[5]);
    const settled = BigInt(raffleData[6]) !== 0n;
    const prizeDeposited = Boolean(raffleData[10]);
    const walletCap = BigInt(raffleData[13]);
    
    const totalCost = ticketPrice * COUNT;
    const nowSec = BigInt(Math.floor(Date.now() / 1000));

    console.log("=== RAFFLE INFO ===");
    console.log("Title:", title);
    console.log("Current tickets owned:", currentTickets.toString());
    console.log("Wallet cap:", walletCap.toString());
    console.log("Trying to buy:", COUNT.toString());
    console.log("Would have total:", (BigInt(currentTickets) + COUNT).toString());

    // Pre-flight validation checks
    const blockers = [];

    if (settled) blockers.push("Raffle is settled/ended");
    if (!prizeDeposited) blockers.push("Prize not deposited yet");
    if (nowSec >= endTime) blockers.push("Raffle has ended");
    if (ticketsSold >= maxTickets) blockers.push("Raffle is sold out");
    if (BigInt(currentTickets) + COUNT > walletCap) {
      blockers.push(`Would exceed wallet cap! Current: ${currentTickets}, Cap: ${walletCap}, Max can buy: ${walletCap - BigInt(currentTickets)}`);
    }

    if (blockers.length > 0) {
      console.log("❌ Cannot buy tickets:");
      blockers.forEach(reason => console.log("  -", reason));
      return;
    }

    // Check balances
    const bal = await points.balanceOf(me.address);
    const allowance = await points.allowance(me.address, RAFFLE);

    console.log("\n=== PAYMENT INFO ===");
    console.log("ticketPrice:", ticketPrice.toString());
    console.log("buyCount:", COUNT.toString());
    console.log("totalCost:", totalCost.toString());
    console.log("points balance:", bal.toString());
    console.log("current allowance:", allowance.toString());

    if (bal < totalCost) {
      console.log("❌ Not enough points to buy.");
      return;
    }

    // Handle approval
    if (allowance < totalCost) {
      console.log("Approving points…");
      const tx1 = await points.approve(RAFFLE, totalCost);
      await tx1.wait();
      console.log("approve tx:", tx1.hash);
    } else {
      console.log("✅ Sufficient allowance already exists");
    }

    // Static call first to catch any revert reasons
    try {
      await raffle.buy.staticCall(ID, COUNT);
      console.log("Static call OK - proceeding with purchase...");
    } catch (e) {
      console.error("❌ Buy would fail:", e.reason || e.message);
      return;
    }

    console.log("Buying tickets…");
    const tx2 = await raffle.buy(ID, COUNT);
    await tx2.wait();
    console.log("✅ bought, tx:", tx2.hash);

    // Show final state
    const finalTickets = await raffle.walletTickets(ID, me.address);
    console.log("Final tickets owned:", finalTickets.toString());

  } catch (error) {
    console.error("❌ Error:", error.message);
    if (error.reason) console.error("Reason:", error.reason);
    process.exit(1);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });