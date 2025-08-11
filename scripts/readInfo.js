// scripts/readInfo.js - UPDATED
const { ethers } = require("hardhat");
require("dotenv").config();

async function main() {
  const raffleAddress = process.env.RAFFLE_ADDRESS;
  if (!raffleAddress) throw new Error("RAFFLE_ADDRESS required in .env");

  const abi = require("../artifacts/contracts/RaffleManager.sol/RaffleManager.json").abi;
  const R = new ethers.Contract(raffleAddress, abi, (await ethers.getSigners())[0]);

  console.log("RaffleManager:", raffleAddress);
  console.log("Owner:", await R.owner());

  const next = await R.nextRaffleId();
  console.log("nextRaffleId:", next.toString());

  const id = process.env.RAFFLE_ID ? BigInt(process.env.RAFFLE_ID) : (next > 0n ? next - 1n : 0n);
  
  if (id >= 0n && next > 0n) {
    try {
      const raffleData = await R.raffles(id);
      console.log(`\nRaffle ${id}:`);
      console.log("Title:", raffleData[0]);
      console.log("Tickets sold:", BigInt(raffleData[4]).toString());
      console.log("Max tickets:", BigInt(raffleData[3]).toString());
      console.log("Ticket price:", BigInt(raffleData[5]).toString());
      console.log("Settled:", BigInt(raffleData[6]) !== 0n);
      console.log("Prize deposited:", Boolean(raffleData[10]));
    } catch (e) {
      console.log("Could not read raffle:", e.message);
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });