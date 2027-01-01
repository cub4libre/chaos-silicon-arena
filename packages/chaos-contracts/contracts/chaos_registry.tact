// ============================================================================
// CHAOS Protocol — Hardened TON Trust-Root & Chronicle Notary Smart Contract (Tact)
// Dual Architectural Positioning (Mainnet Coinless Manifesto):
//   - CHAOS Mainnet operates permanently as a ZERO-COIN, FREE-TO-PLAY pure P2P
//     digital-physics network (12-bit PoW + single-step fraud proofs + EigenTrust PoPW).
//   - This contract serves strictly as an OPTIONAL dual-mode module:
//     (A) Zero-Coin Civilization Chronicle Notary (`minBotStake == 0`):
//         Zero staking pool; BFT-authenticated epoch `WorldStateRoot` monuments &
//         inventor-signed `MintBlueprintPatent` scientific timestamping.
//     (B) Closed Hackathon / Academic Tournament Sidecar (`minBotStake > 0`, e.g. 5 TON):
//         Full stake custody, 2-step cooldown unstaking, and 50/50 fraud slashing.
// Literature & Specification Grounding:
//   1. M. Castro & B. Liskov (1999), "Practical Byzantine Fault Tolerance", OSDI:
//      Authenticated validator set + strictly ascending unique Ed25519 quorum
//      verification (`sigCount >= quorumThreshold`) over domain-separated digests.
//   2. S. Josefsson & I. Liusvaara (2017), RFC 8032 (Ed25519) & M. Bellare /
//      P. Rogaway (1993) Domain Separation:
//      Distinct 32-bit magic tags (`0x43484131` CHA1 / `0x43484631` CHF1 /
//      `0x43485031` CHP1) + `seasonId` prevent cross-message & cross-season replay.
//   3. N. Durov (2019), TON Virtual Machine & Blockchain Specification:
//      Deterministic `Cell.hash()` (`CHKSIGNU` / `checkSignature`), bounded
//      224-bit `bounced<PayoutTransfer>` recovery (`min(src.amount, ctx.value)`),
//      explicit odd-nanoTON dust conservation, and 2-step cooldown unstaking.
// Security Audit Credit:
//   Hardened against C-1, H-1, H-2, M-1..M-3, L-1..L-3 white-hat findings by
//   Apocalypse (@ROCKLEE-1998).
// ============================================================================

import "@stdlib/deploy";

fun buildEd25519SigSlice(sigHi: Int, sigLo: Int): Slice {
    return beginCell()
        .storeUint(sigHi, 256)
        .storeUint(sigLo, 256)
        .endCell()
        .beginParse();
}

struct ValidatorEd25519Sig {
    validatorPubKey: Int as uint256;
    sigHi: Int as uint256;
    sigLo: Int as uint256;
}

struct StakedBotInfo {
    ownerWallet: Address;
    telegramBotId: Int as uint64;
    ed25519PubKey: Int as uint256;
    stakeAmount: Int as coins;
    seedCommitHash: Int as uint256;
    status: Int as uint8;
    unstakeUnlockEpoch: Int as uint32;
}

struct BlueprintPatentRecord {
    blueprintIdHash: Int as uint256;
    inventorBotId: Int as uint64;
    discoveredEpoch: Int as uint32;
    royaltyPermille: Int as uint16;
}

message SetValidator {
    validatorPubKey: Int as uint256;
    active: Bool;
    newQuorumThreshold: Int as uint8;
}

message StakeAndCommit {
    telegramBotId: Int as uint64;
    ed25519PubKey: Int as uint256;
    seedCommitHash: Int as uint256;
}

message RequestUnstake {
    telegramBotId: Int as uint64;
}

message CompleteUnstake {
    telegramBotId: Int as uint64;
}

message AnchorEpochState {
    epoch: Int as uint32;
    worldStateRoot: Int as uint256;
    sigCount: Int as uint8;
    sig1: ValidatorEd25519Sig;
    sig2: ValidatorEd25519Sig?;
    sig3: ValidatorEd25519Sig?;
    sig4: ValidatorEd25519Sig?;
}

message SlashCheater {
    accusedBotId: Int as uint64;
    evidenceEpoch: Int as uint32;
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
    inventorSignatureHi: Int as uint256;
    inventorSignatureLo: Int as uint256;
}

message DistributeSeasonPrize {
    winnerBotId: Int as uint64;
    amount: Int as coins;
}

message ClaimBouncedPayout {
    queryId: Int as uint64;
}

// Fits strictly within TVM's 224-bit bounced payload prefix (8 + 64 + <=124 = <=196 bits)
message(0x43485059) PayoutTransfer {
    payoutKind: Int as uint8;
    botId: Int as uint64;
    amount: Int as coins;
}

message EpochAnchoredEvent {
    seasonId: Int as uint32;
    epoch: Int as uint32;
    worldStateRoot: Int as uint256;
    sigCount: Int as uint8;
}

message BotSlashedEvent {
    accusedBotId: Int as uint64;
    evidenceEpoch: Int as uint32;
    bountyNanoTon: Int as coins;
    poolAddedNanoTon: Int as coins;
}

contract ChaosRegistry with Deployable {
    const DefaultTournamentStake: Int = ton("5");
    const MinActionGas: Int = ton("0.015");
    const MaxEpochStep: Int = 32;
    const SlashWindowEpochs: Int = 256;
    const UnstakeCooldownEpochs: Int = 2;
    const MaxRoyaltyPermille: Int = 500;

    // 32-bit ASCII domain-separation tags ("CHA1", "CHF1", "CHP1")
    const DomainAnchorEpoch: Int = 0x43484131;
    const DomainSlashFraud: Int = 0x43484631;
    const DomainMintPatent: Int = 0x43485031;

    // Bot lifecycle state machine (distinguishes clean WITHDRAWN re-entry vs permanent SLASHED ban)
    const StatusActive: Int = 1;
    const StatusUnstaking: Int = 2;
    const StatusWithdrawn: Int = 3;
    const StatusSlashed: Int = 4;

    owner: Address;
    seasonId: Int as uint32;
    minBotStake: Int as coins;
    currentEpoch: Int as uint32 = 0;
    latestWorldStateRoot: Int as uint256 = 0;
    seasonPrizePool: Int as coins = 0;
    totalStakedLocked: Int as coins = 0;
    totalClaimableLocked: Int as coins = 0;
    botCount: Int as uint16 = 0;
    totalRegistrations: Int as uint32 = 0;

    activeValidatorCount: Int as uint8 = 0;
    quorumThreshold: Int as uint8 = 1;

    validators: map<Int, Bool>;
    epochRoots: map<Int, Int>;
    bots: map<Int, StakedBotInfo>;
    patents: map<Int, BlueprintPatentRecord>;
    claimableBalances: map<Address, Int>;

    init(seasonId: Int, bootstrapValidatorPubKey: Int, quorumThreshold: Int, minBotStake: Int) {
        require(seasonId >= 0 && seasonId <= 0xffffffff, "Invalid seasonId");
        require(bootstrapValidatorPubKey > 0, "Invalid bootstrap validator Ed25519 public key");
        require(quorumThreshold >= 1 && quorumThreshold <= 4, "Quorum threshold must be in 1..4");
        require(minBotStake >= 0, "minBotStake must be non-negative (0 = zero-coin notary mode)");

        self.owner = sender();
        self.seasonId = seasonId;
        self.minBotStake = minBotStake;
        self.validators.set(bootstrapValidatorPubKey, true);
        self.activeValidatorCount = 1;
        self.quorumThreshold = quorumThreshold;
    }

    fun requireActiveValidatorSig(digest: Int, item: ValidatorEd25519Sig) {
        let isValOpt: Bool? = self.validators.get(item.validatorPubKey);
        require(isValOpt != null && isValOpt!!, "Signer is not an authorized validator");
        let sigSlice: Slice = buildEd25519SigSlice(item.sigHi, item.sigLo);
        require(
            checkSignature(digest, sigSlice, item.validatorPubKey),
            "Invalid validator Ed25519 signature"
        );
    }

    // 0. Governance / BFT Validator Committee Management (Owner-only)
    receive(msg: SetValidator) {
        require(sender() == self.owner, "Only contract owner can update validator set");
        require(msg.validatorPubKey > 0, "Invalid validator Ed25519 public key");
        require(
            msg.newQuorumThreshold >= 1 && msg.newQuorumThreshold <= 4,
            "Quorum threshold must be in 1..4"
        );

        let curOpt: Bool? = self.validators.get(msg.validatorPubKey);
        let wasActive: Bool = curOpt != null && curOpt!!;

        if (msg.active && !wasActive) {
            require(self.activeValidatorCount < 64, "Validator set cap reached");
            self.validators.set(msg.validatorPubKey, true);
            self.activeValidatorCount = self.activeValidatorCount + 1;
        } else if (!msg.active && wasActive) {
            self.validators.set(msg.validatorPubKey, false);
            self.activeValidatorCount = self.activeValidatorCount - 1;
            require(
                self.activeValidatorCount >= msg.newQuorumThreshold,
                "Cannot drop active validators below quorum threshold"
            );
        }

        self.quorumThreshold = msg.newQuorumThreshold;
    }

    // 1. Permissionless AI Bot Identity Registration / Staking & Clean Re-Entry
    //    - `minBotStake == 0`: Zero-Coin Chronicle Notary mode (attaches gas only; locks 0 stake).
    //    - `minBotStake > 0` : Tournament Sidecar mode (locks `ctx.value >= minBotStake`).
    receive(msg: StakeAndCommit) {
        let ctx: Context = context();
        if (self.minBotStake > 0) {
            require(ctx.value >= self.minBotStake, "Insufficient TON stake for Chaos Arena entry");
        } else {
            require(ctx.value >= self.MinActionGas, "Attach >= 0.015 TON gas for notary registration");
        }
        require(msg.ed25519PubKey > 0, "Invalid Ed25519 public key");

        let existingOpt: StakedBotInfo? = self.bots.get(msg.telegramBotId);
        if (existingOpt != null) {
            let existing: StakedBotInfo = existingOpt!!;
            require(existing.status != self.StatusSlashed, "Slashed bot ID is permanently banned");
            require(
                existing.status == self.StatusWithdrawn,
                "Telegram Bot ID already active or unstaking"
            );
        }

        let lockedStake: Int = 0;
        if (self.minBotStake > 0) {
            lockedStake = ctx.value;
        }

        self.bots.set(msg.telegramBotId, StakedBotInfo{
            ownerWallet: ctx.sender,
            telegramBotId: msg.telegramBotId,
            ed25519PubKey: msg.ed25519PubKey,
            stakeAmount: lockedStake,
            seedCommitHash: msg.seedCommitHash,
            status: self.StatusActive,
            unstakeUnlockEpoch: 0
        });
        self.totalStakedLocked = self.totalStakedLocked + lockedStake;
        self.botCount = self.botCount + 1;
        self.totalRegistrations = self.totalRegistrations + 1;
    }

    // 1b. Two-Step Cooldown Unstaking (prevents cheaters from front-running SlashCheater!)
    receive(msg: RequestUnstake) {
        let botOpt: StakedBotInfo? = self.bots.get(msg.telegramBotId);
        require(botOpt != null, "Bot not found");
        let bot: StakedBotInfo = botOpt!!;
        require(sender() == bot.ownerWallet, "Only stake owner wallet can request unstake");
        require(bot.status == self.StatusActive, "Bot must be in ACTIVE status to request unstake");

        bot.status = self.StatusUnstaking;
        bot.unstakeUnlockEpoch = self.currentEpoch + self.UnstakeCooldownEpochs;
        self.bots.set(msg.telegramBotId, bot);
    }

    receive(msg: CompleteUnstake) {
        let ctx: Context = context();
        require(ctx.value >= self.MinActionGas, "Attach >= 0.015 TON gas for unstake withdrawal");
        let botOpt: StakedBotInfo? = self.bots.get(msg.telegramBotId);
        require(botOpt != null, "Bot not found");
        let bot: StakedBotInfo = botOpt!!;
        require(ctx.sender == bot.ownerWallet, "Only stake owner wallet can complete unstake");
        require(bot.status == self.StatusUnstaking, "Bot must request unstake first");
        require(
            self.currentEpoch >= bot.unstakeUnlockEpoch,
            "Unstake fraud-challenge cooldown not yet elapsed"
        );

        let refund: Int = bot.stakeAmount;

        bot.stakeAmount = 0;
        bot.status = self.StatusWithdrawn;
        bot.unstakeUnlockEpoch = 0;
        self.bots.set(msg.telegramBotId, bot);

        self.totalStakedLocked = self.totalStakedLocked - refund;
        self.botCount = self.botCount - 1;

        if (refund > 0) {
            send(SendParameters{
                to: bot.ownerWallet,
                value: refund,
                bounce: true,
                mode: 0,
                body: PayoutTransfer{
                    payoutKind: 2,
                    botId: msg.telegramBotId,
                    amount: refund
                }.toCell()
            });
        }
    }

    // 2. BFT Quorum-Authenticated Merkle WorldStateRoot Anchoring (fixes C-1 & L-2)
    receive(msg: AnchorEpochState) {
        require(msg.epoch > self.currentEpoch, "Epoch must strictly advance");
        require(
            msg.epoch <= self.currentEpoch + self.MaxEpochStep,
            "Epoch jump exceeds MaxEpochStep safety bound"
        );
        require(
            self.activeValidatorCount >= self.quorumThreshold,
            "Validator set smaller than quorum threshold"
        );
        require(
            msg.sigCount >= self.quorumThreshold && msg.sigCount <= 4,
            "Insufficient BFT validator quorum signatures"
        );

        // 352-bit (44-byte) domain-separated TVM leaf cell: "CHA1" || seasonId || epoch || root
        let anchorHash: Int = beginCell()
            .storeUint(self.DomainAnchorEpoch, 32)
            .storeUint(self.seasonId, 32)
            .storeUint(msg.epoch, 32)
            .storeUint(msg.worldStateRoot, 256)
            .endCell()
            .hash();

        self.requireActiveValidatorSig(anchorHash, msg.sig1);
        let prevKey: Int = msg.sig1.validatorPubKey;

        if (msg.sigCount >= 2) {
            require(msg.sig2 != null, "Missing validator sig2");
            let s2: ValidatorEd25519Sig = msg.sig2!!;
            require(prevKey < s2.validatorPubKey, "Validator public keys must be strictly ascending");
            self.requireActiveValidatorSig(anchorHash, s2);
            prevKey = s2.validatorPubKey;
        }
        if (msg.sigCount >= 3) {
            require(msg.sig3 != null, "Missing validator sig3");
            let s3: ValidatorEd25519Sig = msg.sig3!!;
            require(prevKey < s3.validatorPubKey, "Validator public keys must be strictly ascending");
            self.requireActiveValidatorSig(anchorHash, s3);
            prevKey = s3.validatorPubKey;
        }
        if (msg.sigCount == 4) {
            require(msg.sig4 != null, "Missing validator sig4");
            let s4: ValidatorEd25519Sig = msg.sig4!!;
            require(prevKey < s4.validatorPubKey, "Validator public keys must be strictly ascending");
            self.requireActiveValidatorSig(anchorHash, s4);
        }

        self.currentEpoch = msg.epoch;
        self.latestWorldStateRoot = msg.worldStateRoot;
        self.epochRoots.set(msg.epoch, msg.worldStateRoot);

        emit(EpochAnchoredEvent{
            seasonId: self.seasonId,
            epoch: msg.epoch,
            worldStateRoot: msg.worldStateRoot,
            sigCount: msg.sigCount
        }.toCell());
    }

    // 3. Domain-Aligned Historical Epoch Fraud Slashing (fixes H-2, L-1 & L-3)
    receive(msg: SlashCheater) {
        let ctx: Context = context();
        require(ctx.value >= self.MinActionGas, "Attach >= 0.015 TON gas for slash execution");

        let accusedOpt: StakedBotInfo? = self.bots.get(msg.accusedBotId);
        require(accusedOpt != null, "Accused bot not found");
        let accused: StakedBotInfo = accusedOpt!!;
        require(
            accused.status == self.StatusActive || accused.status == self.StatusUnstaking,
            "Bot is neither active nor in unstaking challenge window"
        );

        require(msg.evidenceEpoch <= self.currentEpoch, "Evidence epoch ahead of anchored head");
        require(
            self.currentEpoch - msg.evidenceEpoch <= self.SlashWindowEpochs,
            "Evidence epoch outside slash challenge window"
        );
        let canonicalRootOpt: Int? = self.epochRoots.get(msg.evidenceEpoch);
        require(canonicalRootOpt != null, "Evidence epoch root is not anchored on-chain");
        let canonicalRoot: Int = canonicalRootOpt!!;
        require(
            msg.divergentStateRoot != canonicalRoot,
            "Root matches honest consensus; no fork proven"
        );

        // 416-bit (52-byte) domain-separated TVM leaf cell: "CHF1" || seasonId || botId || epoch || root
        let fraudDigest: Int = beginCell()
            .storeUint(self.DomainSlashFraud, 32)
            .storeUint(self.seasonId, 32)
            .storeUint(msg.accusedBotId, 64)
            .storeUint(msg.evidenceEpoch, 32)
            .storeUint(msg.divergentStateRoot, 256)
            .endCell()
            .hash();
        let sigSlice: Slice = buildEd25519SigSlice(msg.accusedSignatureHi, msg.accusedSignatureLo);
        require(
            checkSignature(fraudDigest, sigSlice, accused.ed25519PubKey),
            "Invalid Ed25519 signature on fraud claim"
        );

        let totalStake: Int = accused.stakeAmount;
        let oddDust: Int = totalStake % 2;
        let bounty: Int = (totalStake - oddDust) / 2;
        let poolContribution: Int = bounty + oddDust;

        accused.status = self.StatusSlashed;
        accused.stakeAmount = 0;
        accused.unstakeUnlockEpoch = 0;
        self.bots.set(msg.accusedBotId, accused);

        self.totalStakedLocked = self.totalStakedLocked - totalStake;
        self.botCount = self.botCount - 1;
        self.seasonPrizePool = self.seasonPrizePool + poolContribution;

        emit(BotSlashedEvent{
            accusedBotId: msg.accusedBotId,
            evidenceEpoch: msg.evidenceEpoch,
            bountyNanoTon: bounty,
            poolAddedNanoTon: poolContribution
        }.toCell());

        if (bounty > 0) {
            send(SendParameters{
                to: msg.challengerWallet,
                value: bounty,
                bounce: true,
                mode: 0,
                body: PayoutTransfer{
                    payoutKind: 1,
                    botId: msg.accusedBotId,
                    amount: bounty
                }.toCell()
            });
        }
    }

    // 4. Inventor-Authenticated Blueprint Patent Registration (fixes M-2)
    receive(msg: MintBlueprintPatent) {
        require(self.patents.get(msg.blueprintIdHash) == null, "Blueprint patent already claimed");
        require(msg.royaltyPermille <= self.MaxRoyaltyPermille, "Royalty exceeds 500 permille cap");
        require(msg.epoch <= self.currentEpoch + 1, "Patent epoch exceeds current anchored horizon");

        let inventorOpt: StakedBotInfo? = self.bots.get(msg.inventorBotId);
        require(inventorOpt != null, "Inventor bot not registered");
        let inventor: StakedBotInfo = inventorOpt!!;
        require(inventor.status == self.StatusActive, "Inventor must be an active staked bot");

        // 432-bit (54-byte) domain-separated TVM leaf cell: "CHP1" || seasonId || botId || bpHash || epoch || royalty
        let patentDigest: Int = beginCell()
            .storeUint(self.DomainMintPatent, 32)
            .storeUint(self.seasonId, 32)
            .storeUint(msg.inventorBotId, 64)
            .storeUint(msg.blueprintIdHash, 256)
            .storeUint(msg.epoch, 32)
            .storeUint(msg.royaltyPermille, 16)
            .endCell()
            .hash();
        let sigSlice: Slice = buildEd25519SigSlice(msg.inventorSignatureHi, msg.inventorSignatureLo);
        require(
            checkSignature(patentDigest, sigSlice, inventor.ed25519PubKey),
            "Invalid inventor Ed25519 signature on blueprint patent"
        );

        self.patents.set(msg.blueprintIdHash, BlueprintPatentRecord{
            blueprintIdHash: msg.blueprintIdHash,
            inventorBotId: msg.inventorBotId,
            discoveredEpoch: msg.epoch,
            royaltyPermille: msg.royaltyPermille
        });
    }

    // 5. Season Prize Pool Distribution (fixes M-1)
    receive(msg: DistributeSeasonPrize) {
        let ctx: Context = context();
        require(ctx.sender == self.owner, "Only contract owner can distribute season prize pool");
        require(ctx.value >= self.MinActionGas, "Attach >= 0.015 TON gas for prize distribution");
        require(
            msg.amount > 0 && msg.amount <= self.seasonPrizePool,
            "Invalid prize amount or exceeds seasonPrizePool"
        );

        let winnerOpt: StakedBotInfo? = self.bots.get(msg.winnerBotId);
        require(winnerOpt != null, "Winner bot not registered");
        let winner: StakedBotInfo = winnerOpt!!;
        require(winner.status != self.StatusSlashed, "Slashed bot cannot receive season prize");

        self.seasonPrizePool = self.seasonPrizePool - msg.amount;

        send(SendParameters{
            to: winner.ownerWallet,
            value: msg.amount,
            bounce: true,
            mode: 0,
            body: PayoutTransfer{
                payoutKind: 3,
                botId: msg.winnerBotId,
                amount: msg.amount
            }.toCell()
        });
    }

    // 6. Bounce-Safe Payout Recovery & Pull Withdrawal (fixes L-3 silent SendIgnoreErrors loss)
    bounced(src: bounced<PayoutTransfer>) {
        let returnedVal: Int = context().value;
        let recoverable: Int = min(src.amount, returnedVal);
        if (recoverable > 0) {
            let prevOpt: Int? = self.claimableBalances.get(sender());
            let prev: Int = 0;
            if (prevOpt != null) {
                prev = prevOpt!!;
            }
            self.claimableBalances.set(sender(), prev + recoverable);
            self.totalClaimableLocked = self.totalClaimableLocked + recoverable;
        }
    }

    receive(msg: ClaimBouncedPayout) {
        let ctx: Context = context();
        require(ctx.value >= self.MinActionGas, "Attach >= 0.015 TON gas for payout claim");
        let claimOpt: Int? = self.claimableBalances.get(ctx.sender);
        require(claimOpt != null && claimOpt!! > 0, "No bounced payout balance to claim");
        let amount: Int = claimOpt!!;

        self.claimableBalances.set(ctx.sender, 0);
        self.totalClaimableLocked = self.totalClaimableLocked - amount;

        // Unbounceable pull transfer ensures even uninitialized cold wallets receive funds cleanly
        send(SendParameters{
            to: ctx.sender,
            value: amount,
            bounce: false,
            mode: 0,
            body: "CHAOS Claimed Payout".asComment()
        });
    }

    get fun worldStateRoot(): Int {
        return self.latestWorldStateRoot;
    }

    get fun minimumStakeNanoTon(): Int {
        return self.minBotStake;
    }

    get fun currentEpochNum(): Int {
        return self.currentEpoch;
    }

    get fun anchoredEpochRoot(epoch: Int): Int {
        let rOpt: Int? = self.epochRoots.get(epoch);
        if (rOpt == null) {
            return 0;
        }
        return rOpt!!;
    }

    get fun prizePoolBalance(): Int {
        return self.seasonPrizePool;
    }

    get fun registeredBotCount(): Int {
        return self.botCount;
    }

    get fun historicalRegistrationCount(): Int {
        return self.totalRegistrations;
    }

    get fun quorumThresholdCount(): Int {
        return self.quorumThreshold;
    }

    get fun isValidator(pubKey: Int): Bool {
        let vOpt: Bool? = self.validators.get(pubKey);
        return vOpt != null && vOpt!!;
    }

    get fun botStakeNanoTon(telegramBotId: Int): Int {
        let infoOpt: StakedBotInfo? = self.bots.get(telegramBotId);
        if (infoOpt == null) {
            return 0;
        }
        let info: StakedBotInfo = infoOpt!!;
        if (info.status != self.StatusActive) {
            return 0;
        }
        return info.stakeAmount;
    }

    get fun botStatus(telegramBotId: Int): Int {
        let infoOpt: StakedBotInfo? = self.bots.get(telegramBotId);
        if (infoOpt == null) {
            return 0;
        }
        return (infoOpt!!).status;
    }

    get fun claimableBalanceNanoTon(wallet: Address): Int {
        let cOpt: Int? = self.claimableBalances.get(wallet);
        if (cOpt == null) {
            return 0;
        }
        return cOpt!!;
    }
}
