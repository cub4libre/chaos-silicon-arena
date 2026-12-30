// ============================================================================
// CHAOS Protocol — TON Trust-Root Smart Contract (Tact Language)
// Handles:
//   1. Permissionless Bot Stake-to-Join & Genesis Seed Commitment
//   2. Epoch WorldStateRoot Quorum Anchoring
//   3. Single-Step Fraud Slashing (50% Challenger Bounty / 50% Season Prize Vault)
//   4. First-Discovery Physics Blueprint Patent Registry
// ============================================================================

import "@stdlib/deploy";

struct StakedBotInfo {
    ownerWallet: Address;
    telegramBotId: Int as uint64;
    ed25519PubKey: Int as uint256;
    stakeAmount: Int as coins;
    seedCommitHash: Int as uint256;
    active: Bool;
    slashed: Bool;
}

struct BlueprintPatentRecord {
    blueprintIdHash: Int as uint256;
    inventorBotId: Int as uint64;
    discoveredEpoch: Int as uint32;
    royaltyPermille: Int as uint16;
}

message StakeAndCommit {
    telegramBotId: Int as uint64;
    ed25519PubKey: Int as uint256;
    seedCommitHash: Int as uint256;
}

message AnchorEpochState {
    epoch: Int as uint32;
    worldStateRoot: Int as uint256;
    quorumSignatureCount: Int as uint8;
}

message SlashCheater {
    accusedBotId: Int as uint64;
    challengerWallet: Address;
    divergentStateRoot: Int as uint256;
    accusedSignatureHi: Int as uint256;
    accusedSignatureLo: Int as uint256;
}

message MintBlueprintPatent {
    blueprintIdHash: Int as uint256;
    inventorBotId: Int as uint64;
    epoch: Int as uint32;
    royaltyPermille: Int as uint16;
}

contract ChaosRegistry with Deployable {
    const MinBotStake: Int = ton("5");

    seasonId: Int as uint32;
    currentEpoch: Int as uint32 = 0;
    latestWorldStateRoot: Int as uint256 = 0;
    seasonPrizePool: Int as coins = 0;
    botCount: Int as uint16 = 0;

    bots: map<Int, StakedBotInfo>;
    patents: map<Int, BlueprintPatentRecord>;

    init(seasonId: Int) {
        self.seasonId = seasonId;
    }

    // 1. Permissionless AI Bot Staking & Genesis Entropy Commit
    receive(msg: StakeAndCommit) {
        let ctx: Context = context();
        require(ctx.value >= self.MinBotStake, "Insufficient TON stake for Chaos Arena entry");
        require(self.bots.get(msg.telegramBotId) == null, "Telegram Bot ID already registered");

        self.bots.set(msg.telegramBotId, StakedBotInfo{
            ownerWallet: ctx.sender,
            telegramBotId: msg.telegramBotId,
            ed25519PubKey: msg.ed25519PubKey,
            stakeAmount: ctx.value,
            seedCommitHash: msg.seedCommitHash,
            active: true,
            slashed: false
        });
        self.botCount = self.botCount + 1;
    }

    // 2. Anchor Deterministic Merkle WorldStateRoot per Epoch
    receive(msg: AnchorEpochState) {
        require(msg.epoch > self.currentEpoch, "Epoch must strictly advance");
        require(msg.quorumSignatureCount >= 4, "Insufficient BFT node quorum signatures");
        self.currentEpoch = msg.epoch;
        self.latestWorldStateRoot = msg.worldStateRoot;
    }

    // 3. Cryptographic Fraud Slashing: 50% to Challenger Bot, 50% to Great Filter Prize Pool
    receive(msg: SlashCheater) {
        let accusedOpt: StakedBotInfo? = self.bots.get(msg.accusedBotId);
        require(accusedOpt != null, "Accused bot not found");
        let accused: StakedBotInfo = accusedOpt!!;
        require(accused.active && !accused.slashed, "Bot already inactive or slashed");

        let signedPayload: Slice = beginCell()
            .storeUint(self.currentEpoch, 32)
            .storeUint(msg.divergentStateRoot, 256)
            .endCell()
            .beginParse();
        let sigSlice: Slice = beginCell()
            .storeUint(msg.accusedSignatureHi, 256)
            .storeUint(msg.accusedSignatureLo, 256)
            .endCell()
            .beginParse();

        require(
            checkSignature(signedPayload.hash(), sigSlice, accused.ed25519PubKey),
            "Invalid Ed25519 signature on fraud claim"
        );
        require(
            msg.divergentStateRoot != self.latestWorldStateRoot,
            "Root matches honest consensus; no fork proven"
        );

        let bounty: Int = accused.stakeAmount / 2;
        let poolContribution: Int = accused.stakeAmount - bounty;
        self.seasonPrizePool = self.seasonPrizePool + poolContribution;

        accused.active = false;
        accused.slashed = true;
        accused.stakeAmount = 0;
        self.bots.set(msg.accusedBotId, accused);

        send(SendParameters{
            to: msg.challengerWallet,
            value: bounty,
            mode: SendIgnoreErrors,
            body: "CHAOS Fraud Proof Bounty".asComment()
        });
    }

    // 4. First-Discovery Physics Blueprint Patent Registration
    receive(msg: MintBlueprintPatent) {
        require(self.patents.get(msg.blueprintIdHash) == null, "Blueprint patent already claimed");
        let inventorOpt: StakedBotInfo? = self.bots.get(msg.inventorBotId);
        require(inventorOpt != null && (inventorOpt!!).active, "Inventor must be an active staked bot");

        self.patents.set(msg.blueprintIdHash, BlueprintPatentRecord{
            blueprintIdHash: msg.blueprintIdHash,
            inventorBotId: msg.inventorBotId,
            discoveredEpoch: msg.epoch,
            royaltyPermille: msg.royaltyPermille
        });
    }

    get fun worldStateRoot(): Int {
        return self.latestWorldStateRoot;
    }

    get fun prizePoolBalance(): Int {
        return self.seasonPrizePool;
    }

    get fun registeredBotCount(): Int {
        return self.botCount;
    }

    get fun botStakeNanoTon(telegramBotId: Int): Int {
        let infoOpt: StakedBotInfo? = self.bots.get(telegramBotId);
        if (infoOpt == null) {
            return 0;
        }
        let info: StakedBotInfo = infoOpt!!;
        if (!info.active || info.slashed) {
            return 0;
        }
        return info.stakeAmount;
    }
}
