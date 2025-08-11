// scripts/_abi.js
const fs = require('fs');
const path = require('path');

// Load ABI from artifacts to ensure consistency
function loadRaffleABI() {
  try {
    const artifactPath = path.join(
      __dirname, '..', 'artifacts', 'contracts', 'RaffleManager.sol', 'RaffleManager.json'
    );
    return JSON.parse(fs.readFileSync(artifactPath, 'utf8')).abi;
  } catch (e) {
    console.warn('Could not load RaffleManager ABI from artifacts, using fallback');
    return [
      "function owner() view returns (address)",
      "function nextRaffleId() view returns (uint256)",
      "function raffles(uint256 id) view returns (tuple)",
      "function raffleBasic(uint256 id) view returns (tuple)",
      "function createRaffleERC721(string title,string image,uint64 end,uint32 maxTickets,uint32 walletCap,uint256 ticketPrice,address prizeNft,uint256 prizeTokenId) external",
      "function depositPrize(uint256 id) external",
      "function buy(uint256 id,uint32 count) external",
      "function settle(uint256 id,string salt) external",
      "function settle(uint256 id,bytes32 salt) external",
      "function cancelIfNoTickets(uint256 id) external",
      "function claim(uint256 id) external",
      "function claim(uint256 id,address winner) external",
      "function walletTickets(uint256 id,address wallet) view returns (uint256)"
    ];
  }
}

exports.IERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function transfer(address to, uint256 amount) external returns (bool)"
];

exports.IERC721_ABI = [
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function approve(address to, uint256 tokenId) external",
  "function getApproved(uint256 tokenId) view returns (address)",
  "function isApprovedForAll(address owner, address operator) view returns (bool)",
  "function setApprovalForAll(address operator, bool approved) external"
];

exports.RAFFLE_ABI = loadRaffleABI();