// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20 {
  function transfer(address to, uint256 value) external returns (bool);
  function transferFrom(address from, address to, uint256 value) external returns (bool);
  function balanceOf(address account) external view returns (uint256);
  function allowance(address owner, address spender) external view returns (uint256);
  function decimals() external view returns (uint8);
}

interface IERC721 {
  function transferFrom(address from, address to, uint256 tokenId) external;
  function ownerOf(uint256 tokenId) external view returns (address);
  function getApproved(uint256 tokenId) external view returns (address);
}

contract RaffleManager {
  // ----- Prize types (explicit constants, no enum ambiguity)
  uint8 public constant PRIZE_ERC721 = 0;
  uint8 public constant PRIZE_ERC20  = 1;

  struct Raffle {
    string  title;
    string  image;
    uint64  endTime;
    uint32  maxTickets;
    uint32  walletCap;        // 0 = no cap
    uint32  ticketsSold;

    uint256 ticketPrice;      // in points (ERC20)
    uint8   prizeType;        // 0 = ERC721, 1 = ERC20

    address prizeToken;       // ERC721 or ERC20 address
    uint256 prizeTokenId;     // for ERC721
    uint256 prizeAmount;      // 1 for NFT; amount for ERC20
    bool    prizeDeposited;

    bool    settled;
    address winner;
  }

  address public immutable owner;
  address public immutable treasury;
  IERC20  public immutable points;

  uint256 public nextRaffleId = 1;

  mapping(uint256 => Raffle) public raffles;
  mapping(uint256 => address[]) private _buyers; // simplistic “tickets” store
  mapping(uint256 => mapping(address => uint32)) public walletTickets; // per-wallet cap

  modifier onlyOwner() {
    require(msg.sender == owner, "not owner");
    _;
  }

  event RaffleCreated(uint256 indexed id, uint8 prizeType);
  event PrizeDeposited(uint256 indexed id);
  event TicketsBought(uint256 indexed id, address indexed buyer, uint32 count);
  event Settled(uint256 indexed id, address indexed winner);
  event Cancelled(uint256 indexed id);

  constructor(address _owner, address _points, address _treasury) {
    owner = _owner;
    points = IERC20(_points);
    treasury = _treasury;
  }

  // --- CREATE (ERC721)
  function createRaffleERC721(
    string calldata title,
    string calldata image,
    uint64 endTime,
    uint32 maxTickets,
    uint32 walletCap,
    uint256 ticketPrice,
    address prizeNft,
    uint256 prizeTokenId
  ) external onlyOwner returns (uint256 id) {
    require(endTime > block.timestamp, "end in future");
    require(prizeNft != address(0), "nft zero");

    id = nextRaffleId++;
    Raffle storage r = raffles[id];

    r.title = title;
    r.image = image;
    r.endTime = endTime;
    r.maxTickets = maxTickets;
    r.walletCap = walletCap;
    r.ticketPrice = ticketPrice;
    r.prizeType = PRIZE_ERC721;
    r.prizeToken = prizeNft;
    r.prizeTokenId = prizeTokenId;
    r.prizeAmount = 1;

    emit RaffleCreated(id, PRIZE_ERC721);
  }

  // --- CREATE (ERC20)
  function createRaffleERC20(
    string calldata title,
    string calldata image,
    uint64 endTime,
    uint32 maxTickets,
    uint32 walletCap,
    uint256 ticketPrice,
    address prizeErc20,
    uint256 prizeAmount
  ) external onlyOwner returns (uint256 id) {
    require(endTime > block.timestamp, "end in future");
    require(prizeErc20 != address(0), "erc20 zero");
    require(prizeAmount > 0, "amount > 0");

    id = nextRaffleId++;
    Raffle storage r = raffles[id];

    r.title = title;
    r.image = image;
    r.endTime = endTime;
    r.maxTickets = maxTickets;
    r.walletCap = walletCap;
    r.ticketPrice = ticketPrice;
    r.prizeType = PRIZE_ERC20;
    r.prizeToken = prizeErc20;
    r.prizeAmount = prizeAmount;

    emit RaffleCreated(id, PRIZE_ERC20);
  }

  // --- DEPOSIT prize (owner deposits after create)
  function depositPrize(uint256 id) external onlyOwner {
    Raffle storage r = raffles[id];
    require(!r.prizeDeposited, "already");
    require(r.prizeType == PRIZE_ERC721 || r.prizeType == PRIZE_ERC20, "bad type");

    if (r.prizeType == PRIZE_ERC721) {
      IERC721 nft = IERC721(r.prizeToken);
      // owner must have approved this contract for tokenId
      nft.transferFrom(msg.sender, address(this), r.prizeTokenId);
    } else {
      IERC20 erc20 = IERC20(r.prizeToken);
      require(erc20.transferFrom(msg.sender, address(this), r.prizeAmount), "erc20 transferFrom");
    }

    r.prizeDeposited = true;
    emit PrizeDeposited(id);
  }

  // --- BUY tickets
  function buy(uint256 id, uint32 count) external {
    Raffle storage r = raffles[id];
    require(block.timestamp < r.endTime, "ended");
    require(r.prizeDeposited, "no prize");
    require(count > 0, "count>0");
    require(r.ticketsSold + count <= r.maxTickets, "sold out");

    // per-wallet cap
    if (r.walletCap > 0) {
      require(walletTickets[id][msg.sender] + count <= r.walletCap, "wallet cap");
      walletTickets[id][msg.sender] += count;
    }

    uint256 total = r.ticketPrice * count;
    require(points.transferFrom(msg.sender, treasury, total), "points transferFrom");

    r.ticketsSold += count;
    for (uint32 i = 0; i < count; i++) {
      _buyers[id].push(msg.sender);
    }

    emit TicketsBought(id, msg.sender, count);
  }

  // --- SETTLE: pick winner and send prize
  function settle(uint256 id, bytes32 salt) external onlyOwner {
    Raffle storage r = raffles[id];
    require(!r.settled, "settled");
    require(block.timestamp >= r.endTime, "not ended");
    require(r.ticketsSold > 0, "no tickets");

    uint256 rand = uint256(keccak256(abi.encodePacked(blockhash(block.number - 1), msg.sender, salt, id)));
    uint256 idx = rand % _buyers[id].length;
    address w = _buyers[id][idx];
    r.winner = w;
    r.settled = true;

    if (r.prizeType == PRIZE_ERC721) {
      IERC721(r.prizeToken).transferFrom(address(this), w, r.prizeTokenId);
    } else {
      IERC20(r.prizeToken).transfer(w, r.prizeAmount);
    }

    emit Settled(id, w);
  }

  // --- CANCEL if no tickets (return prize to owner)
  function cancelIfNoTickets(uint256 id) external onlyOwner {
    Raffle storage r = raffles[id];
    require(!r.settled, "settled");
    require(block.timestamp >= r.endTime, "not ended");
    require(r.ticketsSold == 0, "has tickets");
    require(r.prizeDeposited, "no prize");

    r.settled = true;

    if (r.prizeType == PRIZE_ERC721) {
      IERC721(r.prizeToken).transferFrom(address(this), owner, r.prizeTokenId);
    } else {
      IERC20(r.prizeToken).transfer(owner, r.prizeAmount);
    }

    emit Cancelled(id);
  }

  // --- Views for UI
  function raffleBasic(uint256 id) external view returns (
    string memory title,
    string memory image,
    uint64 endTime,
    uint32 maxTickets,
    uint32 ticketsSold,
    uint256 ticketPrice,
    uint8 prizeType,
    address prizeToken,
    uint256 prizeTokenId,
    uint256 prizeAmount,
    bool prizeDeposited,
    bool settled,
    address winner,
    uint32 walletCap
  ) {
    Raffle storage r = raffles[id];
    title = r.title;
    image = r.image;
    endTime = r.endTime;
    maxTickets = r.maxTickets;
    ticketsSold = r.ticketsSold;
    ticketPrice = r.ticketPrice;
    prizeType = r.prizeType;
    prizeToken = r.prizeToken;
    prizeTokenId = r.prizeTokenId;
    prizeAmount = r.prizeAmount;
    prizeDeposited = r.prizeDeposited;
    settled = r.settled;
    winner = r.winner;
    walletCap = r.walletCap;
  }
}
