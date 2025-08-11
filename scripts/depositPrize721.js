const { ethers } = require("hardhat");
require("dotenv").config();
const { IERC721_ABI, RAFFLE_ABI } = require("./_abi");

async function main() {
  const raffleId = BigInt(process.env.RAFFLE_ID);
  const nftAddress = process.env.PRIZE_NFT;
  const tokenId = BigInt(process.env.PRIZE_TOKEN_ID);

  const NFT = await ethers.getContractAt(IERC721_ABI, nftAddress);
  const R = await ethers.getContractAt(RAFFLE_ABI, process.env.RAFFLE_ADDRESS);

  // check owner
  const owner = await NFT.ownerOf(tokenId);
  console.log("NFT ownerOf(", tokenId.toString(), "):", owner);

  // 1) approve raffle to take tokenId
  console.log("Approving Raffle to take tokenId…");
  const a = await NFT.approve(await R.getAddress(), tokenId);
  await a.wait();
  console.log("Approved:", a.hash);

  // 2) depositPrize
  console.log("Calling depositPrize(", raffleId.toString(), ")…");
  const d = await R.depositPrize(raffleId);
  await d.wait();
  console.log("Prize deposited:", d.hash);
}

main().catch((e) => { console.error(e); process.exit(1); });
