// scripts/testRaffle.js
const { ethers } = require('hardhat');
require('dotenv').config();

async function main() {
  const raffleAddress = process.env.RAFFLE_ADDRESS;
  
  if (!raffleAddress) {
    throw new Error("RAFFLE_ADDRESS required in .env");
  }

  console.log("=== RAFFLE CONTRACT TEST ===");
  console.log("Contract address:", raffleAddress);

  const abi = require("../artifacts/contracts/RaffleManager.sol/RaffleManager.json").abi;
  const RaffleManager = new ethers.Contract(raffleAddress, abi, (await ethers.getSigners())[0]);

  try {
    // Test basic contract functions
    const owner = await RaffleManager.owner();
    console.log("Owner:", owner);

    const nextId = await RaffleManager.nextRaffleId();
    console.log("Next raffle ID:", nextId.toString());

    // Test reading a raffle if any exist
    if (nextId > 0n) {
      const latestId = nextId - 1n;
      console.log("\n=== LATEST RAFFLE ===");
      console.log("Checking raffle ID:", latestId.toString());
      
      try {
        const raffleData = await RaffleManager.raffles(latestId);
        console.log("Title:", raffleData[0]);
        console.log("Tickets sold:", BigInt(raffleData[4]).toString());
        console.log("Max tickets:", BigInt(raffleData[3]).toString());
        console.log("Settled:", BigInt(raffleData[6]) !== 0n);
      } catch (e) {
        console.log("Could not read raffle data:", e.message);
      }
    } else {
      console.log("\nNo raffles created yet");
    }

    console.log("\n✅ Contract is accessible and functional");

  } catch (error) {
    console.error("❌ Error testing contract:", error.message);
    if (error.reason) console.error("Reason:", error.reason);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});