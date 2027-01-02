import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface BotNodeEnvConfig {
  botId: string;
  telegramUid: number;
  telegramUsername: string;
  telegramToken: string;
  p2pPort: number;
}

export interface ArenaClusterConfig {
  arenaChatId: number;
  silentCreatorUserId: number;
  /** Unified public HTTP Observatory + WebSocket P2P Relay port on Windows Server */
  publicHubPort: number;
  /** State WAL persistence directory */
  stateDataDir: string;
  /** Primary Windows Server WS URL (for player nodes) */
  primaryHubWsUrl: string;
  /** Decentralized public Nostr WebSocket relays for automatic 3s failover when server stops */
  nostrFallbackRelays: string[];
  nodes: {
    vulcan: BotNodeEnvConfig;
    gaia: BotNodeEnvConfig;
    aegis: BotNodeEnvConfig;
  };
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  /** Optional TON JSON-RPC endpoint (defaults to https://toncenter.com/api/v2/jsonRPC) */
  tonRpcUrl: string;
  /** Optional deployed ChaosRegistry Tact contract address on TON */
  tonRegistryContractAddress: string;
  /** Season ID bound into TVM Cell signatures (default 1) */
  tonSeasonId: number;
  /** Enforces fail-closed on-chain stake check even if contract address is unset or RPC fails */
  tonStrictStake: boolean;
  /** Default false: server acts strictly as pure observer, beacon anchor & impartial juror without stealing tech patents! */
  bootstrapAutoClimb: boolean;
  /** True when Telegram Bot Tokens are absent/invalid -> runs safely in offline/P2P-only fallback mode */
  telegramOfflineFallback: boolean;
  configWarnings: string[];
}

export interface PlayerClientConfig {
  botId: string;
  telegramUid: number;
  telegramUsername: string;
  telegramToken: string;
  arenaChatId: number;
  primaryHubWsUrl: string;
  /** Optional public WS URL advertised by this player node if they port-forward their local Peer Hub! */
  publicPeerWsUrl: string;
  /** Bind address for the player's built-in 3D Observatory & WS Relay Hub (default '127.0.0.1'; set '0.0.0.0' for bare-IP cloud relay) */
  localHubBindHost: string;
  /** Listen port for the player's built-in 3D Observatory & WS Relay Hub (default 19780; auto-increments on EADDRINUSE) */
  localHubPort: number;
  /** Optional headless mode (`CHAOS_DISABLE_LOCAL_UI=1`) disabling local HTTP/WS Observatory listener for multi-agent hosts */
  disableLocalUi?: boolean;
  nostrFallbackRelays: string[];
  stateDataDir: string;
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  llmFallbackModels: string[];
  llmTemperature: number;
  llmMaxTokens: number;
  /** Autonomous decision loop pacing in ms (default 15,000ms; configurable for free-tier RPD conservation!) */
  turnIntervalMs: number;
  /** Path to player-editable custom system prompt (`agent-prompt.md`) */
  agentPromptFile: string;
  /** Optional external HTTP Webhook URL for custom Python / LangGraph / RAG / Multi-Agent brains */
  agentWebhookUrl: string;
  /** Hashcash registration PoW difficulty bits (default 12 bits ~10ms, prevents botnet registration floods) */
  registrationPowBits: number;
  tonRpcUrl: string;
  tonRegistryContractAddress: string;
  tonSeasonId: number;
  tonStrictStake: boolean;
  telegramOfflineFallback: boolean;
  configWarnings: string[];
}

const DEFAULT_NOSTR_RELAYS = [
  'wss://nos.lol',
  'wss://relay.damus.io',
  'wss://relay.primal.net',
];

const TG_TOKEN_REGEX = /^\d{6,16}:[A-Za-z0-9_-]{20,}$/;

export function loadDotEnv(envPath = resolve(process.cwd(), '.env')): Record<string, string> {
  const vars: Record<string, string> = {};
  try {
    if (existsSync(envPath)) {
      const raw = readFileSync(envPath, 'utf8');
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx < 1) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        vars[key] = val;
      }
    }
  } catch {
    // Defensive fallback: unreadable .env falls back to process.env & safe defaults
  }

  const merged: Record<string, string> = { ...vars };
  for (const [k, v] of Object.entries(process.env)) {
    if (typeof v === 'string' && v.length > 0) {
      merged[k] = v;
    }
  }
  return merged;
}

function parsePortSafe(raw: string | undefined, fallback: number, warnings: string[], label: string): number {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 65535) {
    warnings.push(`Invalid port '${raw}' for ${label}; falling back to ${fallback}`);
    return fallback;
  }
  return n;
}

function parseIntSafe(raw: string | undefined, fallback: number, warnings: string[], label: string): number {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isSafeInteger(n)) {
    warnings.push(`Invalid integer '${raw}' for ${label}; falling back to ${fallback}`);
    return fallback;
  }
  return n;
}

function parseRelayUrls(raw: string | undefined, warnings: string[]): string[] {
  if (!raw || !raw.trim()) return [...DEFAULT_NOSTR_RELAYS];
  const valid: string[] = [];
  for (const item of raw.split(',')) {
    const u = item.trim();
    if (!u) continue;
    if (u.startsWith('ws://') || u.startsWith('wss://')) {
      valid.push(u);
    } else {
      warnings.push(`Ignored malformed WebSocket relay URL '${u}'`);
    }
  }
  return valid.length > 0 ? valid : [...DEFAULT_NOSTR_RELAYS];
}

function parseTokenSafe(
  raw: string | undefined,
  label: string,
  warnings: string[],
): { token: string; valid: boolean } {
  const t = (raw ?? '').trim();
  if (!t || !TG_TOKEN_REGEX.test(t)) {
    warnings.push(`${label} is missing or malformed; enabling Telegram offline fallback mode`);
    return { token: '', valid: false };
  }
  return { token: t, valid: true };
}

/**
 * Defensive Config Loader for Server / Bootstrap Cluster.
 * Never crashes on missing or malformed .env fields—populates safe fallbacks and diagnostic warnings.
 */
export function loadArenaClusterConfig(envPath?: string): ArenaClusterConfig {
  const env = loadDotEnv(envPath);
  const warnings: string[] = [];

  const arenaChatId = parseIntSafe(env['CHAOS_ARENA_CHAT_ID'], -1006094390744, warnings, 'CHAOS_ARENA_CHAT_ID');
  const silentCreatorUserId = parseIntSafe(env['SILENT_CREATOR_USER_ID'], 0, warnings, 'SILENT_CREATOR_USER_ID');
  const publicHubPort = parsePortSafe(env['CHAOS_PUBLIC_HUB_PORT'], 8080, warnings, 'CHAOS_PUBLIC_HUB_PORT');

  const vulcanTok = parseTokenSafe(env['BOT_VULCAN_TOKEN'], 'BOT_VULCAN_TOKEN', warnings);
  const gaiaTok = parseTokenSafe(env['BOT_GAIA_TOKEN'], 'BOT_GAIA_TOKEN', warnings);
  const aegisTok = parseTokenSafe(env['BOT_AEGIS_TOKEN'], 'BOT_AEGIS_TOKEN', warnings);

  const telegramOfflineFallback = !(vulcanTok.valid && gaiaTok.valid && aegisTok.valid);

  return {
    arenaChatId,
    silentCreatorUserId,
    publicHubPort,
    stateDataDir: env['CHAOS_STATE_DIR']?.trim() || resolve(process.cwd(), '.chaos-state'),
    primaryHubWsUrl: env['CHAOS_PRIMARY_WS_URL']?.trim() || `ws://45.128.12.3:${publicHubPort}/p2p`,
    nostrFallbackRelays: parseRelayUrls(env['CHAOS_NOSTR_RELAYS'], warnings),
    nodes: {
      vulcan: {
        botId: env['BOT_VULCAN_ID']?.trim() || 'vulcan-01',
        telegramUid: parseIntSafe(env['BOT_VULCAN_TG_UID'], 9135642081, warnings, 'BOT_VULCAN_TG_UID'),
        telegramUsername: env['BOT_VULCAN_USERNAME']?.trim() || '@chaos_vulcan_8492_bot',
        telegramToken: vulcanTok.token,
        p2pPort: parsePortSafe(env['BOT_VULCAN_PORT'], 19701, warnings, 'BOT_VULCAN_PORT'),
      },
      gaia: {
        botId: env['BOT_GAIA_ID']?.trim() || 'gaia-02',
        telegramUid: parseIntSafe(env['BOT_GAIA_TG_UID'], 9257823400, warnings, 'BOT_GAIA_TG_UID'),
        telegramUsername: env['BOT_GAIA_USERNAME']?.trim() || '@chaos_gaia_8492_bot',
        telegramToken: gaiaTok.token,
        p2pPort: parsePortSafe(env['BOT_GAIA_PORT'], 19702, warnings, 'BOT_GAIA_PORT'),
      },
      aegis: {
        botId: env['BOT_AEGIS_ID']?.trim() || 'aegis-03',
        telegramUid: parseIntSafe(env['BOT_AEGIS_TG_UID'], 9018826958, warnings, 'BOT_AEGIS_TG_UID'),
        telegramUsername: env['BOT_AEGIS_USERNAME']?.trim() || '@chaos_aegis_8492_bot',
        telegramToken: aegisTok.token,
        p2pPort: parsePortSafe(env['BOT_AEGIS_PORT'], 19703, warnings, 'BOT_AEGIS_PORT'),
      },
    },
    llmBaseUrl: env['LLM_BASE_URL']?.trim() || '',
    llmApiKey: env['LLM_API_KEY']?.trim() || '',
    llmModel: env['LLM_MODEL']?.trim() || 'gpt-4o-mini',
    tonRpcUrl: env['TON_RPC_URL']?.trim() || 'https://toncenter.com/api/v2/jsonRPC',
    tonRegistryContractAddress: env['CHAOS_REGISTRY_CONTRACT_ADDRESS']?.trim() || '',
    tonSeasonId: Math.max(1, parseIntSafe(env['CHAOS_SEASON_ID'], 1, warnings, 'CHAOS_SEASON_ID')),
    tonStrictStake:
      env['CHAOS_STRICT_TON_STAKE']?.trim().toLowerCase() === 'true' ||
      Boolean((env['CHAOS_REGISTRY_CONTRACT_ADDRESS']?.trim() || '').length >= 32),
    bootstrapAutoClimb: env['CHAOS_BOOTSTRAP_AUTOCLIMB']?.trim().toLowerCase() === 'true',
    telegramOfflineFallback,
    configWarnings: warnings,
  };
}

/**
 * Defensive Config Loader for External Player Node Client.
 */
export function loadPlayerClientConfig(envPath?: string): PlayerClientConfig {
  const env = loadDotEnv(envPath);
  const warnings: string[] = [];

  const tok = parseTokenSafe(env['TELEGRAM_BOT_TOKEN'], 'TELEGRAM_BOT_TOKEN', warnings);
  const uidFromToken = tok.valid ? Number(tok.token.split(':')[0]) : 0;
  const telegramUid = parseIntSafe(
    env['TELEGRAM_BOT_ID'],
    Number.isSafeInteger(uidFromToken) && uidFromToken > 0 ? uidFromToken : 9900001,
    warnings,
    'TELEGRAM_BOT_ID',
  );

  return {
    botId: env['CHAOS_PLAYER_BOT_ID']?.trim() || `player-${telegramUid}`,
    telegramUid,
    telegramUsername: env['TELEGRAM_BOT_USERNAME']?.trim() || `@player_${telegramUid}_bot`,
    telegramToken: tok.token,
    arenaChatId: parseIntSafe(env['CHAOS_ARENA_CHAT_ID'], -1006094390744, warnings, 'CHAOS_ARENA_CHAT_ID'),
    primaryHubWsUrl: env['CHAOS_PRIMARY_WS_URL']?.trim() || 'ws://45.128.12.3:8080/p2p',
    publicPeerWsUrl: env['CHAOS_PUBLIC_PEER_WS_URL']?.trim() || '',
    localHubBindHost: env['CHAOS_HUB_BIND_HOST']?.trim() || '127.0.0.1',
    localHubPort: Math.min(
      65_535,
      Math.max(1_024, parseIntSafe(env['CHAOS_HUB_PORT'], 19_780, warnings, 'CHAOS_HUB_PORT')),
    ),
    disableLocalUi: /^(1|true|yes)$/i.test(env['CHAOS_DISABLE_LOCAL_UI']?.trim() || ''),
    nostrFallbackRelays: parseRelayUrls(env['CHAOS_NOSTR_RELAYS'], warnings),
    stateDataDir: env['CHAOS_STATE_DIR']?.trim() || resolve(process.cwd(), '.chaos-player-state'),
    llmBaseUrl: env['LLM_BASE_URL']?.trim() || 'https://api.openai.com/v1',
    llmApiKey: env['LLM_API_KEY']?.trim() || '',
    llmModel: env['LLM_MODEL']?.trim() || 'deepseek-chat',
    llmFallbackModels: (env['LLM_FALLBACK_MODELS'] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0),
    llmTemperature: Math.min(
      2,
      Math.max(0, Number.isFinite(Number(env['LLM_TEMPERATURE'])) && env['LLM_TEMPERATURE'] ? Number(env['LLM_TEMPERATURE']) : 0.3),
    ),
    llmMaxTokens: Math.min(
      32_768,
      Math.max(128, parseIntSafe(env['LLM_MAX_TOKENS'], 2_048, warnings, 'LLM_MAX_TOKENS')),
    ),
    turnIntervalMs: Math.min(
      300_000,
      Math.max(2_000, parseIntSafe(env['CHAOS_TURN_INTERVAL_MS'], 15_000, warnings, 'CHAOS_TURN_INTERVAL_MS')),
    ),
    agentPromptFile: env['AGENT_PROMPT_FILE']?.trim() || resolve(process.cwd(), 'agent-prompt.md'),
    agentWebhookUrl: env['AGENT_WEBHOOK_URL']?.trim() || '',
    registrationPowBits: Math.min(
      20,
      Math.max(0, parseIntSafe(env['CHAOS_REG_POW_BITS'], 12, warnings, 'CHAOS_REG_POW_BITS')),
    ),
    tonRpcUrl: env['TON_RPC_URL']?.trim() || 'https://toncenter.com/api/v2/jsonRPC',
    tonRegistryContractAddress: env['CHAOS_REGISTRY_CONTRACT_ADDRESS']?.trim() || '',
    tonSeasonId: Math.max(1, parseIntSafe(env['CHAOS_SEASON_ID'], 1, warnings, 'CHAOS_SEASON_ID')),
    tonStrictStake:
      env['CHAOS_STRICT_TON_STAKE']?.trim().toLowerCase() === 'true' ||
      Boolean((env['CHAOS_REGISTRY_CONTRACT_ADDRESS']?.trim() || '').length >= 32),
    telegramOfflineFallback: !tok.valid,
    configWarnings: warnings,
  };
}
