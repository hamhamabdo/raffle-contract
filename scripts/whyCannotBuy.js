const { ethers } = require("hardhat");
require("dotenv").config();

async function main() {
  const RAFFLE_ADDRESS = process.env.RAFFLE_ADDRESS;
  const RAFFLE_ID = BigInt(process.env.RAFFLE_ID || "0");
  const POINTS_ADDRESS = process.env.POINTS_ADDRESS;
  const BUY_COUNT = BigInt(process.env.BUY_COUNT || "1");

  if (!RAFFLE_ADDRESS) throw new Error("Set RAFFLE_ADDRESS in .env");

  const [signer] = await ethers.getSigners();
  const RM_ABI = require("../artifacts/contracts/RaffleManager.sol/RaffleManager.json").abi;
  const rm = new ethers.Contract(RAFFLE_ADDRESS, RM_ABI, signer);

  console.log("=== RAFFLE DIAGNOSTIC ===");
  console.log("Signer:", signer.address);
  console.log("Raffle Address:", RAFFLE_ADDRESS);
  console.log("Raffle ID:", RAFFLE_ID.toString());
  console.log("Trying to buy:", BUY_COUNT.toString(), "tickets");

  const net = await ethers.provider.getNetwork();
  const latestBlock = await ethers.provider.getBlock("latest");
  console.log("Network:", net.name, "Chain ID:", net.chainId.toString());
  console.log("Block:", latestBlock.number, "Timestamp:", latestBlock.timestamp);

  try {
    // Get raffle state
    const raffleData = await rm.raffles(RAFFLE_ID);
    const currentTickets = await rm.walletTickets(RAFFLE_ID, signer.address);

    const decoded = {
      title: raffleData[0],
      image: raffleData[1],
      endTime: BigInt(raffleData[2]),
      maxTickets: BigInt(raffleData[3]),
      ticketsSold: BigInt(raffleData[4]),
      ticketPrice: BigInt(raffleData[5]),
      settled: BigInt(raffleData[6]) !== 0n,
      prizeToken: raffleData[7],
      prizeTokenId: BigInt(raffleData[8]),
      ptype: BigInt(raffleData[9]),
      prizeDeposited: Boolean(raffleData[10]),
      prizeClaimed: Boolean(raffleData[11]),
      winner: raffleData[12],
      walletCap: BigInt(raffleData[13])
    };

    console.log("\n=== RAFFLE STATE ===");
    console.log("Title:", decoded.title);
    console.log("End time:", decoded.endTime.toString());
    console.log("Max tickets:", decoded.maxTickets.toString());
    console.log("Tickets sold:", decoded.ticketsSold.toString());
    console.log("Ticket price:", decoded.ticketPrice.toString());
    console.log("Settled:", decoded.settled);
    console.log("Prize deposited:", decoded.prizeDeposited);
    console.log("Prize claimed:", decoded.prizeClaimed);
    console.log("Winner:", decoded.winner);
    console.log("Wallet cap:", decoded.walletCap.toString());

    console.log("\n=== YOUR TICKETS ===");
    console.log("Current tickets:", currentTickets.toString());
    console.log("Available slots:", (decoded.walletCap - BigInt(currentTickets)).toString());
    console.log("Trying to buy:", BUY_COUNT.toString());
    console.log("Would have total:", (BigInt(currentTickets) + BUY_COUNT).toString());

    const now = BigInt(latestBlock.timestamp);
    const secsLeft = decoded.endTime > now ? (decoded.endTime - now) : 0n;

    console.log("\n=== TIME CHECK ===");
    console.log("Now:", now.toString(), `(${new Date(Number(now) * 1000).toISOString()})`);
    console.log("End:", decoded.endTime.toString(), `(${new Date(Number(decoded.endTime) * 1000).toISOString()})`);
    console.log("Seconds left:", secsLeft.toString());

    console.log("\n=== BLOCKING CONDITIONS ===");
    const blockers = [];

    if (!decoded.prizeDeposited) blockers.push("❌ Prize not deposited");
    if (decoded.settled) blockers.push("❌ Already settled/cancelled");
    if (secsLeft === 0n) blockers.push("❌ Time expired");
    if (decoded.ticketsSold >= decoded.maxTickets) blockers.push("❌ Sold out");
    if (BigInt(currentTickets) + BUY_COUNT > decoded.walletCap) {
      blockers.push(`❌ Would exceed wallet cap (${currentTickets}+${BUY_COUNT} > ${decoded.walletCap})`);
    }

    if (blockers.length === 0) {
      console.log("✅ No blocking conditions found!");
    } else {
      blockers.forEach(b => console.log(b));
    }

    // Check points if address provided
    if (POINTS_ADDRESS) {
      const erc20Abi = [
        "function balanceOf(address) view returns (uint256)",
        "function allowance(address owner, address spender) view returns (uint256)"
      ];
      const points = new ethers.Contract(POINTS_ADDRESS, erc20Abi, signer);

      const bal = await points.balanceOf(signer.address);
      const allowance = await points.allowance(signer.address, RAFFLE_ADDRESS);
      const totalCost = decoded.ticketPrice * BUY_COUNT;

      console.log("\n=== PAYMENT CHECK ===");
      console.log("Points balance:", bal.toString());
      console.log("Required cost:", totalCost.toString());
      console.log("Current allowance:", allowance.toString());

      if (bal < totalCost) {
        console.log("❌ Insufficient points balance");
      } else {
        console.log("✅ Sufficient points balance");
      }

      if (allowance < totalCost) {
        console.log("⚠️ Need to approve more points");
      } else {
        console.log("✅ Sufficient allowance");
      }
    } else {
      console.log("\n⚠️ POINTS_ADDRESS not set - skipping payment checks");
    }

    console.log("\n=== RECOMMENDATIONS ===");
    if (blockers.length === 0) {
      console.log("✅ Should be able to buy tickets!");
      console.log("Run: npx hardhat run scripts/buyTickets.js --network baseSepolia");
    } else if (BigInt(currentTickets) + BUY_COUNT > decoded.walletCap) {
      const maxCanBuy = decoded.walletCap - BigInt(currentTickets);
      if (maxCanBuy > 0n) {
        console.log(`💡 You can still buy ${maxCanBuy} more tickets`);
        console.log(`Run: set BUY_COUNT=${maxCanBuy} && npx hardhat run scripts/buyTickets.js --network baseSepolia`);
      } else {
        console.log("💡 You've reached your wallet cap for this raffle");
      }
    } else {
      console.log("❌ Fix the issues above before trying to buy");
    }

  } catch (error) {
    console.error("❌ Error checking raffle:", error.message);
    if (error.reason) console.error("Reason:", error.reason);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
