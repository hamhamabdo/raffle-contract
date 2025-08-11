// scripts/raffleInfo.js
const { ethers } = require("hardhat");
require("dotenv").config();

async function main() {
  const RAFFLE = process.env.RAFFLE_ADDRESS;
  const ID = BigInt(process.env.RAFFLE_ID ?? "0");
  
  if (!RAFFLE) throw new Error("RAFFLE_ADDRESS required in .env");

  const abi = require("../artifacts/contracts/RaffleManager.sol/RaffleManager.json").abi;
  const r = new ethers.Contract(RAFFLE, abi, (await ethers.getSigners())[0]);

  console.log("=== RAFFLE INFO ===");
  console.log("Contract:", RAFFLE);
  console.log("Raffle ID:", ID.toString());

  try {
    // Basic contract info
    try {
      const owner = await r.owner();
      const nextId = await r.nextRaffleId();
      console.log("\n=== CONTRACT INFO ===");
      console.log("Owner:", owner);
      console.log("Next raffle ID:", nextId.toString());
    } catch (e) {
      console.log("Could not get contract info");
    }

    // Specific raffle info
    const raffleData = await r.raffles(ID);
    
    console.log("\n=== RAFFLE DATA ===");
    console.log("Title:", raffleData[0]);
    console.log("Image:", raffleData[1] || "(none)");
    console.log("End time:", BigInt(raffleData[2]).toString());
    console.log("Max tickets:", BigInt(raffleData[3]).toString());
    console.log("Tickets sold:", BigInt(raffleData[4]).toString());
    console.log("Ticket price:", BigInt(raffleData[5]).toString());
    console.log("Settled:", BigInt(raffleData[6]) !== 0n);
    console.log("Prize token:", raffleData[7]);
    console.log("Prize token ID:", BigInt(raffleData[8]).toString());
    console.log("Prize type:", BigInt(raffleData[9]).toString());
    console.log("Prize deposited:", Boolean(raffleData[10]));
    console.log("Prize claimed:", Boolean(raffleData[11]));
    console.log("Winner:", raffleData[12]);
    console.log("Wallet cap:", BigInt(raffleData[13]).toString());

    // Try raffleBasic view
    try {
      const basic = await r.raffleBasic(ID);
      console.log("\n=== RAFFLE BASIC VIEW ===");
      console.log("raffleBasic result:", basic);
    } catch (e) {
      console.log("\nraffleBasic view not available");
    }

  } catch (error) {
    console.error("❌ Error:", error.message);
    if (error.reason) console.error("Reason:", error.reason);
    process.exit(1);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });