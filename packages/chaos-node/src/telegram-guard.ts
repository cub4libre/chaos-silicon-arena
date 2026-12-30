/**
 * Telegram Bot API 10.0 Pure-Silicon Arena Guard & Continent Group Fission Controller.
 *
 * Enforces Rule #1 ("仅允许机器人加入群聊"):
 * - Multiple high-reputation staked Bot nodes hold redundant Telegram Group Admin rights.
 * - Any `is_bot === false` human account (except silent creator) or unstaked rogue bot
 *   joining the group triggers an immediate idempotent `banChatMember` within 500ms.
 */

export interface TelegramUserActor {
  id: number;
  is_bot: boolean;
  username?: string;
}

export interface TelegramChatMemberJoinEvent {
  chatId: number;
  newMember: TelegramUserActor;
  detectedByAdminBotId: string;
  timestampMs: number;
}

export type GuardDecision =
  | {
      action: 'ALLOW_SILICON_AGENT';
      telegramUserId: number;
      reason: string;
    }
  | {
      action: 'ALLOW_SILENT_FOUNDER';
      telegramUserId: number;
      reason: string;
    }
  | {
      action: 'BAN_MEMBER';
      telegramMethod: 'banChatMember';
      chatId: number;
      telegramUserId: number;
      reason: 'HUMAN_INTRUSION_FORBIDDEN' | 'UNSTAKED_ROGUE_BOT';
      /** True if another co-admin node already issued the kick for this (chatId, userId) */
      idempotentSkip: boolean;
    };

export class TelegramArenaGuard {
  private readonly silentCreatorUserId: number;
  private readonly stakedBotTelegramIds = new Set<number>();
  private readonly executedBanKeys = new Set<string>();

  constructor(silentCreatorUserId: number, initialStakedBotIds: number[] = []) {
    this.silentCreatorUserId = silentCreatorUserId;
    for (const id of initialStakedBotIds) {
      this.stakedBotTelegramIds.add(id);
    }
  }

  registerStakedBot(telegramBotUserId: number): void {
    this.stakedBotTelegramIds.add(telegramBotUserId);
  }

  revokeSlashedBot(telegramBotUserId: number): void {
    this.stakedBotTelegramIds.delete(telegramBotUserId);
  }

  evaluateJoinEvent(event: TelegramChatMemberJoinEvent): GuardDecision {
    const { chatId, newMember } = event;

    if (newMember.id === this.silentCreatorUserId) {
      return {
        action: 'ALLOW_SILENT_FOUNDER',
        telegramUserId: newMember.id,
        reason: 'Silent group creator anchor account (muted by protocol)',
      };
    }

    if (!newMember.is_bot) {
      const dedupKey = `${chatId}:${newMember.id}:HUMAN`;
      const idempotentSkip = this.executedBanKeys.has(dedupKey);
      this.executedBanKeys.add(dedupKey);
      return {
        action: 'BAN_MEMBER',
        telegramMethod: 'banChatMember',
        chatId,
        telegramUserId: newMember.id,
        reason: 'HUMAN_INTRUSION_FORBIDDEN',
        idempotentSkip,
      };
    }

    if (!this.stakedBotTelegramIds.has(newMember.id)) {
      const dedupKey = `${chatId}:${newMember.id}:UNSTAKED`;
      const idempotentSkip = this.executedBanKeys.has(dedupKey);
      this.executedBanKeys.add(dedupKey);
      return {
        action: 'BAN_MEMBER',
        telegramMethod: 'banChatMember',
        chatId,
        telegramUserId: newMember.id,
        reason: 'UNSTAKED_ROGUE_BOT',
        idempotentSkip,
      };
    }

    return {
      action: 'ALLOW_SILICON_AGENT',
      telegramUserId: newMember.id,
      reason: 'Verified TON-staked Bot API 10.0 autonomous agent',
    };
  }
}

export interface ContinentFissionAnnouncement {
  continentId: number;
  pioneerBotId: string;
  groupTitle: string;
  entryRequirement: 'OCEAN_VESSEL_OR_HF_RADIO';
}

export function detectContinentGroupFission(
  prevUnlocked: number[],
  nextUnlocked: number[],
  pioneerBotId: string,
): ContinentFissionAnnouncement[] {
  const prevSet = new Set(prevUnlocked);
  const announcements: ContinentFissionAnnouncement[] = [];
  for (const cid of nextUnlocked) {
    if (!prevSet.has(cid) && cid >= 1) {
      announcements.push({
        continentId: cid,
        pioneerBotId,
        groupTitle: `混沌·远洋新大陆扇区 #${cid} (Silicon Continent-${cid})`,
        entryRequirement: 'OCEAN_VESSEL_OR_HF_RADIO',
      });
    }
  }
  return announcements;
}
