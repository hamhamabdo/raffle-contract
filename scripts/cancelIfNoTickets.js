// scripts/cancelIfNoTickets.js
const { ethers } = require("hardhat");
require("dotenv").config();

async function main() {
  const RAFFLE = process.env.RAFFLE_ADDRESS;
  const ID = BigInt(process.env.RAFFLE_ID ?? "0");
  
  if (!RAFFLE) throw new Error("RAFFLE_ADDRESS required in .env");

  const abi = require("../artifacts/contracts/RaffleManager.sol/RaffleManager.json").abi;
  const signer = (await ethers.getSigners())[0];
  const r = new ethers.Contract(RAFFLE, abi, signer);

  console.log("=== CANCEL RAFFLE ===");
  console.log("Signer:", signer.address);
  console.log("Raffle ID:", ID.toString());

  try {
    // Check raffle state
    const raffleData = await r.raffles(ID);
    const ticketsSold = BigInt(raffleData[4]);
    const settled = BigInt(raffleData[6]) !== 0n;
    const endTime = BigInt(raffleData[2]);
    const nowSec = BigInt(Math.floor(Date.now() / 1000));

    console.log("\n=== RAFFLE STATE ===");
    console.log("Tickets sold:", ticketsSold.toString());
    console.log("Settled:", settled);
    console.log("End time:", endTime.toString());
    console.log("Current time:", nowSec.toString());
    console.log("Has ended:", nowSec >= endTime);

    if (settled) {
      console.log("⚠️ Already settled/cancelled.");
      return;
    }

    if (ticketsSold > 0n) {
      console.log("❌ Cannot cancel - tickets have been sold");
      console.log("Wait for raffle to end and use settle instead");
      return;
    }

    // Static call first
    try {
      await r.cancelIfNoTickets.staticCall(ID);
      console.log("Static call OK - proceeding...");
    } catch (e) {
      console.log("❌ Cancel would fail:", e.shortMessage || e.message);
      return;
    }

    const tx = await r.cancelIfNoTickets(ID);
    console.log("tx:", tx.hash);
    const rcpt = await tx.wait();
    console.log("✅ Raffle cancelled in block", rcpt.blockNumber);

  } catch (error) {
    console.error("❌ Error:", error.message);
    if (error.reason) console.error("Reason:", error.reason);
    process.exit(1);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });