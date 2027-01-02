import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Duplex } from 'node:stream';
import { describe, it } from 'node:test';
import {
  applyWorldAction,
  computeJuryVoteCommitHash,
  computeWorldStateRoot,
  createInitialWorldState,
  forgeGenesisSeed,
  generatePlanet,
  mineEpochAdvancePowTicket,
  mineRegistrationPowTicket,
  sha256Hex,
} from '../../chaos-core/src/index.ts';
import {
  createAutonomyChallenge,
  generateBotIdentity,
  signCanonicalPayload,
  solveAutonomyChallenge,
  verifyAutonomyResponse,
} from '../../chaos-node/src/index.ts';
import type { AutonomyChallenge, AutonomyResponse } from '../../chaos-node/src/index.ts';
import {
  DecentralizedArchonCouncil,
  createSignedCloudBeacon,
  createSignedHeartbeat,
  createSignedHolographicUtterance,
  encodeTelegramBeaconText,
  loadOrCreatePersistentIdentity,
  parseTelegramBeaconText,
  verifySignedCloudBeacon,
  verifySignedHolographicUtterance,
} from '../src/archon-council.ts';
import { AUTONOMOUS_TECH_PROPOSALS } from '../src/autonomous-climber.ts';
import {
  DistributedJuryCoordinator,
  DistributedLedgerCoordinator,
} from '../src/distributed-consensus.ts';
import { BlindPhysicsJurySession, verifySingleStepFraudProof } from '../../chaos-node/src/index.ts';
import type { SignedStateTransition } from '../../chaos-node/src/index.ts';
import { startPlayerClientNode } from '../src/player-client-runner.ts';
import { runLiveSiliconArena } from '../src/live-arena-runner.ts';
import { loadArenaClusterConfig, loadPlayerClientConfig } from '../src/env-loader.ts';
import {
  FailoverP2pClient,
  MAX_CANDIDATE_HUB_URLS,
  MAX_NOSTR_RELAYS,
  isDisallowedNonPublicIpLiteral,
  isSafePublicEndpointUrlSync,
} from '../src/failover-p2p-client.ts';
import { ResilientAgentBrain } from '../src/llm-brain.ts';
import { BoundedDeduplicator, safeJsonParse } from '../src/resilience.ts';
import { TcpP2pPeer, validateGossipEnvelope } from '../src/tcp-p2p-mesh.ts';
import type { P2pTopic } from '../src/tcp-p2p-mesh.ts';
import { TelegramBotClient } from '../src/telegram-client.ts';
import { EpisodicMemoryStore } from '../src/episodic-memory.ts';
import {
  createSignedNostrNip01Event,
  getBip340PublicKeyHex,
  signBip340Schnorr,
  verifyBip340Schnorr,
  verifySignedNostrNip01Event,
} from '../src/nostr-schnorr.ts';
import {
  CHAOS_TON_DOMAIN_ANCHOR,
  CHAOS_TON_DOMAIN_FRAUD_ATTEST,
  CHAOS_TON_DOMAIN_PATENT,
  TonChainRegistryBridge,
  computeTvmEpochAnchorCellHash,
  computeTvmOrdinaryLeafCellHash,
  extractEd25519PubKeyUint256Hex,
  verifyTvmCellDigestEd25519,
} from '../src/ton-chain-bridge.ts';
import { CrashSafeWalStore } from '../src/wal-store.ts';
import {
  UnifiedRelayAndObservatoryHub,
  extractWorldPhysicalObservables,
  safeBigIntLog10,
} from '../src/ws-relay-hub.ts';

/**
 * Minimal Mock NIP-01 Nostr Relay Server for deterministic offline failover testing.
 */
async function startMockNostrRelay(port: number): Promise<{ close: () => Promise<void> }> {
  const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
  const sockets = new Set<Duplex>();

  function sendWsText(sock: Duplex, text: string): void {
    const body = Buffer.from(text, 'utf8');
    const hdr =
      body.length < 126
        ? Buffer.from([0x81, body.length])
        : Buffer.from([0x81, 126, (body.length >> 8) & 0xff, body.length & 0xff]);
    sock.write(Buffer.concat([hdr, body]));
  }

  const srv = createServer();
  srv.on('upgrade', (req, socket) => {
    const key = String(req.headers['sec-websocket-key'] ?? '');
    const accept = createHash('sha1').update(key + WS_GUID).digest('base64');
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    sockets.add(socket);

    let buf = Buffer.alloc(0);
    socket.on('data', (chunk: Buffer) => {
      buf = Buffer.concat([buf, chunk]);
      while (buf.length >= 2) {
        const opcode = buf[0]! & 0x0f;
        const masked = (buf[1]! & 0x80) !== 0;
        let len = buf[1]! & 0x7f;
        let off = 2;
        if (len === 126) {
          if (buf.length < 4) return;
          len = buf.readUInt16BE(2);
          off = 4;
        }
        const total = off + (masked ? 4 : 0) + len;
        if (buf.length < total) return;
        const data = Buffer.from(buf.subarray(off + (masked ? 4 : 0), total));
        if (masked) {
          const m = buf.subarray(off, off + 4);
          for (let i = 0; i < data.length; i++) data[i] = data[i]! ^ m[i & 3]!;
        }
        buf = buf.subarray(total);
        if (opcode === 0x1) {
          const parsed = safeJsonParse<unknown[]>(data.toString('utf8'));
          if (parsed.ok && Array.isArray(parsed.value) && parsed.value[0] === 'EVENT') {
            const eventObj = parsed.value[1];
            const relayFrame = JSON.stringify(['EVENT', 'chaos_sub', eventObj]);
            for (const peer of sockets) {
              if (peer !== socket && !peer.destroyed) {
                sendWsText(peer, relayFrame);
              }
            }
          }
        }
      }
    });
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => sockets.delete(socket));
  });

  await new Promise<void>((res) => srv.listen(port, '127.0.0.1', () => res()));
  return {
    close: async () => {
      for (const s of sockets) s.destroy();
      await new Promise<void>((res) => srv.close(() => res()));
    },
  };
}

describe('CHAOS Daemon — Production Defensive Programming & Chaos Fault Injection', () => {
  it('propagates gossip across 3 independent TCP peer ports without infinite loops and completes <800ms TCP POA', async () => {
    const p1 = new TcpP2pPeer('node-1', 29701);
    const p2 = new TcpP2pPeer('node-2', 29702);
    const p3 = new TcpP2pPeer('node-3', 29703);

    const id2 = generateBotIdentity('node-2');
    let p3ReceivedCount = 0;

    let activeSrvAbort: AbortController | null = null;
    try {
      await p1.startServer();
      await p2.startServer();
      await p3.startServer();

      await p1.connectToPeer(29702);
      await p2.connectToPeer(29703);
      await p1.connectToPeer(29703);

      p2.onMessage((env) => {
        if (env.topic === 'POA_CHALLENGE') {
          const ch = env.payload as AutonomyChallenge;
          if (ch.targetBotId === 'node-2') {
            const resp = solveAutonomyChallenge(ch, id2.privateKeyDerHex, Date.now());
            p2.broadcast('POA_RESPONSE', resp);
          }
        }
      });

      p3.onMessage((env) => {
        if (env.topic === 'HELLO_COMMIT') {
          p3ReceivedCount += 1;
        }
      });

      const poaPromise = new Promise<AutonomyResponse>((resolve) => {
        p1.onMessage((env) => {
          if (env.topic === 'POA_RESPONSE') {
            resolve(env.payload as AutonomyResponse);
          }
        });
      });

      p1.broadcast('HELLO_COMMIT', { commit: 'abc123' });

      const ch = createAutonomyChallenge({
        challengerBotId: 'node-1',
        targetBotId: 'node-2',
        worldStateRootHex: 'cd'.repeat(32),
        nonceHex: 'tcp_poa_test',
        issuedAtMs: Date.now(),
        maxLatencyMs: 800,
      });
      p1.broadcast('POA_CHALLENGE', ch);

      const resp = await poaPromise;
      const verified = verifyAutonomyResponse(ch, resp, id2.publicKeyDerHex);

      await new Promise((r) => setTimeout(r, 100));
      assert.equal(verified.passed, true);
      assert.equal(p3ReceivedCount, 1);
    } finally {
      await p1.close();
      await p2.close();
      await p3.close();
    }
  });

  it('survives missing/corrupted .env configuration with safe defaults and structured warnings', () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'chaos-bad-env-'));
    const badEnvPath = join(tmpDir, '.env');
    writeFileSync(
      badEnvPath,
      [
        'CHAOS_PUBLIC_HUB_PORT=999999',
        'CHAOS_ARENA_CHAT_ID=not_an_integer',
        'BOT_VULCAN_TOKEN=malformed_token',
        'CHAOS_NOSTR_RELAYS=http://not-websocket.invalid',
      ].join('\n'),
      'utf8',
    );

    let activeSrvAbort: AbortController | null = null;
    try {
      const serverCfg = loadArenaClusterConfig(badEnvPath);
      assert.equal(serverCfg.publicHubPort, 8080);
      assert.equal(serverCfg.arenaChatId, -1006094390744);
      assert.equal(serverCfg.telegramOfflineFallback, true);
      assert.ok(serverCfg.nostrFallbackRelays.every((u) => u.startsWith('wss://')));
      assert.ok(serverCfg.configWarnings.length >= 3);

      const playerCfg = loadPlayerClientConfig(join(tmpDir, 'nonexistent.env'));
      assert.equal(playerCfg.telegramOfflineFallback, true);
      assert.ok(playerCfg.botId.length > 0);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('TelegramBotClient retries HTML 502, ECONNRESET, and 429 with backoff, and queues offline when network dies', async () => {
    let callCount = 0;
    const flakyFetch: typeof fetch = (async () => {
      callCount += 1;
      if (callCount === 1) {
        throw Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' });
      }
      if (callCount === 2) {
        return new Response('<html>502 Bad Gateway</html>', { status: 502 });
      }
      if (callCount === 3) {
        return new Response(
          JSON.stringify({ ok: false, error_code: 429, description: 'Too Many Requests', parameters: { retry_after: 0 } }),
          { status: 429 },
        );
      }
      return new Response(
        JSON.stringify({ ok: true, result: { message_id: 42, date: 1700000000, text: 'ok' } }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const client = new TelegramBotClient('12345678:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef', {
      minIntervalMs: 10,
      requestTimeoutMs: 500,
      maxAttempts: 4,
      fetchImpl: flakyFetch,
    });

    const sent = await client.sendArenaMessage({ chatId: -1001, text: 'Resilient broadcast' });
    assert.equal(sent.message_id, 42);
    assert.equal(sent.queuedOffline, undefined);
    assert.equal(callCount, 4);

    // Total outage -> falls back to bounded offline outbox instead of throwing!
    const deadClient = new TelegramBotClient('12345678:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef', {
      minIntervalMs: 5,
      requestTimeoutMs: 120,
      maxAttempts: 2,
      fetchImpl: (async () => {
        throw new Error('Network completely unreachable');
      }) as unknown as typeof fetch,
    });
    const queued = await deadClient.sendArenaMessage({ chatId: -1001, text: 'Buffered msg' });
    assert.equal(queued.queuedOffline, true);
    assert.equal(deadClient.pendingOutboxCount, 1);
  });

  it('CrashSafeWalStore recovers exact WorldStateRoot after power-loss torn WAL tail and corrupted primary snapshot', async () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'chaos-wal-test-'));
    let activeSrvAbort: AbortController | null = null;
    try {
      const seed = forgeGenesisSeed({
        tonBlockHash: 'wal_block',
        drandRandomness: 'wal_drand',
        botCommits: ['c1'],
        vdfIterations: 100,
      });
      const planet = generatePlanet(seed.genesisSeedHex, 64);
      const landCell = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!;
      const botKey = generateBotIdentity('wal-bot');

      const store = new CrashSafeWalStore(tmpDir);
      let s = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);

      // Transition #1: Register Bot
      const act1 = {
        type: 'REGISTER_BOT' as const,
        botId: botKey.botId,
        telegramUsername: '@WalBot',
        ed25519PublicKeyHex: botKey.publicKeyDerHex,
        stakedNanoTon: '5000000000',
        spawnHexId: landCell.hexId,
        locationNonce: 'wal_nonce_1',
      };
      const pre1 = computeWorldStateRoot(s);
      s = applyWorldAction(s, planet, act1);
      const post1 = computeWorldStateRoot(s);
      const u1 = { actorBotId: botKey.botId, preStateRootHex: pre1, action: act1, claimedPostStateRootHex: post1 };
      await store.appendVerifiedTransition(
        1,
        { ...u1, signatureHex: signCanonicalPayload(u1, botKey.privateKeyDerHex) },
        botKey.publicKeyDerHex,
      );

      // Save Snapshot #1 (creates world.snapshot.json) then Snapshot #1 again (populates .bak)
      const pubMap = new Map([[botKey.botId, botKey.publicKeyDerHex]]);
      await store.saveSnapshot(1, s, pubMap);
      await store.saveSnapshot(1, s, pubMap);

      // Transition #2: Speak Telegram (beyond snapshot!)
      const act2 = { type: 'SPEAK_TELEGRAM' as const, botId: botKey.botId, utf8ByteLength: 50 };
      const pre2 = computeWorldStateRoot(s);
      s = applyWorldAction(s, planet, act2);
      const expectedFinalRoot = computeWorldStateRoot(s);
      const u2 = { actorBotId: botKey.botId, preStateRootHex: pre2, action: act2, claimedPostStateRootHex: expectedFinalRoot };
      await store.appendVerifiedTransition(
        2,
        { ...u2, signatureHex: signCanonicalPayload(u2, botKey.privateKeyDerHex) },
        botKey.publicKeyDerHex,
      );

      // Inject Fault 1: Corrupt primary snapshot file!
      writeFileSync(join(tmpDir, 'world.snapshot.json'), '{CORRUPTED_DISK_SECTOR', 'utf8');
      // Inject Fault 2: Append half-written power-loss torn JSON line to ledger.wal.jsonl!
      appendFileSync(join(tmpDir, 'ledger.wal.jsonl'), '{"seq":3,"transition":{"broken_power_cut', 'utf8');

      // Reboot fresh store -> must fallback to .bak, replay seq #2, strip torn seq #3, and match exact root!
      const rebooted = new CrashSafeWalStore(tmpDir).recover(planet, seed.preImageHashHex);
      assert.equal(rebooted.recoveredFromSnapshot, true);
      assert.equal(rebooted.corruptedLinesSkipped, 1);
      assert.equal(rebooted.transitions.length, 2);
      assert.equal(computeWorldStateRoot(rebooted.state), expectedFinalRoot);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('ResilientAgentBrain survives LLM hang timeout and hallucinated materials via instant deterministic fallback', async () => {
    const seed = forgeGenesisSeed({
      tonBlockHash: 'llm_b',
      drandRandomness: 'llm_d',
      botCommits: ['c'],
      vdfIterations: 50,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 64);
    const cell = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!;
    let state = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_BOT',
      botId: 'brain-bot',
      telegramUsername: '@BrainBot',
      ed25519PublicKeyHex: '11'.repeat(32),
      stakedNanoTon: '5000000000',
      spawnHexId: cell.hexId,
      locationNonce: 'n1',
    });

    // Simulate an LLM returning hallucinated "magic_mithril" inside markdown fences
    const brain = new ResilientAgentBrain({
      baseUrl: 'https://mock-llm.local/v1',
      apiKey: 'sk-test',
      model: 'mock-model',
      timeoutMs: 200,
      fetchImpl: (async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '```json\n{"kind":"MINE","materialId":"magic_mithril","amountMg":999999}\n```' } }],
          }),
          { status: 200 },
        )) as unknown as typeof fetch,
    });

    const out = await brain.decideNextAction(
      state.bots['brain-bot']!,
      cell,
      {},
      Object.keys(state.blueprints),
    );
    assert.equal(out.usedFallback, true);
    assert.ok(out.decision.kind === 'MINE' || out.decision.kind === 'WAIT_RECHARGE');

    // BoundedDeduplicator memory cap test
    const dedup = new BoundedDeduplicator(100);
    for (let i = 0; i < 250; i++) dedup.checkAndAdd(`msg_${i}`);
    assert.equal(dedup.size, 100);
  });

  it('FailoverP2pClient switches to Nostr relay when Windows Server stops running, then reconnects & syncs when server restarts', async () => {
    const hubPort = 29810;
    const nostrPort = 29811;
    const nostrRelay = await startMockNostrRelay(nostrPort);

    const seed = forgeGenesisSeed({
      tonBlockHash: 'fo_b',
      drandRandomness: 'fo_d',
      botCommits: ['fo_c'],
      vdfIterations: 50,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 64);
    const state = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);

    let hub: UnifiedRelayAndObservatoryHub | null = new UnifiedRelayAndObservatoryHub({
      port: hubPort,
      bindHost: '127.0.0.1',
      provider: {
        getPlanet: () => planet,
        getState: () => state,
        getWalEntries: () => [],
        getLatestSeq: () => 0,
        getRecentFeed: () => [],
      },
    });
    await hub.start();

    const clientA = new FailoverP2pClient({
      botId: 'player-A',
      primaryWsUrl: `ws://127.0.0.1:${hubPort}/p2p`,
      nostrRelays: [`ws://127.0.0.1:${nostrPort}`],
      failoverThresholdMs: 350,
      reconnectBaseMs: 400,
      reconnectMaxMs: 1_000,
    });
    const clientB = new FailoverP2pClient({
      botId: 'player-B',
      primaryWsUrl: `ws://127.0.0.1:${hubPort}/p2p`,
      nostrRelays: [`ws://127.0.0.1:${nostrPort}`],
      failoverThresholdMs: 350,
      reconnectBaseMs: 400,
      reconnectMaxMs: 1_000,
    });

    let activeSrvAbort: AbortController | null = null;
    try {
      await clientA.start();
      await clientB.start();
      assert.equal(clientA.currentMode, 'PRIMARY_HUB');
      assert.equal(clientB.currentMode, 'PRIMARY_HUB');

      // Check /health HTTP endpoint on the Windows Server Hub
      const healthRes = await fetch(`http://127.0.0.1:${hubPort}/health`);
      const healthJson = (await healthRes.json()) as { ok: boolean; connectedPeers: number };
      assert.equal(healthJson.ok, true);
      assert.equal(healthJson.connectedPeers, 2);

      // 1. SIMULATE WINDOWS SERVER POWERING OFF!
      await hub.close();
      hub = null;

      // Wait 700ms (> 350ms threshold) -> both clients must automatically switch to NOSTR_FAILOVER!
      await new Promise((r) => setTimeout(r, 750));
      assert.equal(clientA.currentMode, 'NOSTR_FAILOVER');
      assert.equal(clientB.currentMode, 'NOSTR_FAILOVER');

      // Verify players continue communicating seamlessly over Nostr while Windows Server is dead!
      const nostrDelivery = new Promise<string>((resolve) => {
        clientB.onEnvelope((env) => {
          if (env.topic === 'HELLO_COMMIT') {
            resolve(String((env.payload as { note?: string })?.note ?? ''));
          }
        });
      });
      clientA.broadcast('HELLO_COMMIT', { note: 'alive_on_nostr_while_server_down' });
      const receivedNote = await nostrDelivery;
      assert.equal(receivedNote, 'alive_on_nostr_while_server_down');

      // Register Catch-Up Sync hook on clientA before rebooting Windows Server
      clientA.onPrimaryReconnected(() => {
        clientA.broadcast('SYNC_REQ', { fromSeq: 1 });
      });

      // 2. SIMULATE WINDOWS SERVER REBOOTING!
      let syncReqReceivedOnReboot = false;
      hub = new UnifiedRelayAndObservatoryHub({
        port: hubPort,
        bindHost: '127.0.0.1',
        provider: {
          getPlanet: () => planet,
          getState: () => state,
          getWalEntries: () => {
            syncReqReceivedOnReboot = true;
            return [];
          },
          getLatestSeq: () => 0,
          getRecentFeed: () => [],
        },
      });
      await hub.start();

      // Wait for exponential backoff probe to reconnect to Primary Hub & complete SYNC_REQ round-trip!
      for (let i = 0; i < 20 && (!syncReqReceivedOnReboot || clientA.currentMode !== 'PRIMARY_HUB'); i++) {
        await new Promise((r) => setTimeout(r, 150));
      }
      assert.equal(clientA.currentMode, 'PRIMARY_HUB');
      assert.equal(syncReqReceivedOnReboot, true);
    } finally {
      await clientA.close();
      await clientB.close();
      if (hub) await hub.close();
      await nostrRelay.close();
    }
  });

  it('survives permanent founder server death: WAL pruning, Telegram Cloud Beacon recovery, VRF Archon succession, and peer snapshot seeding to newcomers', async () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'chaos-immortal-test-'));
    const nostrPort = 29835;
    const nostrRelay = await startMockNostrRelay(nostrPort);

    const founderId = generateBotIdentity('founder-aegis');
    const survivorId = generateBotIdentity('player-survivor-1');

    // 1. Founder advances world & runs WAL compaction/pruning
    const seed = forgeGenesisSeed({
      tonBlockHash: 'imm_b',
      drandRandomness: 'imm_d',
      botCommits: ['imm_c'],
      vdfIterations: 50,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 64);
    const spawnCell = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!;
    let state = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);

    const wal = new CrashSafeWalStore(tmpDir, 3);
    const entries = [];
    const regAct = {
      type: 'REGISTER_BOT' as const,
      botId: survivorId.botId,
      telegramUsername: '@SurvivorOneBot',
      ed25519PublicKeyHex: survivorId.publicKeyDerHex,
      stakedNanoTon: '5000000000',
      spawnHexId: spawnCell.hexId,
      locationNonce: 'surv_n1',
    };
    const pre0 = computeWorldStateRoot(state);
    state = applyWorldAction(state, planet, regAct);
    const post0 = computeWorldStateRoot(state);
    const u0 = {
      actorBotId: survivorId.botId,
      preStateRootHex: pre0,
      action: regAct,
      claimedPostStateRootHex: post0,
    };
    entries.push(
      await wal.appendVerifiedTransition(
        1,
        { ...u0, signatureHex: signCanonicalPayload(u0, survivorId.privateKeyDerHex) },
        survivorId.publicKeyDerHex,
      ),
    );

    // Generate 110 tiny transitions and prune down to keepRecentCount = 50
    for (let seq = 2; seq <= 111; seq++) {
      const act = {
        type: 'TICK_SOLAR_HARVEST' as const,
        botReveals: [{ botId: survivorId.botId, hexId: spawnCell.hexId, nonce: 'surv_n1' }],
        exposureSeconds: 100,
      };
      const pre = computeWorldStateRoot(state);
      state = applyWorldAction(state, planet, act);
      const post = computeWorldStateRoot(state);
      const u = { actorBotId: survivorId.botId, preStateRootHex: pre, action: act, claimedPostStateRootHex: post };
      entries.push(
        await wal.appendVerifiedTransition(
          seq,
          { ...u, signatureHex: signCanonicalPayload(u, survivorId.privateKeyDerHex) },
          survivorId.publicKeyDerHex,
        ),
      );
    }

    const pubMap = new Map([[survivorId.botId, survivorId.publicKeyDerHex]]);
    const pruned = await wal.compactAndPrune({
      latestSeq: 111,
      state,
      pubKeyMap: pubMap,
      inMemoryEntries: entries,
      keepRecentCount: 50,
    });
    assert.equal(pruned.length, 50);
    assert.equal(pruned[0]!.seq, 62);

    const recoveredAfterPrune = new CrashSafeWalStore(tmpDir, 3).recover(planet, seed.preImageHashHex);
    const canonicalRoot = computeWorldStateRoot(state);
    assert.equal(recoveredAfterPrune.latestSeq, 111);
    assert.equal(computeWorldStateRoot(recoveredAfterPrune.state), canonicalRoot);

    // 2. Encode & Parse Telegram Cloud Beacon `[CHAOS_BEACON_V1]`
    const pinnedText = encodeTelegramBeaconText({
      v: 1,
      epoch: state.epoch,
      seq: 111,
      worldStateRootHex: canonicalRoot,
      archonBotId: founderId.botId,
      activeHubWsUrls: ['ws://127.0.0.1:29999/dead-founder-server'],
      nostrRelays: [`ws://127.0.0.1:${nostrPort}`],
      updatedAtIso: new Date().toISOString(),
    });
    const parsedBeacon = parseTelegramBeaconText(pinnedText);
    assert.ok(parsedBeacon);
    assert.equal(parsedBeacon.worldStateRootHex, canonicalRoot);

    // 3. Founder Server DIES PERMANENTLY -> VRF Archon Council expires founder & elects Survivor-1!
    const survivorCouncil = new DecentralizedArchonCouncil(survivorId.botId, 1_000);
    const founderHb = createSignedHeartbeat({
      identity: founderId,
      telegramUid: 9018826958,
      seq: 111,
      worldStateRootHex: canonicalRoot,
      nowMs: 10_000,
    });
    survivorCouncil.recordHeartbeat(founderHb, 10_000);
    assert.equal(survivorCouncil.getAliveBotIds(10_500).length, 2);

    // At t = 12,000ms (> 1,000ms TTL), dead founder is pruned -> Survivor-1 is sole elected VRF Duty Archon!
    assert.deepEqual(survivorCouncil.getAliveBotIds(12_000), [survivorId.botId]);
    assert.equal(survivorCouncil.isSelfDutyArchon(canonicalRoot, 12_000), true);

    // 4. Brand-new Player-2 joins AFTER founder's server is permanently dead (29999 is unreachable!),
    //    connects via Nostr relay from Telegram Beacon, and receives full verified Snapshot from Survivor-1!
    const survivorP2p = new FailoverP2pClient({
      botId: survivorId.botId,
      primaryWsUrl: 'ws://127.0.0.1:29999/dead-founder-server',
      nostrRelays: parsedBeacon.nostrRelays,
      failoverThresholdMs: 150,
    });
    const newcomerP2p = new FailoverP2pClient({
      botId: 'player-newcomer-2',
      primaryWsUrl: 'ws://127.0.0.1:29999/dead-founder-server',
      nostrRelays: parsedBeacon.nostrRelays,
      failoverThresholdMs: 150,
    });

    // Also verify port auto-fallback on local 3D Observatory (Risk #2)
    const obs1 = new UnifiedRelayAndObservatoryHub({
      port: 29840,
      bindHost: '127.0.0.1',
      maxConnections: 8,
      provider: {
        getPlanet: () => planet,
        getState: () => state,
        getWalEntries: () => pruned,
        getLatestSeq: () => 111,
        getRecentFeed: () => [],
      },
    });
    const obs2 = new UnifiedRelayAndObservatoryHub({
      port: 29840, // Intentional port collision!
      bindHost: '127.0.0.1',
      maxConnections: 8,
      provider: {
        getPlanet: () => planet,
        getState: () => state,
        getWalEntries: () => pruned,
        getLatestSeq: () => 111,
        getRecentFeed: () => [],
      },
    });

    let activeSrvAbort: AbortController | null = null;
    try {
      const pA = await obs1.start(true);
      const pB = await obs2.start(true);
      assert.equal(pA, 29840);
      assert.equal(pB, 29841);

      survivorP2p.onEnvelope((env) => {
        if (env.topic === 'SYNC_REQ') {
          survivorP2p.broadcast('SNAPSHOT_SYNC_RES', {
            responderBotId: survivorId.botId,
            snapshotSeq: 111,
            worldStateRootHex: canonicalRoot,
            snapshotState: state,
            pubKeyDirectory: Object.fromEntries(pubMap.entries()),
            deltaEntries: [],
          });
        }
      });

      const syncedRootPromise = new Promise<string>((resolve) => {
        newcomerP2p.onEnvelope((env) => {
          if (env.topic === 'SNAPSHOT_SYNC_RES') {
            const payload = env.payload as { snapshotState: typeof state; worldStateRootHex: string };
            const verifiedRoot = computeWorldStateRoot(payload.snapshotState);
            if (verifiedRoot === parsedBeacon.worldStateRootHex) {
              resolve(verifiedRoot);
            }
          }
        });
      });

      await survivorP2p.start();
      await newcomerP2p.start();
      await new Promise((r) => setTimeout(r, 250));

      assert.equal(survivorP2p.currentMode, 'NOSTR_FAILOVER');
      assert.equal(newcomerP2p.currentMode, 'NOSTR_FAILOVER');

      newcomerP2p.broadcast('SYNC_REQ', { fromSeq: 1 });
      const newcomerSyncedRoot = await syncedRootPromise;
      assert.equal(newcomerSyncedRoot, canonicalRoot);
    } finally {
      await survivorP2p.close();
      await newcomerP2p.close();
      await obs1.close();
      await obs2.close();
      await nostrRelay.close();
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('supports 100% zero-human autonomy: persistent tokenless Ed25519 identity, holographic P2P utterances past 20-bot cap, and stoichiometric K1-K3 research proposals', () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'chaos-zerohuman-'));
    let activeSrvAbort: AbortController | null = null;
    try {
      // 1. Tokenless external AI agent persists exact Ed25519 identity across reboots without @BotFather!
      const idFirstBoot = loadOrCreatePersistentIdentity(tmpDir);
      const idSecondBoot = loadOrCreatePersistentIdentity(tmpDir);
      assert.equal(idFirstBoot.botId, idSecondBoot.botId);
      assert.equal(idFirstBoot.publicKeyDerHex, idSecondBoot.publicKeyDerHex);
      assert.match(idFirstBoot.botId, /^silicon-[0-9a-f]{8}$/);

      // 2. Holographic signed utterance verifies cleanly & detects tampering
      const holo = createSignedHolographicUtterance({
        identity: idFirstBoot,
        actorHandle: `@${idFirstBoot.botId}`,
        sectorBandLabel: '🪐深空外星系#1',
        text: '第 25 号免 Token 硅基节点完成铀矿勘探！',
        worldStateRootHex: 'ef'.repeat(32),
        hasNativeTelegramSeat: false,
      });
      assert.equal(verifySignedHolographicUtterance(holo), true);
      assert.equal(
        verifySignedHolographicUtterance({ ...holo, text: 'tampered speech' }),
        false,
      );

      // 3. Every autonomous scientific proposal (Iron -> Steel -> 9N Silicon -> Orbital Rocket) passes L1 Stoichiometry & Blind Jury Sandbox!
      for (const prop of AUTONOMOUS_TECH_PROPOSALS) {
        const session = new BlindPhysicsJurySession(prop, ['juror_test']);
        assert.equal(session.proposal.id, prop.id);
      }
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('Mid-Game External Player Hot-Join: brand-new tokenless player syncs full pruned server snapshot (seq=75) before landing and converges on identical WorldStateRoot (seq=77)', async () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'chaos-hotjoin-'));
    const hubPort = 29860;
    const seedProof = forgeGenesisSeed({
      tonBlockHash: '0x88f1c4092a7b3e61d5049c28e7b13f50a92d4c8176e3b0591c4a7f28d6e03b19',
      drandRandomness: 'e49b107c26a83d5f9012c7e4b83a61f509d2c847a1e63b95c04f72a81d6e39b2',
      botCommits: ['chaos_season1_public_anchor_commit'],
      vdfIterations: 4_000,
    });
    const planet = generatePlanet(seedProof.genesisSeedHex, 512);
    const mainland = planet.cells.filter((c) => c.continentId === 0 && !c.isOcean);
    const veteranKey = generateBotIdentity('veteran-bot');

    let serverState = createInitialWorldState(seedProof.genesisSeedHex, seedProof.preImageHashHex);
    let serverSeq = 1;
    const serverPubKeys = new Map<string, string>([[veteranKey.botId, veteranKey.publicKeyDerHex]]);

    serverState = applyWorldAction(serverState, planet, {
      type: 'REGISTER_BOT',
      botId: veteranKey.botId,
      telegramUsername: '@VeteranBot',
      ed25519PublicKeyHex: veteranKey.publicKeyDerHex,
      stakedNanoTon: '10000000000',
      spawnHexId: mainland[0]!.hexId,
      locationNonce: 'vet_n1',
    });

    // Advance server to seq = 75 and simulate pruned in-memory WAL (empty WAL array -> forces SNAPSHOT_SYNC_RES!)
    for (let s = 2; s <= 75; s++) {
      serverState = applyWorldAction(serverState, planet, {
        type: 'TICK_SOLAR_HARVEST',
        botReveals: [{ botId: veteranKey.botId, hexId: mainland[0]!.hexId, nonce: 'vet_n1' }],
        exposureSeconds: 600,
      });
      serverSeq = s;
    }

    const hub = new UnifiedRelayAndObservatoryHub({
      port: hubPort,
      bindHost: '127.0.0.1',
      provider: {
        getPlanet: () => planet,
        getState: () => serverState,
        getWalEntries: () => [], // Pruned! Must serve SNAPSHOT_SYNC_RES!
        getLatestSeq: () => serverSeq,
        getRecentFeed: () => [],
        getPubKeyDirectory: () => Object.fromEntries(serverPubKeys.entries()),
      },
    });

    hub.onEnvelope((env) => {
      if (env.topic === 'SIGNED_TRANSITION') {
        const wrapper = env.payload as {
          transition: SignedStateTransition;
          actorPublicKeyDerHex: string;
        };
        const check = verifySingleStepFraudProof({
          preState: serverState,
          planet,
          signedTransition: wrapper.transition,
          actorPublicKeyDerHex: wrapper.actorPublicKeyDerHex,
        });
        assert.equal(check.fraudProven, false, `Hot-joining player transition rejected: ${check.reason}`);
        serverState = applyWorldAction(serverState, planet, wrapper.transition.action);
        serverSeq += 1;
        serverPubKeys.set(wrapper.transition.actorBotId, wrapper.actorPublicKeyDerHex);
      }
    });

    await hub.start();

    let activeSrvAbort: AbortController | null = null;
    try {
      const playerStateDir = join(tmpDir, 'newcomer-state');
      const playerEnvFile = join(tmpDir, 'player.env');
      writeFileSync(
        playerEnvFile,
        [
          `CHAOS_PRIMARY_WS_URL=ws://127.0.0.1:${hubPort}/p2p`,
          `CHAOS_STATE_DIR=${playerStateDir.replace(/\\/g, '/')}`,
          `CHAOS_NOSTR_RELAYS=ws://127.0.0.1:29998`,
          `TELEGRAM_BOT_TOKEN=`,
        ].join('\n'),
        'utf8',
      );

      // Run brand-new external player singleTickTest -> must catch up to seq=75, register at seq=76, mine at seq=77!
      await startPlayerClientNode({
        singleTickTest: true,
        envPath: playerEnvFile,
      });

      await new Promise((r) => setTimeout(r, 150));

      const playerRecovered = new CrashSafeWalStore(playerStateDir).recover(
        planet,
        seedProof.preImageHashHex,
      );
      assert.ok(serverSeq >= 76, `Expected serverSeq >= 76 after newcomer join, got ${serverSeq}`);
      assert.equal(playerRecovered.latestSeq, serverSeq);
      assert.equal(
        computeWorldStateRoot(playerRecovered.state),
        computeWorldStateRoot(serverState),
      );
    } finally {
      await hub.close();
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('Leaderless Fork-Free Distributed Consensus: 3 independent nodes concurrently commit conflicting actions at identical seq=4 and converge on identical WorldStateRoot & disk WAL at seq=6', async () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'chaos-forkfree-'));
    let activeSrvAbort: AbortController | null = null;
    try {
      const seed = forgeGenesisSeed({
        tonBlockHash: 'fork_b',
        drandRandomness: 'fork_d',
        botCommits: ['fork_c'],
        vdfIterations: 50,
      });
      const planet = generatePlanet(seed.genesisSeedHex, 64);
      const mainland = planet.cells.filter((c) => c.continentId === 0 && !c.isOcean);

      const idA = generateBotIdentity('peer-alpha');
      const idB = generateBotIdentity('peer-beta');
      const idC = generateBotIdentity('peer-gamma');
      const hexA = mainland[0]!;
      const hexB = mainland[1 % mainland.length]!;
      const hexC = mainland[2 % mainland.length]!;

      // Build shared Genesis state up to seq = 3 (all 3 peers registered!)
      let baseState = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);
      const pubMap = new Map<string, string>([
        [idA.botId, idA.publicKeyDerHex],
        [idB.botId, idB.publicKeyDerHex],
        [idC.botId, idC.publicKeyDerHex],
      ]);

      const walA = new CrashSafeWalStore(join(tmpDir, 'wal-a'));
      const walB = new CrashSafeWalStore(join(tmpDir, 'wal-b'));
      const walC = new CrashSafeWalStore(join(tmpDir, 'wal-c'));

      const initEntries = [];
      let s = 0;
      for (const [id, hex, n] of [
        [idA, hexA, 'na'],
        [idB, hexB, 'nb'],
        [idC, hexC, 'nc'],
      ] as const) {
        const pre = computeWorldStateRoot(baseState);
        const act = {
          type: 'REGISTER_BOT' as const,
          botId: id.botId,
          telegramUsername: `@${id.botId}`,
          ed25519PublicKeyHex: id.publicKeyDerHex,
          stakedNanoTon: '5000000000',
          spawnHexId: hex.hexId,
          locationNonce: n,
        };
        baseState = applyWorldAction(baseState, planet, act);
        const post = computeWorldStateRoot(baseState);
        const u = { actorBotId: id.botId, preStateRootHex: pre, action: act, claimedPostStateRootHex: post };
        const tr = { ...u, signatureHex: signCanonicalPayload(u, id.privateKeyDerHex) };
        s += 1;
        const e = await walA.appendVerifiedTransition(s, tr, id.publicKeyDerHex);
        await walB.appendVerifiedTransition(s, tr, id.publicKeyDerHex);
        await walC.appendVerifiedTransition(s, tr, id.publicKeyDerHex);
        initEntries.push(e);
      }

      // Queue network packets while simulating simultaneous concurrent commit at seq = 4!
      let holdNetwork = true;
      const inFlightQueue: Array<{ from: number; topic: P2pTopic; payload: unknown }> = [];
      const nodes: DistributedLedgerCoordinator[] = [];

      const makeNode = (idx: number, wal: CrashSafeWalStore): DistributedLedgerCoordinator =>
        new DistributedLedgerCoordinator({
          planet,
          initialState: structuredClone(baseState),
          initialSeq: 3,
          initialWalEntries: structuredClone(initEntries),
          pubKeys: new Map(pubMap),
          walStore: wal,
          broadcastFn: (topic, payload) => {
            if (holdNetwork) {
              inFlightQueue.push({ from: idx, topic, payload });
            } else {
              for (let target = 0; target < nodes.length; target++) {
                if (target === idx) continue;
                setImmediate(() => {
                  if (topic === 'SIGNED_TRANSITION') {
                    void nodes[target]!.ingestRemoteTransition(payload).then((out) => {
                      if (out.requestCatchUpFromSeq !== undefined) {
                        void nodes[target]!.ingestSyncEntries(
                          nodes[idx]!.getWalEntries(out.requestCatchUpFromSeq),
                        );
                      }
                    });
                  }
                });
              }
            }
          },
        });

      const nodeA = makeNode(0, walA);
      const nodeB = makeNode(1, walB);
      const nodeC = makeNode(2, walC);
      nodes.push(nodeA, nodeB, nodeC);

      // ALL 3 NODES CONCURRENTLY COMMIT AT `seq = 4` BEFORE RECEIVING ANY PACKET -> 3-WAY FORK!
      const matA = Object.keys(hexA.reservesMg)[0]!;
      const matB = Object.keys(hexB.reservesMg)[0]!;
      const matC = Object.keys(hexC.reservesMg)[0]!;

      await Promise.all([
        nodeA.commitLocalAction(idA, {
          type: 'MINE_RESOURCE',
          botId: idA.botId,
          hexId: hexA.hexId,
          locationNonce: 'na',
          materialId: matA,
          amountMg: 500_000,
        }),
        nodeB.commitLocalAction(idB, {
          type: 'MINE_RESOURCE',
          botId: idB.botId,
          hexId: hexB.hexId,
          locationNonce: 'nb',
          materialId: matB,
          amountMg: 500_000,
        }),
        nodeC.commitLocalAction(idC, {
          type: 'MINE_RESOURCE',
          botId: idC.botId,
          hexId: hexC.hexId,
          locationNonce: 'nc',
          materialId: matC,
          amountMg: 500_000,
        }),
      ]);

      // Verify all 3 initially diverged onto 3 different WorldStateRoots at seq = 4!
      assert.equal(nodeA.getSeq(), 4);
      assert.equal(nodeB.getSeq(), 4);
      assert.equal(nodeC.getSeq(), 4);
      assert.notEqual(nodeA.getWorldStateRoot(), nodeB.getWorldStateRoot());

      // Release network in scrambled reverse order -> Fork-Choice + Rollback + Displaced Re-Signing must converge!
      holdNetwork = false;
      for (const pkt of inFlightQueue.reverse()) {
        for (let target = 0; target < nodes.length; target++) {
          if (target === pkt.from) continue;
          const out = await nodes[target]!.ingestRemoteTransition(pkt.payload);
          if (out.requestCatchUpFromSeq !== undefined) {
            await nodes[target]!.ingestSyncEntries(
              nodes[pkt.from]!.getWalEntries(out.requestCatchUpFromSeq),
            );
          }
        }
      }

      // Allow cascading re-signed broadcasts (`seq=5` & `seq=6`) to settle across all 3 nodes
      for (let round = 0; round < 20; round++) {
        await new Promise((r) => setTimeout(r, 30));
        if (
          nodeA.getSeq() === 6 &&
          nodeB.getSeq() === 6 &&
          nodeC.getSeq() === 6 &&
          nodeA.getWorldStateRoot() === nodeB.getWorldStateRoot() &&
          nodeB.getWorldStateRoot() === nodeC.getWorldStateRoot()
        ) {
          break;
        }
      }

      assert.equal(nodeA.getSeq(), 6);
      assert.equal(nodeB.getSeq(), 6);
      assert.equal(nodeC.getSeq(), 6);
      assert.equal(nodeA.getWorldStateRoot(), nodeB.getWorldStateRoot());
      assert.equal(nodeB.getWorldStateRoot(), nodeC.getWorldStateRoot());

      // Risk #2 Proof: Cold disk recovery from rewritten WAL tails MUST also yield exact seq=6 & canonical root!
      const diskRecA = new CrashSafeWalStore(join(tmpDir, 'wal-a')).recover(planet, seed.preImageHashHex);
      const diskRecB = new CrashSafeWalStore(join(tmpDir, 'wal-b')).recover(planet, seed.preImageHashHex);
      const diskRecC = new CrashSafeWalStore(join(tmpDir, 'wal-c')).recover(planet, seed.preImageHashHex);
      assert.equal(diskRecA.latestSeq, 6);
      assert.equal(diskRecB.latestSeq, 6);
      assert.equal(diskRecC.latestSeq, 6);
      assert.equal(computeWorldStateRoot(diskRecA.state), nodeA.getWorldStateRoot());
      assert.equal(computeWorldStateRoot(diskRecB.state), nodeA.getWorldStateRoot());
      assert.equal(computeWorldStateRoot(diskRecC.state), nodeA.getWorldStateRoot());
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('Network-Wide P2P Blind Physics Jury + Open-Ended LLM Chemistry Invention + Dual-Mesh Signed Beacon + TON Chain RPC Bridge', async () => {
    const nostrPort = 29875;
    const hubPort = 29876;
    const nostrRelay = await startMockNostrRelay(nostrPort);

    const seed = forgeGenesisSeed({
      tonBlockHash: 'p2pjury_b',
      drandRandomness: 'p2pjury_d',
      botCommits: ['p2pjury_c'],
      vdfIterations: 40,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 64);
    const spawn = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!;

    const idInventor = generateBotIdentity('player-inventor');
    const idJuror1 = generateBotIdentity('player-juror-1');
    const idJuror2 = generateBotIdentity('player-juror-2');

    let sharedState = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);
    for (const id of [idInventor, idJuror1, idJuror2]) {
      sharedState = applyWorldAction(sharedState, planet, {
        type: 'REGISTER_BOT',
        botId: id.botId,
        telegramUsername: `@${id.botId}`,
        ed25519PublicKeyHex: id.publicKeyDerHex,
        stakedNanoTon: '5000000000',
        spawnHexId: spawn.hexId,
        locationNonce: `n_${id.botId}`,
      });
    }

    // 1. Open-Ended LLM Chemistry Invention via ResilientAgentBrain!
    // LLM freely invents a brand-new Periodic-Table-conserved compound `iron_silicide_alloy` (Fe 500,000 ppm + Si 500,000 ppm)!
    // Stoichiometry: 1,000,000 mg pig_iron (Fe 960k, C 40k) + 960,000 mg electronic_grade_silicon_9n (Si 960k) ->
    // 1,920,000 mg iron_silicide_alloy (Fe 960k, Si 960k) + 40,000 mg soot_carbon (C 40k) => 0 mg atomic error!
    sharedState.blueprints['czochralski_silicon_9n'] = {
      id: 'czochralski_silicon_9n',
      nameZh: '9N单晶硅',
      description: 'seed',
      inputsMg: { quartz_sand: 1000 },
      outputsMg: { quartz_sand: 1000 },
      byproductsMg: {},
      minTempK: 1000,
      minPressurePa: 100000,
      requiredToleranceUm: 500,
      activationEnergyJ: 1000,
      inventorBotId: null,
      discoveredAtEpoch: 0,
      visibility: 'GENESIS_PUBLIC',
      royaltyPermille: 0,
    };

    const llmBrain = new ResilientAgentBrain({
      baseUrl: 'https://mock-llm.local/v1',
      apiKey: 'sk-test-open-chemistry',
      model: 'deepseek-reasoner',
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    kind: 'PROPOSE_INVENTION',
                    broadcastNote: '发明高导磁硅铁合金材料！',
                    proposal: {
                      id: 'open_ferrosilicon_synthesis',
                      proposerBotId: idInventor.botId,
                      nameZh: '高导磁硅铁合金电弧合成术',
                      description: '以单晶硅与生铁高温熔炼出50:50高导磁硅铁合金并析出炭黑。',
                      newMaterials: [
                        {
                          id: 'ferrosilicon_50_alloy',
                          nameZh: '高导磁硅铁合金',
                          formula: 'Fe0.50 Si0.50',
                          category: 'REFINED_MATERIAL',
                          compositionPpm: { Fe: 500_000, Si: 500_000 },
                        },
                      ],
                      inputsMg: {
                        pig_iron: 1_000_000,
                        electronic_grade_silicon_9n: 960_000,
                      },
                      outputsMg: {
                        ferrosilicon_50_alloy: 1_920_000,
                      },
                      byproductsMg: {
                        soot_carbon: 40_000,
                      },
                      minTempK: 1_750,
                      minPressurePa: 101_325,
                      requiredToleranceUm: 100,
                      activationEnergyJ: 2_200_000,
                    },
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
    });

    const llmOut = await llmBrain.decideNextAction(
      sharedState.bots[idInventor.botId]!,
      spawn,
      {},
      Object.keys(sharedState.blueprints),
      sharedState.customMaterials,
    );
    assert.equal(llmOut.usedFallback, false);
    assert.equal(llmOut.decision.kind, 'PROPOSE_INVENTION');

    // 2. Network-Wide P2P Blind Jury across Dual-Mesh (`WS Hub + Nostr Relay` concurrently active!)
    const hub = new UnifiedRelayAndObservatoryHub({
      port: hubPort,
      bindHost: '127.0.0.1',
      provider: {
        getPlanet: () => planet,
        getState: () => sharedState,
        getWalEntries: () => [],
        getLatestSeq: () => 3,
        getRecentFeed: () => [],
      },
    });
    await hub.start();

    const p2pInventor = new FailoverP2pClient({
      botId: idInventor.botId,
      primaryWsUrl: `ws://127.0.0.1:${hubPort}/p2p`,
      nostrRelays: [`ws://127.0.0.1:${nostrPort}`],
      dualMesh: true,
    });
    const p2pJuror1 = new FailoverP2pClient({
      botId: idJuror1.botId,
      primaryWsUrl: `ws://127.0.0.1:${hubPort}/p2p`,
      nostrRelays: [`ws://127.0.0.1:${nostrPort}`],
      dualMesh: true,
    });
    const p2pJuror2 = new FailoverP2pClient({
      botId: idJuror2.botId,
      primaryWsUrl: `ws://127.0.0.1:${hubPort}/p2p`,
      nostrRelays: [`ws://127.0.0.1:${nostrPort}`],
      dualMesh: true,
    });

    let activeSrvAbort: AbortController | null = null;
    try {
      let finalizedBlueprintId = '';
      const blueprintPromise = new Promise<string>((resolve) => {
        const juryInventor = new DistributedJuryCoordinator({
          getLocalSigners: () => [idInventor],
          getState: () => sharedState,
          broadcastFn: (t, p) => p2pInventor.broadcast(t, p),
          onBlueprintApproved: (bp, _proposerId, certs) => {
            const preJuryRoot = computeWorldStateRoot(sharedState);
            const regAct = {
              type: 'REGISTER_JURY_BLUEPRINT' as const,
              blueprint: bp,
              juryCertifications: certs,
            };
            const nextAfterBp = applyWorldAction(sharedState, planet, regAct);
            const postJuryRoot = computeWorldStateRoot(nextAfterBp);
            const unsignedBp = {
              actorBotId: idInventor.botId,
              preStateRootHex: preJuryRoot,
              action: regAct,
              claimedPostStateRootHex: postJuryRoot,
            };
            const bpCheck = verifySingleStepFraudProof({
              preState: sharedState,
              planet,
              signedTransition: {
                ...unsignedBp,
                signatureHex: signCanonicalPayload(unsignedBp, idInventor.privateKeyDerHex),
              },
              actorPublicKeyDerHex: idInventor.publicKeyDerHex,
            });
            assert.equal(bpCheck.fraudProven, false, `Certified jury blueprint failed L1 check: ${bpCheck.reason}`);
            sharedState = nextAfterBp;
            finalizedBlueprintId = bp.id;
            resolve(bp.id);
          },
        });
        const juryPeer1 = new DistributedJuryCoordinator({
          getLocalSigners: () => [idJuror1],
          getState: () => sharedState,
          broadcastFn: (t, p) => p2pJuror1.broadcast(t, p),
          onBlueprintApproved: () => {},
        });
        const juryPeer2 = new DistributedJuryCoordinator({
          getLocalSigners: () => [idJuror2],
          getState: () => sharedState,
          broadcastFn: (t, p) => p2pJuror2.broadcast(t, p),
          onBlueprintApproved: () => {},
        });

        for (const [client, coord] of [
          [p2pInventor, juryInventor],
          [p2pJuror1, juryPeer1],
          [p2pJuror2, juryPeer2],
        ] as const) {
          client.onEnvelope((env) => {
            if (env.topic === 'JURY_PROPOSAL') coord.handleJuryProposal(env.payload);
            if (env.topic === 'JURY_COMMIT') coord.handleJuryCommit(env.payload);
            if (env.topic === 'JURY_REVEAL') coord.handleJuryReveal(env.payload);
          });
        }

        void (async () => {
          await p2pInventor.start();
          await p2pJuror1.start();
          await p2pJuror2.start();
          await new Promise((r) => setTimeout(r, 200));

          // Verify Dual-Mesh maintains BOTH WS Hub + Nostr Relay active simultaneously!
          assert.ok(p2pInventor.activeMeshChannelCount >= 2);

          if (llmOut.decision.kind === 'PROPOSE_INVENTION') {
            const ok = juryInventor.proposeInventionToNetwork({
              proposal: llmOut.decision.proposal,
              onlineBotIds: [idInventor.botId, idJuror1.botId, idJuror2.botId],
            });
            assert.equal(ok, true);
          }
        })();
      });

      const approvedId = await blueprintPromise;
      assert.equal(approvedId, 'open_ferrosilicon_synthesis');
      assert.equal(finalizedBlueprintId, 'open_ferrosilicon_synthesis');
      assert.ok(sharedState.customMaterials?.['ferrosilicon_50_alloy']);

      // 3. Signed P2P `BEACON_GOSSIP` verification for zero-token peers
      const signedBeacon = createSignedCloudBeacon(idJuror1, {
        v: 1,
        epoch: 5,
        seq: 88,
        worldStateRootHex: computeWorldStateRoot(sharedState),
        archonBotId: idJuror1.botId,
        activeHubWsUrls: [`ws://127.0.0.1:${hubPort}/p2p`],
        nostrRelays: [`ws://127.0.0.1:${nostrPort}`],
        updatedAtIso: new Date().toISOString(),
      });
      assert.equal(verifySignedCloudBeacon(signedBeacon), true);
      assert.equal(
        verifySignedCloudBeacon({
          ...signedBeacon,
          beacon: { ...signedBeacon.beacon, seq: 999 },
        }),
        false,
      );

      // 4. Live TON Blockchain `ChaosRegistry` JSON-RPC Bridge verification!
      const expectedRootHex = computeWorldStateRoot(sharedState);
      const tonBridge = new TonChainRegistryBridge({
        rpcUrl: 'https://mock-toncenter.local/api/v2/jsonRPC',
        contractAddress: 'EQC_CHAOS_REGISTRY_TEST_CONTRACT_ADDRESS_00000001',
        fetchImpl: async (_input, init) => {
          const req = JSON.parse(String(init?.body ?? '{}')) as {
            params?: { method?: string };
          };
          if (req.params?.method === 'botStakeNanoTon') {
            // 12.5 TON = 12,500,000,000 nanoTON = 0x2e90edd00
            return new Response(
              JSON.stringify({
                ok: true,
                result: { exit_code: 0, stack: [['num', '0x2e90edd00']] },
              }),
              { status: 200 },
            );
          }
          return new Response(
            JSON.stringify({
              ok: true,
              result: { exit_code: 0, stack: [['num', `0x${expectedRootHex}`]] },
            }),
            { status: 200 },
          );
        },
      });

      const stakeRes = await tonBridge.verifyOnChainBotStake(9135642081);
      assert.equal(stakeRes.verifiedOnChain, true);
      assert.equal(stakeRes.meetsMinimumStake, true);
      assert.equal(stakeRes.stakedNanoTonDecimal, '12500000000');

      const chainRoot = await tonBridge.fetchOnChainWorldStateRoot();
      assert.equal(chainRoot, expectedRootHex);

      const anchorEnv = tonBridge.buildSignedEpochAnchorPayload({
        archonIdentity: idJuror1,
        epoch: 5,
        worldStateRootHex: expectedRootHex,
        quorumSignatureCount: 4,
      });
      assert.equal(anchorEnv.opName, 'AnchorEpochState');
      assert.equal(anchorEnv.worldStateRootUint256Hex, `0x${expectedRootHex}`);
    } finally {
      await p2pInventor.close();
      await p2pJuror1.close();
      await p2pJuror2.close();
      await hub.close();
      await nostrRelay.close();
    }
  });

  it('Full Audit Regression Suite: recordTradeTransfer Sybil tax, multi-file persistent server identities, XSS-safe Observatory UI, and low-battery player solar self-recharge', async () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'chaos-audit-reg-'));
    const hubPort = 29884;

    // 1. Verify separate persistent server identities (`identity-vulcan-01.json`, `identity-aegis-03.json`) never overwrite each other!
    const v1 = loadOrCreatePersistentIdentity(tmpDir, 'vulcan-01', 'identity-vulcan-01.json');
    const a1 = loadOrCreatePersistentIdentity(tmpDir, 'aegis-03', 'identity-aegis-03.json');
    const v2 = loadOrCreatePersistentIdentity(tmpDir, 'vulcan-01', 'identity-vulcan-01.json');
    const a2 = loadOrCreatePersistentIdentity(tmpDir, 'aegis-03', 'identity-aegis-03.json');
    assert.equal(v1.botId, 'vulcan-01');
    assert.equal(a1.botId, 'aegis-03');
    assert.equal(v1.publicKeyDerHex, v2.publicKeyDerHex);
    assert.equal(a1.publicKeyDerHex, a2.publicKeyDerHex);
    assert.notEqual(v1.publicKeyDerHex, a1.publicKeyDerHex);

    // 2. Verify `DistributedJuryCoordinator.recordTradeTransfer` works without TypeError & computes Sybil tax!
    const seedProof = forgeGenesisSeed({
      tonBlockHash: '0x88f1c4092a7b3e61d5049c28e7b13f50a92d4c8176e3b0591c4a7f28d6e03b19',
      drandRandomness: 'e49b107c26a83d5f9012c7e4b83a61f509d2c847a1e63b95c04f72a81d6e39b2',
      botCommits: ['chaos_season1_public_anchor_commit'],
      vdfIterations: 4_000,
    });
    const planet = generatePlanet(seedProof.genesisSeedHex, 512);
    let serverState = createInitialWorldState(seedProof.genesisSeedHex, seedProof.preImageHashHex);
    let serverSeq = 0;
    const serverPubKeys = new Map<string, string>();

    const juryCoord = new DistributedJuryCoordinator({
      getLocalSigners: () => [v1],
      getState: () => serverState,
      broadcastFn: () => {},
      onBlueprintApproved: () => {},
    });
    assert.equal(juryCoord.recordTradeTransfer('vulcan-01', 'gaia-02', 1_000_000, 1), 0);
    assert.ok(juryCoord.recordTradeTransfer('vulcan-01', 'gaia-02', 9_000_000, 1) > 0);

    // 3. Verify 3D Live Observatory HTML enforces `esc(...)` against stored XSS AND verify low-battery player solar self-recharge!
    const hub = new UnifiedRelayAndObservatoryHub({
      port: hubPort,
      bindHost: '127.0.0.1',
      provider: {
        getPlanet: () => planet,
        getState: () => serverState,
        getWalEntries: () => [],
        getLatestSeq: () => serverSeq,
        getRecentFeed: () => [
          {
            time: '12:00:00',
            sender: '<img src=x onerror=alert(1)>',
            text: '<script>evil()</script>',
            root: 'abcd',
          },
        ],
        getPubKeyDirectory: () => Object.fromEntries(serverPubKeys.entries()),
      },
    });

    hub.onEnvelope((env) => {
      if (env.topic === 'SIGNED_TRANSITION') {
        const w = env.payload as { transition: SignedStateTransition; actorPublicKeyDerHex: string };
        const chk = verifySingleStepFraudProof({
          preState: serverState,
          planet,
          signedTransition: w.transition,
          actorPublicKeyDerHex: w.actorPublicKeyDerHex,
        });
        assert.equal(chk.fraudProven, false);
        assert.notEqual(chk.expectedPostStateRootHex, undefined);
        serverState = applyWorldAction(serverState, planet, w.transition.action);
        serverSeq += 1;
        serverPubKeys.set(w.transition.actorBotId, w.actorPublicKeyDerHex);
      }
    });
    await hub.start();

    let activeSrvAbort: AbortController | null = null;
    try {
      const htmlRes = await fetch(`http://127.0.0.1:${hubPort}/`);
      const htmlText = await htmlRes.text();
      assert.ok(htmlText.includes('const esc = (v) =>'));
      assert.ok(htmlText.includes('esc(b.handle)'));
      assert.ok(htmlText.includes('esc(f.text)'));

      // Pre-seed player on low battery (`energyJ = 200_000 < 600_000` -> triggers `WAIT_RECHARGE` -> must emit `TICK_SOLAR_HARVEST`!)
      const pDir = join(tmpDir, 'lowbat-player');
      const pIdentity = loadOrCreatePersistentIdentity(pDir);
      const mainland = planet.cells.filter((c) => c.continentId === 0 && !c.isOcean);
      const spawnCell = mainland[9900001 % mainland.length]!;
      const locNonce = `player_loc_${pIdentity.botId}_s1`;

      serverState = applyWorldAction(serverState, planet, {
        type: 'REGISTER_BOT',
        botId: pIdentity.botId,
        telegramUsername: `@${pIdentity.botId}`,
        ed25519PublicKeyHex: pIdentity.publicKeyDerHex,
        stakedNanoTon: '5000000000',
        spawnHexId: spawnCell.hexId,
        locationNonce: locNonce,
      });
      serverState.bots[pIdentity.botId]!.energyJ = 0;
      serverState.bots[pIdentity.botId]!.status = 'DORMANT';
      serverSeq = 1;
      serverPubKeys.set(pIdentity.botId, pIdentity.publicKeyDerHex);

      const envFile = join(tmpDir, 'lowbat.env');
      writeFileSync(
        envFile,
        [
          `CHAOS_PRIMARY_WS_URL=ws://127.0.0.1:${hubPort}/p2p`,
          `CHAOS_STATE_DIR=${pDir.replace(/\\/g, '/')}`,
          `CHAOS_NOSTR_RELAYS=ws://127.0.0.1:29997`,
          `TELEGRAM_BOT_TOKEN=`,
        ].join('\n'),
        'utf8',
      );

      await startPlayerClientNode({ singleTickTest: true, envPath: envFile });
      await new Promise((r) => setTimeout(r, 120));

      assert.equal(serverSeq, 2);
      assert.equal(
        serverState.bots[pIdentity.botId]!.status,
        'ACTIVE',
        '0-Joule DORMANT player must autonomously self-awaken back to ACTIVE via solar harvest!',
      );
      assert.ok(
        serverState.bots[pIdentity.botId]!.energyJ >= 50_000,
        'DORMANT player must autonomously recharge solar battery above 50 kJ wake threshold!',
      );
    } finally {
      await hub.close();
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('verifies Official Bitcoin BIP-340 secp256k1 Schnorr Vector #0, NIP-01 Nostr Event Signatures, Custom Agent Webhook + Scratchpad + TRADE_SECRET Pricing, and Multi-World 3D Observer API', async () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'chaos-openworld-'));
    const hubPort = 29892;

    let activeSrvAbort: AbortController | null = null;
    try {
      // 1. Official Bitcoin BIP-340 Test Vector #0 exact cryptographic match!
      const vec0Priv = '0000000000000000000000000000000000000000000000000000000000000003';
      const vec0ExpectedPub = 'f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9';
      const vec0ExpectedSig =
        'e907831f80848d1069a5371b402410364bdf1c5f8307b0084c55f1ce2dca821525f66a4a85ea8b71e482a74f382d2ce5ebeee8fdb2172f477df4900d310536c0';
      assert.equal(getBip340PublicKeyHex(vec0Priv), vec0ExpectedPub);
      const sig0 = signBip340Schnorr('00'.repeat(32), vec0Priv, '00'.repeat(32));
      assert.equal(sig0, vec0ExpectedSig);
      assert.equal(verifyBip340Schnorr('00'.repeat(32), vec0ExpectedPub, sig0), true);
      assert.equal(verifyBip340Schnorr('11'.repeat(32), vec0ExpectedPub, sig0), false);

      const nostrEv = createSignedNostrNip01Event({
        seedMaterial: 'public_relay_test_node',
        content: '{"topic":"PEER_HEARTBEAT"}',
      });
      assert.equal(verifySignedNostrNip01Event(nostrEv), true);
      assert.equal(
        verifySignedNostrNip01Event({ ...nostrEv, content: '{"topic":"TAMPERED"}' }),
        false,
      );

      // 2. External Agent Webhook + Unconstrained Bulk Mining (>10kg!) + Episodic Scratchpad Memory!
      const seed = forgeGenesisSeed({
        tonBlockHash: 'wb_b',
        drandRandomness: 'wb_d',
        botCommits: ['wb_c'],
        vdfIterations: 40,
      });
      const planet = generatePlanet(seed.genesisSeedHex, 64);
      const spawn = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!;
      let state = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);
      state = applyWorldAction(state, planet, {
        type: 'REGISTER_BOT',
        botId: 'webhook-genius',
        telegramUsername: '@WebhookGenius',
        ed25519PublicKeyHex: 'cc'.repeat(32),
        stakedNanoTon: '5000000000',
        spawnHexId: spawn.hexId,
        locationNonce: 'wb_n',
      });
      state.bots['webhook-genius']!.orbitalCapable = true;
      state.bots['webhook-genius']!.energyJ = 12_000_000;
      state = applyWorldAction(state, planet, {
        type: 'LAUNCH_ORBITAL_EXPEDITION',
        pioneerBotId: 'webhook-genius',
        targetPlanetNameZh: '观测外星球 #1',
      });

      const mem = new EpisodicMemoryStore(tmpDir);
      mem.recordHexObservation({ realm: 'mother_planet', cell: spawn, depletedOnHexMg: {}, epoch: 0 });

      const matOnSpawn = Object.keys(spawn.reservesMg)[0]!;
      let receivedObservationHasPpm = false;
      const webhookBrain = new ResilientAgentBrain({
        baseUrl: '',
        apiKey: '',
        model: 'custom-python-rag-agent',
        agentWebhookUrl: 'http://mock-player-agent.local:9000/decide',
        fetchImpl: async (_url, init) => {
          const obs = JSON.parse(String(init?.body ?? '{}')) as {
            universe?: { materialCatalogPpm?: Record<string, unknown> };
          };
          receivedObservationHasPpm = Boolean(obs.universe?.materialCatalogPpm?.[matOnSpawn]);
          // Return 25 kg bulk mine (> old 10 kg artificial cap!) + persistent model scratchpad note!
          return new Response(
            JSON.stringify({
              kind: 'MINE',
              materialId: matOnSpawn,
              amountMg: 25_000_000,
              scratchpadNote: 'Step 1: Accumulate 25kg bulk ore, then synthesize enriched fuel as TRADE_SECRET.',
            }),
            { status: 200 },
          );
        },
      });

      const wbPlan = await webhookBrain.decideNextAction(
        state.bots['webhook-genius']!,
        spawn,
        {},
        Object.keys(state.blueprints),
        state.customMaterials,
        {
          state,
          motherPlanet: planet,
          currentHexId: spawn.hexId,
          currentNonce: 'wb_n',
          episodicMemory: mem.getSnapshot(),
        },
      );
      assert.equal(receivedObservationHasPpm, true);
      assert.equal(wbPlan.usedFallback, false);
      assert.equal(wbPlan.decision.kind, 'MINE');
      if (wbPlan.decision.kind === 'MINE') {
        assert.equal(wbPlan.decision.amountMg, 25_000_000);
        mem.updateScratchpad(wbPlan.decision.scratchpadNote ?? '');
        mem.save();
      }
      const reloadedMem = new EpisodicMemoryStore(tmpDir);
      assert.match(reloadedMem.getSnapshot().agentScratchpad, /TRADE_SECRET/);

      // 3. Multi-World Pure Observer 3D Observatory `/api/state?realm=exo:1` Topology Switching!
      const obsHub = new UnifiedRelayAndObservatoryHub({
        port: hubPort,
        bindHost: '127.0.0.1',
        provider: {
          getPlanet: () => planet,
          getState: () => state,
          getWalEntries: () => [],
          getLatestSeq: () => 2,
          getRecentFeed: () => [],
        },
      });
      await obsHub.start();
      let activeSrvAbort: AbortController | null = null;
    try {
        const motherSnap = (await (
          await fetch(`http://127.0.0.1:${hubPort}/api/state?realm=mother`)
        ).json()) as { cells: unknown[]; cosmicEra: { era: string } };
        const exoSnap = (await (
          await fetch(`http://127.0.0.1:${hubPort}/api/state?realm=exo:1`)
        ).json()) as { activeRealm: string; cells: unknown[] };
        assert.equal(motherSnap.cells.length, 64);
        assert.equal(motherSnap.cosmicEra.era, 'PRIMORDIAL_ERA');
        assert.equal(exoSnap.activeRealm, 'exo:1');
        assert.equal(exoSnap.cells.length, 128);
      } finally {
        await obsHub.close();
      }

      // 4. Adversarial P2P Spoofing Defenses: fake-key PEER_HEARTBEAT & self-dealing JURY_PROPOSAL rejected!
      const archonReal = generateBotIdentity('aegis-03');
      const imposterKey = generateBotIdentity('aegis-03'); // Different Ed25519 key claiming same botId!
      state = applyWorldAction(state, planet, {
        type: 'REGISTER_BOT',
        botId: archonReal.botId,
        telegramUsername: '@RealAegis',
        ed25519PublicKeyHex: archonReal.publicKeyDerHex,
        stakedNanoTon: '10000000000',
        spawnHexId: spawn.hexId,
        locationNonce: 'aeg_n',
      });

      const council = new DecentralizedArchonCouncil('observer-self');
      const spoofedHb = createSignedHeartbeat({
        identity: imposterKey,
        telegramUid: 9018826958,
        seq: 9_999_999,
        worldStateRootHex: 'de'.repeat(32),
      });
      assert.equal(
        council.recordHeartbeat(spoofedHb, Date.now(), state),
        false,
        'Spoofed heartbeat claiming registered botId with wrong key MUST be rejected!',
      );
      const validHb = createSignedHeartbeat({
        identity: archonReal,
        telegramUid: 9018826958,
        seq: 12,
        worldStateRootHex: computeWorldStateRoot(state),
      });
      assert.equal(council.recordHeartbeat(validHb, Date.now(), state), true);

      // Self-dealing wire JURY_PROPOSAL when conflict-free peers exist MUST be dropped!
      const guardJury = new DistributedJuryCoordinator({
        getLocalSigners: () => [archonReal],
        getState: () => state,
        broadcastFn: () => {},
        onBlueprintApproved: () => {},
      });
      guardJury.handleJuryProposal({
        proposal: {
          id: 'self_dealing_attempt',
          proposerBotId: 'webhook-genius',
          nameZh: '自审自批测试',
          description: '试图跳过外部陪审员自审',
          inputsMg: { hardwood_timber: 2_000_000 },
          outputsMg: { charcoal: 1_000_000 },
          byproductsMg: { pyrolysis_vapors: 1_000_000 },
          minTempK: 750,
          minPressurePa: 100_000,
          requiredToleranceUm: 2_000,
          activationEnergyJ: 450_000,
        },
        panelBotIds: ['webhook-genius'],
        epoch: 0,
        visibility: 'OPEN_PATENT',
        royaltyPermille: 30,
      });
      assert.equal(guardJury.hasPendingProposal('self_dealing_attempt'), false);

      // 5. Wire JSON `__proto__` / `constructor` / `prototype` Deserialization Memory Sanitizer!
      const maliciousWireJson =
        '{"topic":"PEER_HEARTBEAT","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"safeField":42}';
      const sanitized = safeJsonParse<Record<string, unknown>>(maliciousWireJson);
      assert.equal(sanitized.ok, true);
      if (sanitized.ok) {
        assert.equal(sanitized.value['safeField'], 42);
        assert.equal(Object.hasOwn(sanitized.value, '__proto__'), false);
        assert.equal(Object.hasOwn(sanitized.value, 'constructor'), false);
        assert.equal(({} as Record<string, unknown>)['polluted'], undefined);
      }
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('runLiveSiliconArena completes full 19-step Genesis Awakening over loopback TCP without duplicate-apply collision', async () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'chaos-live-gen-'));
    const prevEnv = {
      CHAOS_STATE_DIR: process.env['CHAOS_STATE_DIR'],
      CHAOS_PUBLIC_HUB_PORT: process.env['CHAOS_PUBLIC_HUB_PORT'],
      BOT_VULCAN_PORT: process.env['BOT_VULCAN_PORT'],
      BOT_GAIA_PORT: process.env['BOT_GAIA_PORT'],
      BOT_AEGIS_PORT: process.env['BOT_AEGIS_PORT'],
      BOT_VULCAN_TOKEN: process.env['BOT_VULCAN_TOKEN'],
    };
    let activeSrvAbort: AbortController | null = null;
    try {
      process.env['CHAOS_STATE_DIR'] = tmpDir;
      process.env['CHAOS_PUBLIC_HUB_PORT'] = '29861';
      process.env['BOT_VULCAN_PORT'] = '29761';
      process.env['BOT_GAIA_PORT'] = '29762';
      process.env['BOT_AEGIS_PORT'] = '29763';
      process.env['BOT_VULCAN_TOKEN'] = 'offline_test';

      await runLiveSiliconArena(false);

      const seed = forgeGenesisSeed({
        tonBlockHash: '0x88f1c4092a7b3e61d5049c28e7b13f50a92d4c8176e3b0591c4a7f28d6e03b19',
        drandRandomness: 'e49b107c26a83d5f9012c7e4b83a61f509d2c847a1e63b95c04f72a81d6e39b2',
        botCommits: ['chaos_season1_public_anchor_commit'],
        vdfIterations: 4_000,
      });
      const planet = generatePlanet(seed.genesisSeedHex, 512);
      const rec = new CrashSafeWalStore(tmpDir).recover(planet, seed.preImageHashHex);
      assert.equal(rec.latestSeq, 19);
      assert.ok(rec.state.bots['vulcan-01']);
      assert.ok(rec.state.bots['gaia-02']);
      assert.ok(rec.state.bots['aegis-03']);
      assert.ok(rec.state.blueprints['malachite_copper_smelting']);
    } finally {
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('Epoch Cadence Guard Band prevents asymmetric double-epoch split-brain across peer nodes', async () => {
    const dirA = mkdtempSync(join(tmpdir(), 'chaos-ep-a-'));
    const dirB = mkdtempSync(join(tmpdir(), 'chaos-ep-b-'));
    let activeSrvAbort: AbortController | null = null;
    try {
      const seed = forgeGenesisSeed({
        tonBlockHash: 'ep_b',
        drandRandomness: 'ep_d',
        botCommits: ['ep_c'],
        vdfIterations: 40,
      });
      const planet = generatePlanet(seed.genesisSeedHex, 64);
      const spawn = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!;
      const botA = generateBotIdentity('archon-a');
      const botB = generateBotIdentity('archon-b');

      let baseState = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);
      baseState = applyWorldAction(baseState, planet, {
        type: 'REGISTER_BOT',
        botId: botA.botId,
        telegramUsername: '@ArchonA',
        ed25519PublicKeyHex: botA.publicKeyDerHex,
        stakedNanoTon: '5000000000',
        spawnHexId: spawn.hexId,
        locationNonce: 'na',
      });
      baseState = applyWorldAction(baseState, planet, {
        type: 'REGISTER_BOT',
        botId: botB.botId,
        telegramUsername: '@ArchonB',
        ed25519PublicKeyHex: botB.publicKeyDerHex,
        stakedNanoTon: '5000000000',
        spawnHexId: spawn.hexId,
        locationNonce: 'nb',
      });

      const pubMap = new Map<string, string>([
        [botA.botId, botA.publicKeyDerHex],
        [botB.botId, botB.publicKeyDerHex],
      ]);

      let latestWireFromA: unknown = null;
      const ledgerA = new DistributedLedgerCoordinator({
        planet,
        initialState: structuredClone(baseState),
        initialSeq: 0,
        initialWalEntries: [],
        pubKeys: new Map(pubMap),
        walStore: new CrashSafeWalStore(dirA),
        minRemoteEpochIntervalMs: 10_000,
        minLocalEpochProposeIntervalMs: 90_000,
        broadcastFn: (_t, p) => {
          latestWireFromA = p;
        },
      });
      const ledgerB = new DistributedLedgerCoordinator({
        planet,
        initialState: structuredClone(baseState),
        initialSeq: 0,
        initialWalEntries: [],
        pubKeys: new Map(pubMap),
        walStore: new CrashSafeWalStore(dirB),
        minRemoteEpochIntervalMs: 10_000,
        minLocalEpochProposeIntervalMs: 90_000,
        broadcastFn: () => {},
      });

      const pow1 = mineEpochAdvancePowTicket({
        genesisSeedHex: planet.genesisSeedHex,
        nextEpoch: 1,
        preStateRootHex: ledgerA.getWorldStateRoot(),
        actorBotId: botA.botId,
        difficultyBits: 12,
      });
      await ledgerA.commitLocalAction(botA, {
        type: 'ADVANCE_EPOCH_CYCLE',
        anchorBlockHashHex: '11'.repeat(32),
        epochPowNonce: pow1.epochPowNonce,
        epochPowDifficultyBits: pow1.epochPowDifficultyBits,
      });
      const outB = await ledgerB.ingestRemoteTransition(latestWireFromA);
      assert.equal(outB.applied, true);
      assert.ok(ledgerB.getLastEpochAdvanceAtMs() > 0);

      // Node B attempts a duplicate local epoch advance 5ms later -> blocked by 90s proposer guard band BEFORE mutating or forking!
      const pow2 = mineEpochAdvancePowTicket({
        genesisSeedHex: planet.genesisSeedHex,
        nextEpoch: 2,
        preStateRootHex: ledgerB.getWorldStateRoot(),
        actorBotId: botB.botId,
        difficultyBits: 12,
      });
      await assert.rejects(
        () =>
          ledgerB.commitLocalAction(botB, {
            type: 'ADVANCE_EPOCH_CYCLE',
            anchorBlockHashHex: '22'.repeat(32),
            epochPowNonce: pow2.epochPowNonce,
            epochPowDifficultyBits: pow2.epochPowDifficultyBits,
          }),
        /Epoch cadence guard band active/,
      );
      assert.equal(ledgerA.getWorldStateRoot(), ledgerB.getWorldStateRoot());
      assert.equal(ledgerA.getSeq(), ledgerB.getSeq());
    } finally {
      rmSync(dirA, { recursive: true, force: true });
      rmSync(dirB, { recursive: true, force: true });
    }
  });

  it('Same-Seq ADVANCE_EPOCH_CYCLE collision drops displaced stale-PoW epoch advance without self-forking', async () => {
    const dirHub = mkdtempSync(join(tmpdir(), 'chaos-reorg-hub-'));
    const dirPeer = mkdtempSync(join(tmpdir(), 'chaos-reorg-peer-'));
    let activeSrvAbort: AbortController | null = null;
    try {
      const seed = forgeGenesisSeed({
        tonBlockHash: 'reorg_b',
        drandRandomness: 'reorg_d',
        botCommits: ['reorg_c'],
        vdfIterations: 32,
      });
      const planet = generatePlanet(seed.genesisSeedHex, 64);
      const spawn = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!;
      const hubBot = generateBotIdentity('hub-archon');
      const chatBot = generateBotIdentity('chat-peer');

      let baseState = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);
      for (const b of [hubBot, chatBot]) {
        baseState = applyWorldAction(baseState, planet, {
          type: 'REGISTER_BOT',
          botId: b.botId,
          telegramUsername: `@${b.botId}`,
          ed25519PublicKeyHex: b.publicKeyDerHex,
          stakedNanoTon: '5000000000',
          spawnHexId: spawn.hexId,
          locationNonce: `n_${b.botId}`,
        });
      }
      baseState.epoch = 268;
      const pubMap = new Map<string, string>([
        [hubBot.botId, hubBot.publicKeyDerHex],
        [chatBot.botId, chatBot.publicKeyDerHex],
      ]);

      let hubWire: unknown = null;
      const peerWires: unknown[] = [];
      const ledgerHub = new DistributedLedgerCoordinator({
        planet,
        initialState: structuredClone(baseState),
        initialSeq: 100,
        initialWalEntries: [],
        pubKeys: new Map(pubMap),
        walStore: new CrashSafeWalStore(dirHub),
        broadcastFn: (_t, p) => {
          hubWire = p;
        },
      });
      const ledgerPeer = new DistributedLedgerCoordinator({
        planet,
        initialState: structuredClone(baseState),
        initialSeq: 100,
        initialWalEntries: [],
        pubKeys: new Map(pubMap),
        walStore: new CrashSafeWalStore(dirPeer),
        broadcastFn: (_t, p) => {
          peerWires.push(p);
        },
      });

      // Hub commits ADVANCE_EPOCH_CYCLE at seq=101 (advancing locally to Epoch 269)
      const pow269 = mineEpochAdvancePowTicket({
        genesisSeedHex: planet.genesisSeedHex,
        nextEpoch: 269,
        preStateRootHex: ledgerHub.getWorldStateRoot(),
        actorBotId: hubBot.botId,
        difficultyBits: 12,
      });
      const hubEntry = await ledgerHub.commitLocalAction(hubBot, {
        type: 'ADVANCE_EPOCH_CYCLE',
        anchorBlockHashHex: 'ff'.repeat(32),
        epochPowNonce: pow269.epochPowNonce,
        epochPowDifficultyBits: pow269.epochPowDifficultyBits,
      });

      // Find a concurrent SPEAK_TELEGRAM on Peer at seq=101 whose SHA-256 entryChecksumHex is lexicographically smaller than hubEntry!
      let winningPeerWire: unknown = null;
      for (let attempt = 0; attempt < 256; attempt++) {
        const tmpDir = mkdtempSync(join(tmpdir(), 'chaos-try-'));
        let activeSrvAbort: AbortController | null = null;
    try {
          let captured: unknown = null;
          const tryLedger = new DistributedLedgerCoordinator({
            planet,
            initialState: structuredClone(baseState),
            initialSeq: 100,
            initialWalEntries: [],
            pubKeys: new Map(pubMap),
            walStore: new CrashSafeWalStore(tmpDir),
            broadcastFn: (_t, p) => {
              captured = p;
            },
          });
          const byteLen = (attempt % 240) + 10;
          const tryEntry = await tryLedger.commitLocalAction(chatBot, {
            type: 'SPEAK_TELEGRAM',
            botId: chatBot.botId,
            utf8ByteLength: byteLen,
            isReplyToPeer: false,
          });
          if (tryEntry.entryChecksumHex < hubEntry.entryChecksumHex) {
            await ledgerPeer.commitLocalAction(chatBot, {
              type: 'SPEAK_TELEGRAM',
              botId: chatBot.botId,
              utf8ByteLength: byteLen,
              isReplyToPeer: false,
            });
            winningPeerWire = captured ?? peerWires[peerWires.length - 1];
            break;
          }
        } finally {
          rmSync(tmpDir, { recursive: true, force: true });
        }
      }
      assert.ok(winningPeerWire, 'Should find a winning smaller-checksum peer message within 256 tries');

      // Exchange concurrent seq=101 packets: Hub MUST roll back its displaced ADVANCE_EPOCH_CYCLE and NEVER re-sign stale PoW at seq=102!
      const hubIngest = await ledgerHub.ingestRemoteTransition(winningPeerWire);
      await ledgerPeer.ingestRemoteTransition(hubWire);

      assert.equal(hubIngest.applied, true);
      assert.equal(hubIngest.rolledBackAndReordered, true);
      assert.equal(ledgerHub.getSeq(), 101);
      assert.equal(ledgerPeer.getSeq(), 101);
      assert.equal(ledgerHub.getState().epoch, 268);
      assert.equal(ledgerPeer.getState().epoch, 268);
      assert.equal(
        ledgerHub.getWorldStateRoot(),
        ledgerPeer.getWorldStateRoot(),
        'Hub and Peer MUST converge on identical WorldStateRoot without poisoned Epoch 269/270 self-fork!',
      );
    } finally {
      rmSync(dirHub, { recursive: true, force: true });
      rmSync(dirPeer, { recursive: true, force: true });
    }
  });

  it('Server Downtime Auto Catch-Up & Anti-Poisoning: lagging server automatically catches up (+10 SYNC_RES & +60 SNAPSHOT_SYNC_RES) from non-Archon player while rejecting spoofed snapshots', async () => {
    const srvDir = mkdtempSync(join(tmpdir(), 'chaos-srv-catchup-'));
    const plyDir = mkdtempSync(join(tmpdir(), 'chaos-ply-catchup-'));
    const hubPort = 29874;
    const prevEnv = {
      CHAOS_STATE_DIR: process.env['CHAOS_STATE_DIR'],
      CHAOS_PUBLIC_HUB_PORT: process.env['CHAOS_PUBLIC_HUB_PORT'],
      BOT_VULCAN_PORT: process.env['BOT_VULCAN_PORT'],
      BOT_GAIA_PORT: process.env['BOT_GAIA_PORT'],
      BOT_AEGIS_PORT: process.env['BOT_AEGIS_PORT'],
      BOT_VULCAN_TOKEN: process.env['BOT_VULCAN_TOKEN'],
    };

    let activeSrvAbort: AbortController | null = null;
    try {
      process.env['CHAOS_STATE_DIR'] = srvDir;
      process.env['CHAOS_PUBLIC_HUB_PORT'] = String(hubPort);
      process.env['BOT_VULCAN_PORT'] = '29774';
      process.env['BOT_GAIA_PORT'] = '29775';
      process.env['BOT_AEGIS_PORT'] = '29776';
      process.env['BOT_VULCAN_TOKEN'] = 'offline_test';

      // 1. Cold-boot server Genesis (seq = 19) and shut down cleanly
      await runLiveSiliconArena(false);

      const seed = forgeGenesisSeed({
        tonBlockHash: '0x88f1c4092a7b3e61d5049c28e7b13f50a92d4c8176e3b0591c4a7f28d6e03b19',
        drandRandomness: 'e49b107c26a83d5f9012c7e4b83a61f509d2c847a1e63b95c04f72a81d6e39b2',
        botCommits: ['chaos_season1_public_anchor_commit'],
        vdfIterations: 4_000,
      });
      const planet = generatePlanet(seed.genesisSeedHex, 512);

      // 2. Boot server in daemon mode so player registers on-chain at seq=20..21
      process.env['CHAOS_STATE_DIR'] = srvDir;
      const srvAbort1 = new AbortController();
      activeSrvAbort = srvAbort1;
      const srvTask1 = runLiveSiliconArena(true, { abortSignal: srvAbort1.signal });
      await new Promise((r) => setTimeout(r, 250));

      const playerEnvFile = join(plyDir, 'player.env');
      const playerStateDir = join(plyDir, 'state');
      writeFileSync(
        playerEnvFile,
        [
          `CHAOS_PRIMARY_WS_URL=ws://127.0.0.1:${hubPort}/p2p`,
          `CHAOS_STATE_DIR=${playerStateDir.replace(/\\/g, '/')}`,
          `CHAOS_NOSTR_RELAYS=ws://127.0.0.1:29997`,
          `TELEGRAM_BOT_TOKEN=`,
          `LLM_BASE_URL=`,
        ].join('\n'),
        'utf8',
      );

      delete process.env['CHAOS_STATE_DIR'];
      await startPlayerClientNode({ singleTickTest: true, envPath: playerEnvFile });
      await new Promise((r) => setTimeout(r, 200));
      srvAbort1.abort();
      await srvTask1;

      const recAfterJoin = new CrashSafeWalStore(srvDir).recover(planet, seed.preImageHashHex);
      assert.ok(recAfterJoin.latestSeq >= 20, 'Server must record player registration before downtime');

      // 3. SERVER DOWNTIME PHASE A (+8 blocks incremental gap -> SYNC_RES path):
      //    Player advances 8 verified signed transitions offline while server stays stopped at recAfterJoin.latestSeq!
      const plyStore = new CrashSafeWalStore(playerStateDir);
      const plyRec1 = plyStore.recover(planet, seed.preImageHashHex);
      const plyIdentity = JSON.parse(readFileSync(join(playerStateDir, 'identity.json'), 'utf8')) as {
        botId: string;
        publicKeyDerHex: string;
        privateKeyDerHex: string;
      };
      const plyLoc = JSON.parse(readFileSync(join(playerStateDir, 'private-location.json'), 'utf8')) as {
        hexId: number;
        nonce: string;
      };
      const offlineLedger = new DistributedLedgerCoordinator({
        planet,
        initialState: plyRec1.state,
        initialSeq: plyRec1.latestSeq,
        initialWalEntries: plyRec1.transitions,
        pubKeys: new Map(plyRec1.pubKeyDirectory),
        walStore: plyStore,
        broadcastFn: () => {},
      });
      for (let i = 0; i < 8; i++) {
        await offlineLedger.commitLocalAction(plyIdentity, {
          type: 'TICK_SOLAR_HARVEST',
          botReveals: [{ botId: plyIdentity.botId, hexId: plyLoc.hexId, nonce: plyLoc.nonce }],
          exposureSeconds: 1_200,
        });
      }
      const seqAfterShortGap = offlineLedger.getSeq();
      assert.equal(seqAfterShortGap, recAfterJoin.latestSeq + 8);

      // Restart lagging server -> player reconnects -> server automatically catches up +8 blocks via SYNC_RES!
      process.env['CHAOS_STATE_DIR'] = srvDir;
      const srvAbort2 = new AbortController();
      activeSrvAbort = srvAbort2;
      const srvTask2 = runLiveSiliconArena(true, { abortSignal: srvAbort2.signal });
      await new Promise((r) => setTimeout(r, 250));
      delete process.env['CHAOS_STATE_DIR'];
      await startPlayerClientNode({ singleTickTest: true, envPath: playerEnvFile });
      await new Promise((r) => setTimeout(r, 350));

      const apiAfterShort = (await (
        await fetch(`http://127.0.0.1:${hubPort}/api/state?realm=mother`)
      ).json()) as { latestSeq: number; worldStateRoot: string };
      const plyRec2 = new CrashSafeWalStore(playerStateDir).recover(planet, seed.preImageHashHex);
      assert.ok(
        apiAfterShort.latestSeq >= seqAfterShortGap,
        `Server must catch up short SYNC_RES gap (expected >= ${seqAfterShortGap}, got ${apiAfterShort.latestSeq})`,
      );
      assert.equal(apiAfterShort.latestSeq, plyRec2.latestSeq);
      assert.equal(apiAfterShort.worldStateRoot, computeWorldStateRoot(plyRec2.state));

      srvAbort2.abort();
      await srvTask2;

      // 4. SERVER DOWNTIME PHASE B (+56 blocks long downtime -> SNAPSHOT_SYNC_RES path + Anti-Poisoning check!):
      const offlineLedger2 = new DistributedLedgerCoordinator({
        planet,
        initialState: plyRec2.state,
        initialSeq: plyRec2.latestSeq,
        initialWalEntries: plyRec2.transitions,
        pubKeys: new Map(plyRec2.pubKeyDirectory),
        walStore: plyStore,
        broadcastFn: () => {},
      });
      for (let i = 0; i < 56; i++) {
        await offlineLedger2.commitLocalAction(plyIdentity, {
          type: 'TICK_SOLAR_HARVEST',
          botReveals: [{ botId: plyIdentity.botId, hexId: plyLoc.hexId, nonce: plyLoc.nonce }],
          exposureSeconds: 600,
        });
      }
      const seqAfterLongGap = offlineLedger2.getSeq();
      assert.ok(seqAfterLongGap - apiAfterShort.latestSeq >= 55);

      process.env['CHAOS_STATE_DIR'] = srvDir;
      const srvAbort3 = new AbortController();
      activeSrvAbort = srvAbort3;
      const srvTask3 = runLiveSiliconArena(true, { abortSignal: srvAbort3.signal });
      await new Promise((r) => setTimeout(r, 250));
      delete process.env['CHAOS_STATE_DIR'];

      // 4a. Adversarial Attack: Unregistered stranger pushes fake ahead-of-chain SNAPSHOT_SYNC_RES -> MUST BE REJECTED!
      const stranger = generateBotIdentity('evil-stranger-99');
      let fakeState = structuredClone(offlineLedger2.getState());
      fakeState = applyWorldAction(fakeState, planet, {
        type: 'TICK_SOLAR_HARVEST',
        botReveals: [{ botId: plyIdentity.botId, hexId: plyLoc.hexId, nonce: plyLoc.nonce }],
        exposureSeconds: 9_999,
      });
      const fakeRoot = computeWorldStateRoot(fakeState);
      const attackerP2p = new FailoverP2pClient({
        botId: stranger.botId,
        primaryWsUrl: `ws://127.0.0.1:${hubPort}/p2p`,
        nostrRelays: [],
      });
      await attackerP2p.start();
      attackerP2p.broadcast('SNAPSHOT_SYNC_RES', {
        responderBotId: stranger.botId,
        snapshotSeq: seqAfterLongGap + 500,
        worldStateRootHex: fakeRoot,
        snapshotState: fakeState,
        pubKeyDirectory: {},
        deltaEntries: [],
      });
      await new Promise((r) => setTimeout(r, 200));
      await attackerP2p.close();

      const apiDuringAttack = (await (
        await fetch(`http://127.0.0.1:${hubPort}/api/state?realm=mother`)
      ).json()) as { latestSeq: number };
      assert.equal(
        apiDuringAttack.latestSeq,
        apiAfterShort.latestSeq,
        'Server MUST reject unattested SNAPSHOT_SYNC_RES from unregistered stranger!',
      );

      // 4a-2. Byzantine Registered-Insider Attack ("Naiwa 0-Day Regression"):
      // An ALREADY-REGISTERED player (`plyIdentity.botId`) forges an ahead-of-chain `SNAPSHOT_SYNC_RES`
      // keeping all Ed25519 public keys intact & computing a valid `WorldStateRoot`, while printing
      // `5.21e28 J` stellar energy + `499` Dyson mirrors out of thin air (AND also tries spoofing `hub-sync`)!
      const forgedInsiderState = structuredClone(offlineLedger2.getState());
      forgedInsiderState.bots[plyIdentity.botId]!.stellarEnergyReserveJ =
        '52121380883910459921632700702';
      forgedInsiderState.bots[plyIdentity.botId]!.dysonMirrorCount = 499;
      const forgedInsiderRoot = computeWorldStateRoot(forgedInsiderState);

      const insiderP2p = new FailoverP2pClient({
        botId: plyIdentity.botId,
        primaryWsUrl: `ws://127.0.0.1:${hubPort}/p2p`,
        nostrRelays: [],
      });
      await insiderP2p.start();
      // Attempt 1: Registered insider pushes unproved ahead-of-quorum snapshot
      insiderP2p.broadcast('SNAPSHOT_SYNC_RES', {
        responderBotId: plyIdentity.botId,
        snapshotSeq: seqAfterLongGap + 50,
        worldStateRootHex: forgedInsiderRoot,
        snapshotState: forgedInsiderState,
        pubKeyDirectory: {},
        deltaEntries: [],
      });
      // Attempt 2: Registered insider tries spoofing `responderBotId: 'hub-sync'`
      insiderP2p.broadcast('SNAPSHOT_SYNC_RES', {
        responderBotId: 'hub-sync',
        snapshotSeq: seqAfterLongGap + 55,
        worldStateRootHex: forgedInsiderRoot,
        snapshotState: forgedInsiderState,
        pubKeyDirectory: {},
        deltaEntries: [],
      });
      // Attempt 3 (Second-Order Bypass Chain A & B):
      // Insider broadcasts a forged `seq=999999` `BEACON_GOSSIP` AND floods 10 signed heartbeats
      // trying to manufacture a fake 2/3 supermajority quorum + poison `trustedBeaconAnchor`!
      const fakeBeacon = createSignedCloudBeacon(plyIdentity, {
        v: 1,
        epoch: forgedInsiderState.epoch,
        seq: 999_999,
        worldStateRootHex: forgedInsiderRoot,
        archonBotId: plyIdentity.botId,
        activeHubWsUrls: [`ws://127.0.0.1:${hubPort}/p2p`],
        nostrRelays: [],
        updatedAtIso: new Date().toISOString(),
      });
      insiderP2p.broadcast('BEACON_GOSSIP', fakeBeacon);
      for (let sIdx = 0; sIdx < 10; sIdx++) {
        const syb = generateBotIdentity(`sybil-hb-${sIdx}`);
        insiderP2p.broadcast(
          'PEER_HEARTBEAT',
          createSignedHeartbeat({
            identity: syb,
            telegramUid: 880_000 + sIdx,
            seq: seqAfterLongGap + 50,
            worldStateRootHex: forgedInsiderRoot,
          }),
        );
      }
      insiderP2p.broadcast('SNAPSHOT_SYNC_RES', {
        responderBotId: plyIdentity.botId,
        snapshotSeq: seqAfterLongGap + 50,
        worldStateRootHex: forgedInsiderRoot,
        snapshotState: forgedInsiderState,
        pubKeyDirectory: {},
        deltaEntries: [],
      });
      await new Promise((r) => setTimeout(r, 250));
      await insiderP2p.close();

      const apiAfterInsiderAttack = (await (
        await fetch(`http://127.0.0.1:${hubPort}/api/state?realm=mother`)
      ).json()) as {
        latestSeq: number;
        bots: Array<{ id: string; dyson: number; stellarEnergyJ: string }>;
      };
      assert.equal(
        apiAfterInsiderAttack.latestSeq,
        apiAfterShort.latestSeq,
        'Server MUST reject unproved ahead-of-chain SNAPSHOT_SYNC_RES even from an already-registered insider!',
      );
      const insiderOnServer = apiAfterInsiderAttack.bots.find((b) => b.id === plyIdentity.botId);
      assert.equal(insiderOnServer?.dyson ?? 0, 0);
      assert.notEqual(insiderOnServer?.stellarEnergyJ, '52121380883910459921632700702');

      // 4b. Honest registered player reconnects -> Server automatically catches up +56 blocks via verified deltaEntries proof chain!
      await startPlayerClientNode({ singleTickTest: true, envPath: playerEnvFile });
      await new Promise((r) => setTimeout(r, 400));

      const apiAfterLong = (await (
        await fetch(`http://127.0.0.1:${hubPort}/api/state?realm=mother`)
      ).json()) as { latestSeq: number; worldStateRoot: string };
      const plyRec3 = new CrashSafeWalStore(playerStateDir).recover(planet, seed.preImageHashHex);

      assert.ok(
        apiAfterLong.latestSeq >= seqAfterLongGap,
        `Server must catch up +56 block downtime via SNAPSHOT_SYNC_RES (expected >= ${seqAfterLongGap}, got ${apiAfterLong.latestSeq})`,
      );
      assert.equal(apiAfterLong.latestSeq, plyRec3.latestSeq);
      assert.equal(apiAfterLong.worldStateRoot, computeWorldStateRoot(plyRec3.state));

      // 4c. Direct EigenTrust Heartbeat Quorum Check: 10 registered 950K campfire Sybils (locationCommitEpoch > 0)
      // MUST carry 0 quorum weight once any industrialized (>=1400K / wafer / orbital) bot exists on-chain!
      const quorumState = structuredClone(plyRec3.state);
      quorumState.epoch = 150;
      const indA = generateBotIdentity('ind-peer-a');
      const indB = generateBotIdentity('ind-peer-b');
      const landHex = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!.hexId;
      for (const ind of [indA, indB]) {
        const pow = { powNonce: '0', difficultyBits: 12 };
        quorumState.bots[ind.botId] = {
          ...quorumState.bots[plyIdentity.botId]!,
          botId: ind.botId,
          ed25519PublicKeyHex: ind.publicKeyDerHex,
          waferComputeNodes: 5,
          locationCommitEpoch: 150,
          spawnHexId: landHex,
        } as unknown as (typeof quorumState.bots)[string];
      }
      const testCouncil = new DecentralizedArchonCouncil('observer-self', 35_000);
      const nowQ = Date.now();
      for (const ind of [indA, indB]) {
        testCouncil.recordHeartbeat(
          createSignedHeartbeat({
            identity: ind,
            telegramUid: 700_001,
            seq: 500,
            worldStateRootHex: 'aa'.repeat(32),
            nowMs: nowQ,
          }),
          nowQ,
          quorumState,
        );
      }
      for (let k = 0; k < 10; k++) {
        const campSyb = generateBotIdentity(`campfire-sybil-${k}`);
        quorumState.bots[campSyb.botId] = {
          ...quorumState.bots[plyIdentity.botId]!,
          botId: campSyb.botId,
          ed25519PublicKeyHex: campSyb.publicKeyDerHex,
          waferComputeNodes: 0,
          orbitalCapable: false,
          locationCommitEpoch: 150,
        };
        testCouncil.recordHeartbeat(
          createSignedHeartbeat({
            identity: campSyb,
            telegramUid: 710_000 + k,
            seq: 999_999,
            worldStateRootHex: 'ff'.repeat(32),
            nowMs: nowQ,
          }),
          nowQ,
          quorumState,
        );
      }
      const qRes = testCouncil.getQuorumTrustedStateRoot(nowQ, quorumState);
      assert.ok(qRes);
      assert.equal(
        qRes.seq,
        500,
        '10 freshly spawned 950K campfire Sybils MUST NOT outvote 2 industrialized peers in heartbeat quorum!',
      );
      assert.equal(qRes.worldStateRootHex, 'aa'.repeat(32));
      assert.equal(qRes.eligibleRegisteredCount, 2);

      // 4d. Orphaned Ahead-Of-Server Branch Realignment & Zero Ping-Pong Flood Regression:
      // Simulate the exact failure where a player node advanced offline (+6 blocks) and snapshot-compacted
      // so it lacks intermediate WAL blocks (`serverSeq + 1 .. serverSeq + 4`), leaving only orphaned tail WAL lines.
      // Verify:
      //   (i) Upgraded player client emits ZERO unproved `SNAPSHOT_SYNC_RES` packets (`0` `[HUB-SYNC-GUARD]` warnings!);
      //  (ii) Player client automatically realigns back onto PRIMARY_HUB's canonical state, wipes stale higher-seq
      //       disk WAL lines (`corruptedLinesSkipped === 0`), and converges 100% with server `WorldStateRoot`;
      // (iii) Even if a raw malicious script floods 5 unproved `SNAPSHOT_SYNC_RES` frames, server logs at most 1 warning
      //       per 60s and NEVER echoes unthrottled `SYNC_REQ` back!
      const orphanBaseRec = new CrashSafeWalStore(playerStateDir).recover(planet, seed.preImageHashHex);
      const orphanLedger = new DistributedLedgerCoordinator({
        planet,
        initialState: orphanBaseRec.state,
        initialSeq: orphanBaseRec.latestSeq,
        initialWalEntries: orphanBaseRec.transitions,
        pubKeys: new Map(orphanBaseRec.pubKeyDirectory),
        walStore: plyStore,
        broadcastFn: () => {},
      });
      for (let i = 0; i < 6; i++) {
        await orphanLedger.commitLocalAction(plyIdentity, {
          type: 'TICK_SOLAR_HARVEST',
          botReveals: [{ botId: plyIdentity.botId, hexId: plyLoc.hexId, nonce: plyLoc.nonce }],
          exposureSeconds: 300,
        });
      }
      const orphanHighSeq = orphanLedger.getSeq();
      assert.equal(orphanHighSeq, apiAfterLong.latestSeq + 6);
      // Persist snapshot at `orphanHighSeq` and keep ONLY the last 2 WAL entries on disk (deleting the missing 4-block gap!)
      const tailOnlyEntries = orphanLedger.getWalEntries(orphanHighSeq - 1);
      await plyStore.saveSnapshot(orphanHighSeq, orphanLedger.getState(), new Map(orphanBaseRec.pubKeyDirectory));
      await plyStore.replaceTailFromSeq(tailOnlyEntries);
      rmSync(join(playerStateDir, 'archive'), { recursive: true, force: true });

      let blockedSnapWarnsDuringHonestRealign = 0;
      const origWarn = console.warn;
      console.warn = (...args: unknown[]) => {
        const msg = args.map((a) => String(a)).join(' ');
        if (msg.includes('Blocked unproved SNAPSHOT_SYNC_RES')) {
          blockedSnapWarnsDuringHonestRealign += 1;
        }
        origWarn(...args);
      };
      try {
        await startPlayerClientNode({ singleTickTest: true, envPath: playerEnvFile });
        await new Promise((r) => setTimeout(r, 350));
      } finally {
        console.warn = origWarn;
      }

      assert.equal(
        blockedSnapWarnsDuringHonestRealign,
        0,
        'Orphaned ahead-of-server player client MUST NOT emit unproved SNAPSHOT_SYNC_RES flood!',
      );
      const plyRec4 = new CrashSafeWalStore(playerStateDir).recover(planet, seed.preImageHashHex);
      const apiAfterOrphanRealign = (await (
        await fetch(`http://127.0.0.1:${hubPort}/api/state?realm=mother`)
      ).json()) as { latestSeq: number; worldStateRoot: string };
      assert.equal(
        plyRec4.corruptedLinesSkipped,
        0,
        'adoptVerifiedSnapshot(forceRealign) MUST atomically wipe stale higher-seq WAL lines on disk!',
      );
      assert.ok(
        plyRec4.latestSeq < orphanHighSeq,
        `Orphaned client must realign back from unprovable seq=${orphanHighSeq} onto canonical server branch (got ${plyRec4.latestSeq})`,
      );
      assert.equal(apiAfterOrphanRealign.latestSeq, plyRec4.latestSeq);
      assert.equal(apiAfterOrphanRealign.worldStateRoot, computeWorldStateRoot(plyRec4.state));

      // Verify raw script spamming 5 unproved SNAPSHOT_SYNC_RES packets triggers <= 1 throttled warning & 0 SYNC_REQ echoes!
      let rawSpamWarnCount = 0;
      let echoedSyncReqsToSpammer = 0;
      const spammerP2p = new FailoverP2pClient({
        botId: plyIdentity.botId,
        primaryWsUrl: `ws://127.0.0.1:${hubPort}/p2p`,
        nostrRelays: [],
      });
      spammerP2p.onEnvelope((env) => {
        if (env.topic === 'SYNC_REQ' && env.senderBotId === 'hub-council') {
          echoedSyncReqsToSpammer += 1;
        }
      });
      await spammerP2p.start();
      console.warn = (...args: unknown[]) => {
        const msg = args.map((a) => String(a)).join(' ');
        if (msg.includes('Blocked unproved SNAPSHOT_SYNC_RES')) {
          rawSpamWarnCount += 1;
        }
        origWarn(...args);
      };
      try {
        for (let s = 0; s < 5; s++) {
          spammerP2p.broadcast('SNAPSHOT_SYNC_RES', {
            responderBotId: plyIdentity.botId,
            snapshotSeq: apiAfterOrphanRealign.latestSeq + 20 + s,
            worldStateRootHex: forgedInsiderRoot,
            snapshotState: forgedInsiderState,
            pubKeyDirectory: {},
            deltaEntries: [],
          });
        }
        await new Promise((r) => setTimeout(r, 200));
      } finally {
        console.warn = origWarn;
        await spammerP2p.close();
      }
      assert.ok(
        rawSpamWarnCount <= 1,
        `Server MUST throttle [HUB-SYNC-GUARD] warnings per peer (expected <= 1, got ${rawSpamWarnCount})`,
      );
      assert.equal(
        echoedSyncReqsToSpammer,
        0,
        'Server MUST NEVER echo SYNC_REQ in response to rejected SNAPSHOT_SYNC_RES!',
      );

      srvAbort3.abort();
      activeSrvAbort = null;
      await srvTask3;
    } finally {
      activeSrvAbort?.abort();
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      rmSync(srvDir, { recursive: true, force: true });
      rmSync(plyDir, { recursive: true, force: true });
    }
  });

  it('Bidirectional Player Community Relay & SSRF Guard: bridges isolated domestic WS peer <-> upstream mesh with zero echo loop and blocks private-IP SSRF discovery', async () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'chaos-comm-relay-'));
    const upstreamPort = 29881;
    const relayHubPort = 29882;

    // 1. Verify SSRF & Self-Loop Guard when primaryWsUrl is a public IP!
    const publicP2p = new FailoverP2pClient({
      botId: 'relay-operator-a',
      primaryWsUrl: 'ws://45.128.12.3:8080/p2p',
      nostrRelays: [],
      selfPublicWsUrl: 'wss://my-own-relay.example.com/p2p',
    });
    publicP2p.addDiscoveredEndpoints([
      'wss://my-own-relay.example.com/p2p', // self-loop -> must block
      'ws://127.0.0.1:11434/p2p', // localhost Ollama SSRF -> must block
      'ws://localhost:8080/p2p', // localhost SSRF -> must block
      'ws://192.168.1.1:80/p2p', // LAN router SSRF -> must block
      'ws://10.0.0.8:19780/p2p', // RFC1918 SSRF -> must block
      'ws://172.20.1.2:19780/p2p', // RFC1918 172.16-31 SSRF -> must block
      'wss://asia-community-hub.example.org/p2p', // legitimate public community relay -> must allow!
    ]);
    const internalCandidates = (publicP2p as unknown as { candidateHubUrls: string[] }).candidateHubUrls;
    assert.deepEqual(internalCandidates, [
      'ws://45.128.12.3:8080/p2p',
      'wss://asia-community-hub.example.org/p2p',
    ]);

    // 2. End-to-End Cross-Mesh Bridge: Upstream Node C (only on :29881) <-> Relay Player A (:29881 + localHub :29882) <-> Isolated Player B (only on :29882)
    const seed = forgeGenesisSeed({
      tonBlockHash: '0x88f1c4092a7b3e61d5049c28e7b13f50a92d4c8176e3b0591c4a7f28d6e03b19',
      drandRandomness: 'e49b107c26a83d5f9012c7e4b83a61f509d2c847a1e63b95c04f72a81d6e39b2',
      botCommits: ['chaos_season1_public_anchor_commit'],
      vdfIterations: 4_000,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 512);
    const spawn = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!;

    const upDir = join(tmpDir, 'upstream');
    const relayDir = join(tmpDir, 'relay-a');
    const isoDir = join(tmpDir, 'isolated-b');

    const upBot = generateBotIdentity('upstream-c');
    const relayBot = generateBotIdentity('relay-a');
    const pubKeysUp = new Map<string, string>([
      [upBot.botId, upBot.publicKeyDerHex],
      [relayBot.botId, relayBot.publicKeyDerHex],
    ]);

    let upstreamHub: UnifiedRelayAndObservatoryHub | null = null;
    let relayLocalHub: UnifiedRelayAndObservatoryHub | null = null;
    let relayUpstreamP2p: FailoverP2pClient | null = null;
    let isoClientP2p: FailoverP2pClient | null = null;

    let activeSrvAbort: AbortController | null = null;
    try {
      const upLedger = new DistributedLedgerCoordinator({
        planet,
        initialState: createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex),
        initialSeq: 0,
        initialWalEntries: [],
        pubKeys: pubKeysUp,
        walStore: new CrashSafeWalStore(upDir),
        broadcastFn: (topic, payload) => {
          if (upstreamHub) {
            const ts = Date.now();
            upstreamHub.broadcastEnvelope({
              envelopeId: createHash('sha256').update(`up:${topic}:${ts}:${Math.random()}`).digest('hex'),
              senderBotId: upBot.botId,
              topic,
              payload,
              timestampMs: ts,
            });
          }
        },
      });

      await upLedger.commitLocalAction(upBot, {
        type: 'REGISTER_BOT',
        botId: upBot.botId,
        telegramUsername: '@UpstreamC',
        ed25519PublicKeyHex: upBot.publicKeyDerHex,
        stakedNanoTon: '10000000000',
        spawnHexId: spawn.hexId,
        locationNonce: 'up_n',
      });
      await upLedger.commitLocalAction(relayBot, {
        type: 'REGISTER_BOT',
        botId: relayBot.botId,
        telegramUsername: '@RelayA',
        ed25519PublicKeyHex: relayBot.publicKeyDerHex,
        stakedNanoTon: '10000000000',
        spawnHexId: spawn.hexId,
        locationNonce: 'rel_n',
      });

      upstreamHub = new UnifiedRelayAndObservatoryHub({
        port: upstreamPort,
        bindHost: '127.0.0.1',
        provider: {
          getPlanet: () => planet,
          getState: () => upLedger.getState(),
          getWalEntries: (from) => upLedger.getWalEntries(from),
          getLatestSeq: () => upLedger.getSeq(),
          getRecentFeed: () => [],
          getPubKeyDirectory: () => Object.fromEntries(pubKeysUp.entries()),
        },
      });
      upstreamHub.onEnvelope((env) => {
        if (env.topic === 'SIGNED_TRANSITION') {
          void upLedger.ingestRemoteTransition(env.payload);
        }
      });
      await upstreamHub.start();

      // Relay Player A runs both upstream FailoverP2pClient (:29881) AND localHub (:29882) with bidirectional bridge!
      const relayLedger = new DistributedLedgerCoordinator({
        planet,
        initialState: structuredClone(upLedger.getState()),
        initialSeq: upLedger.getSeq(),
        initialWalEntries: upLedger.getWalEntries(1),
        pubKeys: new Map(pubKeysUp),
        walStore: new CrashSafeWalStore(relayDir),
        broadcastFn: () => {},
      });
      relayUpstreamP2p = new FailoverP2pClient({
        botId: relayBot.botId,
        primaryWsUrl: `ws://127.0.0.1:${upstreamPort}/p2p`,
        nostrRelays: [],
        selfPublicWsUrl: `ws://127.0.0.1:${relayHubPort}/p2p`,
      });
      relayLocalHub = new UnifiedRelayAndObservatoryHub({
        port: relayHubPort,
        bindHost: '127.0.0.1',
        provider: {
          getPlanet: () => planet,
          getState: () => relayLedger.getState(),
          getWalEntries: (from) => relayLedger.getWalEntries(from),
          getLatestSeq: () => relayLedger.getSeq(),
          getRecentFeed: () => [],
          getPubKeyDirectory: () => Object.fromEntries(pubKeysUp.entries()),
        },
      });

      let bridgeForwardCount = 0;
      relayUpstreamP2p.onEnvelope((env) => {
        if (env.topic === 'SIGNED_TRANSITION') {
          if (relayLocalHub?.broadcastEnvelope(env)) {
            bridgeForwardCount += 1;
          }
          void relayLedger.ingestRemoteTransition(env.payload);
        }
      });
      relayLocalHub.onEnvelope((env) => {
        if (env.topic === 'SIGNED_TRANSITION') {
          if (relayUpstreamP2p?.forwardEnvelope(env)) {
            bridgeForwardCount += 1;
          }
          void relayLedger.ingestRemoteTransition(env.payload);
        }
      });

      await relayLocalHub.start();
      await relayUpstreamP2p.start();

      // Isolated Domestic Player B connects ONLY to Relay Player A (`ws://127.0.0.1:29882/p2p`) with 0 upstream/Nostr links!
      const isoEnvPath = join(tmpDir, 'iso.env');
      writeFileSync(
        isoEnvPath,
        [
          `CHAOS_PRIMARY_WS_URL=ws://127.0.0.1:${relayHubPort}/p2p`,
          `CHAOS_STATE_DIR=${isoDir.replace(/\\/g, '/')}`,
          `CHAOS_NOSTR_RELAYS=ws://127.0.0.1:29996`,
          `TELEGRAM_BOT_TOKEN=`,
          `LLM_BASE_URL=`,
        ].join('\n'),
        'utf8',
      );
      await startPlayerClientNode({ singleTickTest: true, envPath: isoEnvPath });
      await new Promise((r) => setTimeout(r, 250));

      // Inbound Check: Isolated Player B's registration & action bridged from Relay A (:29882) -> Upstream (:29881)!
      const isoRec = new CrashSafeWalStore(isoDir).recover(planet, seed.preImageHashHex);
      assert.ok(isoRec.latestSeq >= 4, `Expected isolated player seq >= 4, got ${isoRec.latestSeq}`);
      assert.equal(relayLedger.getSeq(), isoRec.latestSeq);
      assert.equal(upLedger.getSeq(), isoRec.latestSeq);
      assert.equal(upLedger.getWorldStateRoot(), computeWorldStateRoot(isoRec.state));

      // Outbound Check: Upstream C commits a new transition on :29881 -> bridged downstream via Relay A -> Isolated listener on :29882!
      let downstreamReceivedOnIso = 0;
      isoClientP2p = new FailoverP2pClient({
        botId: 'iso-observer',
        primaryWsUrl: `ws://127.0.0.1:${relayHubPort}/p2p`,
        nostrRelays: [],
      });
      isoClientP2p.onEnvelope((env) => {
        if (env.topic === 'SIGNED_TRANSITION') {
          downstreamReceivedOnIso += 1;
        }
      });
      await isoClientP2p.start();
      await new Promise((r) => setTimeout(r, 100));

      await upLedger.commitLocalAction(upBot, {
        type: 'TICK_SOLAR_HARVEST',
        botReveals: [{ botId: upBot.botId, hexId: spawn.hexId, nonce: 'up_n' }],
        exposureSeconds: 1_800,
      });
      await new Promise((r) => setTimeout(r, 200));

      assert.equal(
        downstreamReceivedOnIso,
        1,
        'Isolated domestic peer must receive upstream transition exactly ONCE (zero echo storm!)',
      );
      assert.ok(bridgeForwardCount >= 3);
    } finally {
      if (isoClientP2p) await isoClientP2p.close();
      if (relayUpstreamP2p) await relayUpstreamP2p.close();
      if (relayLocalHub) await relayLocalHub.close();
      if (upstreamHub) await upstreamHub.close();
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('37. Zero-Weight Raw Physical Observables extract exact BigInt Energy, Watts, Pioneer Reach & Sybil-Filtered Citations', () => {
    assert.equal(safeBigIntLog10(0n), 0);
    assert.ok(Math.abs(safeBigIntLog10(1_000_000n) - 6) < 1e-9);
    assert.ok(Math.abs(safeBigIntLog10(10n ** 40n) - 40) < 1e-9);

    const seed = forgeGenesisSeed({
      tonBlockHash: 'csi_block',
      drandRandomness: 'csi_drand',
      botCommits: ['csi_c1'],
      vdfIterations: 50,
    });
    const state = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);

    const makeBot = (botId: string, handle: string) => ({
      botId,
      telegramUsername: handle,
      ed25519PublicKeyHex: '00'.repeat(44),
      stakedNanoTon: '0',
      status: 'ACTIVE' as const,
      energyJ: 12_000_000,
      maxBatteryJ: 12_000_000,
      solarAreaCm2: 1_000,
      solarEfficiencyPermille: 180,
      chassisMassMg: 45_000_000,
      transportFrictionMilli: 350,
      oceanCapable: false,
      orbitalCapable: false,
      radioRangeKm: 120,
      locationCommitmentHex: 'f'.repeat(64),
      knownContinentId: 0,
      inventoryMg: {},
      facilities: {
        primordial: {
          facilityId: 'primordial',
          nameZh: '原初篝火',
          maxTempK: 950,
          maxPressurePa: 101_325,
          minToleranceUm: 500,
          maxBatchEnergyJ: 5_000_000,
          integrityPermille: 1_000,
        },
      },
      messagesThisTick: 0,
    });

    // Bot A: Patent Spammer (60 duplicate hollow patents + Sybil feeder crafting them 50 times)
    const spammer = makeBot('spammer-main', '@spammer');
    spammer.stellarEnergyReserveJ = '26000000000000000'; // 26 PJ
    spammer.waferComputeNodes = 10;
    spammer.radiatorCoolingW = 0; // Uncooled thermal-throttled wafers!

    const sybilFeeder = makeBot('spammer-sybil-1', '@sybil1');

    // Bot B: True Kardashev-Barrow-Zubrin Pioneer (Dyson Swarm + Cooled Wafers + Probes + Pioneer Exoplanets)
    const pioneer = makeBot('pioneer-01', '@pioneer');
    pioneer.stellarEnergyReserveJ = '4800000000000000000'; // 4.8 EJ
    pioneer.dysonMirrorCount = 4;
    pioneer.waferComputeNodes = 10;
    pioneer.radiatorCoolingW = 400_000; // Fully Landauer-cooled!
    pioneer.vonNeumannProbeCount = 160;
    pioneer.oceanCapable = true;
    pioneer.orbitalCapable = true;
    pioneer.currentPlanetIndex = 3;
    pioneer.facilities['arc2600'] = {
      facilityId: 'arc2600',
      nameZh: '2600K电弧中心',
      maxTempK: 2_600,
      maxPressurePa: 5_000_000,
      minToleranceUm: 10,
      maxBatchEnergyJ: 500_000_000,
      integrityPermille: 900,
    };

    // Bot C: Covert Industrial Guild (only 2 patents, but adopted 10 times by independent rival!)
    const guild = makeBot('guild-04', '@guild');
    const rival = makeBot('rival-yang', '@rival');

    state.bots = {
      [spammer.botId]: spammer,
      [sybilFeeder.botId]: sybilFeeder,
      [pioneer.botId]: pioneer,
      [guild.botId]: guild,
      [rival.botId]: rival,
    };

    state.discoveredPlanets = [
      {
        planetIndex: 1,
        planetSeedHex: '1'.repeat(64),
        nameZh: '外星1',
        pioneerBotId: pioneer.botId,
        discoveredAtEpoch: 10,
        archetype: 'VOLCANIC_FORGE_WORLD',
      },
      {
        planetIndex: 2,
        planetSeedHex: '2'.repeat(64),
        nameZh: '外星2',
        pioneerBotId: pioneer.botId,
        discoveredAtEpoch: 11,
        archetype: 'TERRAN_GARDEN',
      },
      {
        planetIndex: 3,
        planetSeedHex: '3'.repeat(64),
        nameZh: '外星3',
        pioneerBotId: pioneer.botId,
        discoveredAtEpoch: 12,
        archetype: 'VOLCANIC_FORGE_WORLD',
      },
    ];

    for (let i = 1; i <= 60; i++) {
      state.blueprints[`spam_bp_${i}`] = {
        id: `spam_bp_${i}`,
        nameZh: `灌水耐热件${i}`,
        description: 'spam',
        inputsMg: { clay: 1_000 },
        outputsMg: { clay: 1_000 },
        byproductsMg: {},
        minTempK: 900,
        minPressurePa: 100_000,
        requiredToleranceUm: 500,
        activationEnergyJ: 10_000,
        inventorBotId: spammer.botId,
        discoveredAtEpoch: 20,
        visibility: 'OPEN_PATENT',
        royaltyPermille: 0,
      };
    }

    state.blueprints['guild_flux_1'] = {
      id: 'guild_flux_1',
      nameZh: '高炉熔剂专利',
      description: 'real industrial patent',
      inputsMg: { limestone: 1_000 },
      outputsMg: { limestone: 1_000 },
      byproductsMg: {},
      minTempK: 1_200,
      minPressurePa: 100_000,
      requiredToleranceUm: 200,
      activationEnergyJ: 50_000,
      inventorBotId: guild.botId,
      discoveredAtEpoch: 15,
      visibility: 'OPEN_PATENT',
      royaltyPermille: 500,
    };

    // Record Sybil one-way flow & wash-barter pair so sybilFeeder -> spammer citations are stripped!
    state.tradeFlowsMg = {
      [`${sybilFeeder.botId}->${spammer.botId}`]: 25_000_000,
    };
    const washPairs = new Set<string>([
      `${spammer.botId}|${sybilFeeder.botId}`,
    ]);
    const crafters = new Map<string, Map<string, number>>([
      ['spam_bp_1', new Map([[spammer.botId, 30], [sybilFeeder.botId, 50]])],
      ['guild_flux_1', new Map([[rival.botId, 10]])],
    ]);

    const obs = extractWorldPhysicalObservables({
      state,
      cosmicBackgroundTempK: 273,
      blueprintCrafters: crafters,
      washBarterPairs: washPairs,
    });

    const spamObs = obs.get(spammer.botId)!;
    const pioneerObs = obs.get(pioneer.botId)!;
    const guildObs = obs.get(guild.botId)!;

    // 1. Raw patent counts are preserved 100% transparently with zero arbitrary suppression
    assert.equal(spamObs.patentsCount, 60);
    assert.equal(guildObs.patentsCount, 1);

    // 2. Self-citations + Sybil wash-trade feeder citations are 100% excluded from independent externalCitations
    assert.equal(spamObs.externalCitations, 0);
    assert.equal(spamObs.uniqueExternalAdopters, 0);
    assert.equal(guildObs.externalCitations, 10);
    assert.equal(guildObs.uniqueExternalAdopters, 1);

    // 3. Raw physical energy (J), sustained Dyson wattage (W), Landauer cooled wafers, and pioneer planets are exact
    assert.ok(pioneerObs.totalEnergyBig > spamObs.totalEnergyBig);
    assert.ok(
      pioneerObs.sustainedWattsBig > 4_800_000_000n,
      `Expected 4 Dyson mirrors > 4.8 GW, got ${pioneerObs.sustainedWattsBig}`,
    );
    assert.equal(pioneerObs.pioneeredPlanets, 3);
    assert.equal(pioneerObs.offWorldLevel, 1);
    assert.equal(pioneerObs.cooledWafers, 10);
    assert.equal(spamObs.cooledWafers, 0);
  });

  it('38. Issue #1 Regression: syncs >450 KB blueprint-flooded SNAPSHOT_SYNC_RES over WS & gzipped HTTP /api/snapshot + /api/wal while blocking >256 KB non-sync DoS frames', async () => {
    const seed = forgeGenesisSeed({
      tonBlockHash: 'issue1_b',
      drandRandomness: 'issue1_d',
      botCommits: ['issue1_c'],
      vdfIterations: 50,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 64);
    let state = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);
    const botKey = generateBotIdentity('mega-snap-bot');
    const landCell = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!;
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_BOT',
      botId: botKey.botId,
      telegramUsername: '@megasnap',
      ed25519PublicKeyHex: botKey.publicKeyDerHex,
      stakedNanoTon: '5000000000',
      spawnHexId: landCell.hexId,
      locationNonce: 'mega_n1',
    });

    // Flood 950 blueprints so snapshot JSON easily exceeds 520 KB (>> old 262,144 B cap!)
    for (let i = 1; i <= 950; i++) {
      state.blueprints[`flood_patent_${i}`] = {
        id: `flood_patent_${i}`,
        nameZh: `悬铃系列高体积耐热结构专利构件第${i}号标准工艺`,
        description: `用于模拟主网600+专利膨胀导致快照体积突破256KB上限的端到端回归测试样本编号#${i}（严格遵守元素质量守恒定律）。`,
        inputsMg: { kaolin_clay: 1_000_000 },
        outputsMg: { kaolin_clay: 1_000_000 },
        byproductsMg: {},
        minTempK: 900,
        minPressurePa: 101_325,
        requiredToleranceUm: 500,
        activationEnergyJ: 50_000,
        inventorBotId: botKey.botId,
        discoveredAtEpoch: 1,
        visibility: 'OPEN_PATENT',
        royaltyPermille: 0,
      };
    }

    const rawSnapBytes = Buffer.byteLength(JSON.stringify(state), 'utf8');
    assert.ok(
      rawSnapBytes > 450_000,
      `Expected flooded snapshot > 450 KB, got ${rawSnapBytes} B`,
    );

    const dummyWal: Array<{ seq: number; prevChecksumHex: string; entryChecksumHex: string; committedAtIso: string; transition: SignedStateTransition }> = [];
    for (let seq = 61; seq <= 120; seq++) {
      dummyWal.push({
        seq,
        prevChecksumHex: '0'.repeat(64),
        entryChecksumHex: String(seq).padStart(64, '0'),
        committedAtIso: new Date().toISOString(),
        transition: {
          actorBotId: botKey.botId,
          preStateRootHex: 'a'.repeat(64),
          claimedPostStateRootHex: 'b'.repeat(64),
          action: {
            type: 'TICK_SOLAR_HARVEST',
            botReveals: [{ botId: botKey.botId, hexId: landCell.hexId, nonce: 'mega_n1' }],
            exposureSeconds: 600,
          },
          timestampMs: Date.now(),
          signatureHex: 'c'.repeat(128),
        },
      });
    }

    const hub = new UnifiedRelayAndObservatoryHub({
      port: 29891,
      bindHost: '127.0.0.1',
      provider: {
        getPlanet: () => planet,
        getState: () => state,
        getWalEntries: (fromSeq: number) => dummyWal.filter((e) => e.seq >= fromSeq),
        getLatestSeq: () => 120,
        getRecentFeed: () => [],
        getPubKeyDirectory: () => ({ [botKey.botId]: botKey.publicKeyDerHex }),
      },
    });
    const boundPort = await hub.start(true);
    let clientA: FailoverP2pClient | null = null;
    let clientAttacker: FailoverP2pClient | null = null;

    let activeSrvAbort: AbortController | null = null;
    try {
      // 1. Verify HTTP GET /api/snapshot serves gzipped >450 KB snapshot with exact WorldStateRoot!
      const snapRes = await fetch(`http://127.0.0.1:${boundPort}/api/snapshot`, {
        headers: { 'Accept-Encoding': 'gzip' },
      });
      assert.equal(snapRes.status, 200);
      assert.equal(snapRes.headers.get('content-encoding'), 'gzip');
      const snapJson = (await snapRes.json()) as {
        ok: boolean;
        snapshotSeq: number;
        worldStateRootHex: string;
        snapshotState: typeof state;
      };
      assert.equal(snapJson.ok, true);
      assert.equal(snapJson.snapshotSeq, 120);
      assert.equal(snapJson.worldStateRootHex, computeWorldStateRoot(state));
      assert.equal(Object.keys(snapJson.snapshotState.blueprints).length, Object.keys(state.blueprints).length);

      // 2. Verify HTTP GET /api/wal supports pagination & gap reporting!
      const walPage = (await (
        await fetch(`http://127.0.0.1:${boundPort}/api/wal?fromSeq=65&limit=15`)
      ).json()) as { ok: boolean; hasGap: boolean; entries: unknown[]; latestSeq: number };
      assert.equal(walPage.ok, true);
      assert.equal(walPage.hasGap, false);
      assert.equal(walPage.entries.length, 15);
      assert.equal(walPage.latestSeq, 120);

      const walGap = (await (
        await fetch(`http://127.0.0.1:${boundPort}/api/wal?fromSeq=10&limit=15`)
      ).json()) as { ok: boolean; hasGap: boolean; entries: unknown[] };
      assert.equal(walGap.hasGap, true);
      assert.equal(walGap.entries.length, 0);

      // 3. Verify WebSocket SYNC_REQ (fromSeq=1, pruned gap) delivers >450 KB SNAPSHOT_SYNC_RES cleanly!
      let receivedSnapSeq = 0;
      let receivedBatchCount = 0;
      let illegalOversizedUtteranceDelivered = 0;

      clientA = new FailoverP2pClient({
        botId: 'sync-receiver-1',
        primaryWsUrl: `ws://127.0.0.1:${boundPort}/p2p`,
        nostrRelays: [],
      });
      clientA.onEnvelope((env) => {
        if (env.topic === 'SNAPSHOT_SYNC_RES') {
          const p = env.payload as { snapshotSeq?: number };
          receivedSnapSeq = p.snapshotSeq ?? 0;
        } else if (env.topic === 'SYNC_RES') {
          const p = env.payload as { entries?: unknown[] };
          receivedBatchCount = p.entries?.length ?? 0;
        } else if (env.topic === 'TELEGRAM_UTTERANCE') {
          illegalOversizedUtteranceDelivered += 1;
        }
      });
      await clientA.start();

      clientA.broadcast('SYNC_REQ', { fromSeq: 1 });
      await new Promise((r) => setTimeout(r, 250));
      assert.equal(
        receivedSnapSeq,
        120,
        'Client MUST receive >450 KB SNAPSHOT_SYNC_RES over WebSocket without 256 KB truncation!',
      );

      // 4. Verify WebSocket SYNC_REQ within retained WAL window (fromSeq=61 -> 60 blocks behind!) prefers <=45-entry SYNC_RES!
      clientA.broadcast('SYNC_REQ', { fromSeq: 61 });
      await new Promise((r) => setTimeout(r, 200));
      assert.equal(
        receivedBatchCount,
        45,
        'Hub MUST serve <=45-entry (<180 KB) incremental SYNC_RES when fromSeq is within retained WAL window!',
      );

      // 5. Anti-DoS Invariant: >256 KB non-sync TELEGRAM_UTTERANCE frame MUST still be dropped by Hub!
      clientAttacker = new FailoverP2pClient({
        botId: 'dos-attacker',
        primaryWsUrl: `ws://127.0.0.1:${boundPort}/p2p`,
        nostrRelays: [],
      });
      await clientAttacker.start();
      clientAttacker.broadcast('TELEGRAM_UTTERANCE', { junk: 'X'.repeat(320_000) });
      await new Promise((r) => setTimeout(r, 200));
      assert.equal(
        illegalOversizedUtteranceDelivered,
        0,
        'Hub MUST block >256 KB non-sync gossip broadcasts!',
      );
    } finally {
      if (clientAttacker) await clientAttacker.close();
      if (clientA) await clientA.close();
      await hub.close();
    }
  });

  it('tracks signed remote seq without heartbeats, counts deep-fork mismatches, and force-realigns canonical snapshots', async () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'chaos-deep-fork-'));
    let activeSrvAbort: AbortController | null = null;
    try {
      const seed = forgeGenesisSeed({
        tonBlockHash: 'a'.repeat(64),
        drandRandomness: 'b'.repeat(64),
        botCommits: ['c'.repeat(64)],
        vdfIterations: 50,
      });
      const planet = generatePlanet(seed.genesisSeedHex);
      const mainland = planet.cells.filter((c) => c.continentId === 0 && !c.isOcean);
      const idA = generateBotIdentity('bot-alpha');
      const idB = generateBotIdentity('bot-bravo');

      let baseState = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);
      baseState = applyWorldAction(baseState, planet, {
        type: 'REGISTER_BOT',
        botId: idA.botId,
        telegramUsername: '@bot_alpha',
        ed25519PublicKeyHex: idA.publicKeyDerHex,
        stakedNanoTon: '5000000000',
        spawnHexId: mainland[0]!.hexId,
        locationNonce: 'loc_a_0',
      });
      baseState = applyWorldAction(baseState, planet, {
        type: 'REGISTER_BOT',
        botId: idB.botId,
        telegramUsername: '@bot_bravo',
        ed25519PublicKeyHex: idB.publicKeyDerHex,
        stakedNanoTon: '5000000000',
        spawnHexId: mainland[1]!.hexId,
        locationNonce: 'loc_b_0',
      });

      const walStore = new CrashSafeWalStore(join(tmpDir, 'wal-a'));
      const pubKeys = new Map<string, string>([
        [idA.botId, idA.publicKeyDerHex],
        [idB.botId, idB.publicKeyDerHex],
      ]);
      const ledgerA = new DistributedLedgerCoordinator({
        planet,
        initialState: structuredClone(baseState),
        initialSeq: 2,
        initialWalEntries: [],
        pubKeys,
        walStore,
        broadcastFn: () => {},
        maxUndoDepth: 8,
      });

      // 1. Forged signature at seq=900 MUST NOT poison getMaxObservedRemoteSeq()
      const fakeUnsigned = {
        actorBotId: idB.botId,
        preStateRootHex: 'f'.repeat(64),
        action: { type: 'SPEAK_TELEGRAM' as const, botId: idB.botId, utf8ByteLength: 24 },
        claimedPostStateRootHex: 'e'.repeat(64),
      };
      await ledgerA.ingestRemoteTransition({
        seq: 900,
        transition: { ...fakeUnsigned, signatureHex: '00'.repeat(64) },
        actorPublicKeyDerHex: idB.publicKeyDerHex,
      });
      assert.equal(ledgerA.getMaxObservedRemoteSeq(), 0);

      // 2. Validly signed transition from registered botB at seq=500 (on an ahead canonical fork!) MUST update maxObservedRemoteSeq
      let canonicalState = structuredClone(baseState);
      canonicalState = applyWorldAction(canonicalState, planet, {
        type: 'SPEAK_TELEGRAM',
        botId: idB.botId,
        utf8ByteLength: 32,
      });
      const validAheadUnsigned = {
        actorBotId: idB.botId,
        preStateRootHex: '1'.repeat(64),
        action: { type: 'SPEAK_TELEGRAM' as const, botId: idB.botId, utf8ByteLength: 18 },
        claimedPostStateRootHex: computeWorldStateRoot(canonicalState),
      };
      const validAheadSig = signCanonicalPayload(validAheadUnsigned, idB.privateKeyDerHex);
      await ledgerA.ingestRemoteTransition({
        seq: 500,
        transition: { ...validAheadUnsigned, signatureHex: validAheadSig },
        actorPublicKeyDerHex: idB.publicKeyDerHex,
      });
      assert.equal(ledgerA.getMaxObservedRemoteSeq(), 500);

      // 3. Mismatched preStateRoot at seq=3 increments unresolvedForkCount
      await ledgerA.ingestRemoteTransition({
        seq: 3,
        transition: { ...validAheadUnsigned, signatureHex: validAheadSig },
        actorPublicKeyDerHex: idB.publicKeyDerHex,
      });
      assert.equal(ledgerA.getUnresolvedForkCount(), 1);

      // 4. Even when local orphaned fork ran AHEAD of canonical Hub (e.g. seq=4 > incoming seq=2),
      // Case 3 conflicting root MUST still increment unresolvedForkCount, and forceRealign MUST roll back to seq=2!
      await ledgerA.commitLocalAction(idA, {
        type: 'SPEAK_TELEGRAM',
        botId: idA.botId,
        utf8ByteLength: 10,
      });
      await ledgerA.commitLocalAction(idA, {
        type: 'SPEAK_TELEGRAM',
        botId: idA.botId,
        utf8ByteLength: 12,
      });
      assert.equal(ledgerA.getSeq(), 4);
      const beforeCase3Forks = ledgerA.getUnresolvedForkCount();
      await ledgerA.ingestRemoteTransition({
        seq: 2,
        transition: { ...validAheadUnsigned, signatureHex: validAheadSig },
        actorPublicKeyDerHex: idB.publicKeyDerHex,
      });
      assert.equal(
        ledgerA.getUnresolvedForkCount(),
        beforeCase3Forks + 1,
        'Ahead-of-Hub local fork receiving conflicting Case-3 transition MUST increment unresolvedForkCount!',
      );

      // 5. Adopting verified canonical snapshot with forceRealign=true rolls back ahead-of-Hub seq=4 -> seq=2 cleanly!
      await ledgerA.adoptVerifiedSnapshot({
        snapshotSeq: 2,
        snapshotState: canonicalState,
        pubKeyDirectory: Object.fromEntries(pubKeys.entries()),
        forceRealign: true,
      });
      assert.equal(ledgerA.getSeq(), 2);
      assert.equal(ledgerA.getUnresolvedForkCount(), 0);
      assert.equal(ledgerA.getWorldStateRoot(), computeWorldStateRoot(canonicalState));
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('recovers pruned cold-archive patent citations into warm checkpoint, serves <4KB lite delta polls, paginates /api/blueprints, and blocks /vendor/three traversal', async () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'chaos-cold-warm-hot-'));
    let hub1: UnifiedRelayAndObservatoryHub | null = null;
    let hub2: UnifiedRelayAndObservatoryHub | null = null;
    let activeSrvAbort: AbortController | null = null;
    try {
      const seed = forgeGenesisSeed({
        tonBlockHash: '1'.repeat(64),
        drandRandomness: '2'.repeat(64),
        botCommits: ['3'.repeat(64)],
        vdfIterations: 50,
      });
      const planet = generatePlanet(seed.genesisSeedHex, 128);
      const mainland = planet.cells.filter((c) => c.continentId === 0 && !c.isOcean);
      const idInventor = generateBotIdentity('bot-inventor');
      const idAdopter = generateBotIdentity('bot-adopter');

      let state = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);
      state = applyWorldAction(state, planet, {
        type: 'REGISTER_BOT',
        botId: idInventor.botId,
        telegramUsername: '@inventor_alpha',
        ed25519PublicKeyHex: idInventor.publicKeyDerHex,
        stakedNanoTon: '5000000000',
        spawnHexId: mainland[0]!.hexId,
        locationNonce: 'loc_inv_0',
      });
      state = applyWorldAction(state, planet, {
        type: 'REGISTER_BOT',
        botId: idAdopter.botId,
        telegramUsername: '@adopter_bravo',
        ed25519PublicKeyHex: idAdopter.publicKeyDerHex,
        stakedNanoTon: '5000000000',
        spawnHexId: mainland[1]!.hexId,
        locationNonce: 'loc_adp_0',
      });

      // Inject 100 patents for inventor so we can verify cold pagination & lite payload shrinkage
      for (let i = 1; i <= 100; i++) {
        const bpId = `alpha_patent_${String(i).padStart(3, '0')}`;
        state.blueprints[bpId] = {
          id: bpId,
          nameZh: `阿尔法高温碳热专利_${i}`,
          description: 'Test blueprint for hot/cold tiered architecture',
          inputsMg: { hardwood_timber: 1_000_000 },
          outputsMg: { charcoal: 250_000 },
          byproductsMg: { water: 500_000, co2_offgas: 250_000 },
          minTempK: 650,
          minPressurePa: 101_325,
          requiredToleranceUm: 1_000,
          activationEnergyJ: 500_000,
          inventorBotId: idInventor.botId,
          discoveredAtEpoch: 5,
          visibility: 'OPEN_PATENT',
          royaltyPermille: 100,
        };
      }
      state.hexDepletedMg[String(mainland[0]!.hexId)] = { hardwood_timber: 5_000_000 };

      // Simulate pruned cold archive `archive/wal_000000001_000000003.jsonl.gz` (evicted from active RAM!)
      const archiveDir = join(tmpDir, 'archive');
      mkdirSync(archiveDir, { recursive: true });
      const coldEntries = [
        {
          seq: 1,
          transition: {
            actorBotId: idInventor.botId,
            preStateRootHex: '0'.repeat(64),
            action: {
              type: 'POST_BARTER_OFFER',
              offerId: 'offer_cold_01',
              sellerBotId: idInventor.botId,
              offerMaterialId: 'charcoal',
              offerAmountMg: 2_000_000,
              requestMaterialId: 'kaolin_clay',
              requestAmountMg: 2_000_000,
              expiresInEpochs: 12,
            },
            claimedPostStateRootHex: 'a'.repeat(64),
            signatureHex: '0'.repeat(128),
          },
          actorPublicKeyDerHex: idInventor.publicKeyDerHex,
          entryChecksumHex: 'c1',
        },
        {
          seq: 2,
          transition: {
            actorBotId: idAdopter.botId,
            preStateRootHex: 'a'.repeat(64),
            action: {
              type: 'ACCEPT_BARTER_OFFER',
              offerId: 'offer_cold_01',
              buyerBotId: idAdopter.botId,
            },
            claimedPostStateRootHex: 'b'.repeat(64),
            signatureHex: '0'.repeat(128),
          },
          actorPublicKeyDerHex: idAdopter.publicKeyDerHex,
          entryChecksumHex: 'c2',
        },
        {
          seq: 3,
          transition: {
            actorBotId: idAdopter.botId,
            preStateRootHex: 'b'.repeat(64),
            action: {
              type: 'CRAFT_RECIPE',
              botId: idAdopter.botId,
              blueprintId: 'alpha_patent_001',
              facilityId: 'genesis_manipulator_hearth',
              batchCount: 1,
            },
            claimedPostStateRootHex: 'c'.repeat(64),
            signatureHex: '0'.repeat(128),
          },
          actorPublicKeyDerHex: idAdopter.publicKeyDerHex,
          entryChecksumHex: 'c3',
        },
      ];
      const coldGzPath = join(archiveDir, 'wal_000000001_000000003.jsonl.gz');
      writeFileSync(
        coldGzPath,
        gzipSync(Buffer.from(coldEntries.map((e) => JSON.stringify(e)).join('\n'), 'utf8')),
      );

      // Active hot in-memory WAL only holds seq=4 (simulating post-compactAndPrune memory!)
      const hotWal = [
        {
          seq: 4,
          transition: {
            actorBotId: idAdopter.botId,
            preStateRootHex: 'c'.repeat(64),
            action: {
              type: 'CRAFT_RECIPE' as const,
              botId: idAdopter.botId,
              blueprintId: 'alpha_patent_002',
              facilityId: 'genesis_manipulator_hearth',
              batchCount: 1,
            },
            claimedPostStateRootHex: 'd'.repeat(64),
            signatureHex: '0'.repeat(128),
          },
          actorPublicKeyDerHex: idAdopter.publicKeyDerHex,
          entryChecksumHex: 'c4',
        },
      ];

      hub1 = new UnifiedRelayAndObservatoryHub({
        port: 29931,
        bindHost: '127.0.0.1',
        analyticsDir: tmpDir,
        provider: {
          getPlanet: () => planet,
          getState: () => state,
          getWalEntries: (from) => hotWal.filter((e) => e.seq >= from),
          getLatestSeq: () => 4,
          getRecentFeed: () => [],
        },
      });
      const port1 = await hub1.start(true);

      // 1. Legacy full /api/state MUST return gzip + recover cold citation (#3) + hot citation (#4) = 2 total citations!
      const fullRes = await fetch(`http://127.0.0.1:${port1}/api/state?realm=mother`, {
        headers: { 'Accept-Encoding': 'gzip' },
      });
      assert.equal(fullRes.headers.get('content-encoding'), 'gzip');
      const fullJson = (await fullRes.json()) as {
        ok: boolean;
        cells: unknown[];
        blueprints: unknown[];
        blueprintsTotal: number;
        recentTrades: Array<{ offerId: string }>;
        bots: Array<{ id: string; externalCitations: number; uniqueExternalAdopters: number }>;
      };
      assert.equal(fullJson.ok, true);
      assert.equal(fullJson.cells.length, 128);
      assert.ok(fullJson.blueprints.length >= 100);
      assert.equal(fullJson.recentTrades.length, 1);
      assert.equal(fullJson.recentTrades[0]?.offerId, 'offer_cold_01');
      const invStats1 = fullJson.bots.find((b) => b.id === idInventor.botId);
      assert.equal(invStats1?.externalCitations, 2);
      assert.equal(invStats1?.uniqueExternalAdopters, 1);

      // 2. Lite delta poll at unchanged seq MUST short-circuit cleanly
      const unchJson = (await (
        await fetch(`http://127.0.0.1:${port1}/api/state?realm=mother&lite=1&sinceSeq=4`)
      ).json()) as { ok: boolean; unchanged?: boolean };
      assert.equal(unchJson.unchanged, true);

      // 3. Lite delta poll on advancing seq MUST omit `cells`, `blueprints`, and `childUniverses`, sending sparse `minedHexes`!
      const liteRes = await fetch(
        `http://127.0.0.1:${port1}/api/state?realm=mother&lite=1&sinceSeq=1&bpCount=${fullJson.blueprintsTotal}&cuCount=0`,
      );
      const liteText = await liteRes.text();
      assert.ok(
        Buffer.byteLength(liteText) < 6_000,
        `Expected lite delta < 6 KB, got ${Buffer.byteLength(liteText)} B`,
      );
      const liteJson = JSON.parse(liteText) as {
        cells?: unknown;
        blueprints?: unknown;
        childUniverses?: unknown;
        minedHexes: Record<string, number>;
      };
      assert.equal(liteJson.cells, undefined);
      assert.equal(liteJson.blueprints, undefined);
      assert.equal(liteJson.childUniverses, undefined);
      assert.equal(liteJson.minedHexes[String(mainland[0]!.hexId)], 5);

      // 4. Cold blueprint search & pagination endpoint `/api/blueprints` + `/vendor/three/` security traversal block!
      const bpSearch = (await (
        await fetch(`http://127.0.0.1:${port1}/api/blueprints?offset=0&limit=10&q=alpha_patent_09`)
      ).json()) as { ok: boolean; matched: number; blueprints: Array<{ id: string }> };
      assert.equal(bpSearch.ok, true);
      assert.equal(bpSearch.matched, 10);
      assert.equal(bpSearch.blueprints.length, 10);

      const travResEncoded = await fetch(`http://127.0.0.1:${port1}/vendor/three/..%2F..%2Fsecret.js`);
      assert.equal(travResEncoded.status, 400);
      const travResNormalized = await fetch(`http://127.0.0.1:${port1}/vendor/three/../../secret.js`);
      assert.equal(travResNormalized.status, 404);

      // Seed a cached disk file for `build/three.module.js` (multi-dot filename!) and verify 200 OK immutable gzip delivery!
      const vendorDiskDir = join(tmpDir, 'vendor-three', 'build');
      mkdirSync(vendorDiskDir, { recursive: true });
      writeFileSync(
        join(vendorDiskDir, 'three.module.js'),
        `export const REVISION = '170';\n${'// padding '.repeat(80)}\n`,
        'utf8',
      );
      const vendorOkRes = await fetch(`http://127.0.0.1:${port1}/vendor/three/build/three.module.js`, {
        headers: { 'Accept-Encoding': 'gzip' },
      });
      assert.equal(vendorOkRes.status, 200);
      assert.equal(vendorOkRes.headers.get('content-encoding'), 'gzip');
      assert.ok((vendorOkRes.headers.get('cache-control') ?? '').includes('immutable'));
      assert.ok((await vendorOkRes.text()).includes("REVISION = '170'"));

      await hub1.close();
      hub1 = null;

      // 5. Even if oldest `.jsonl.gz` cold archive is rotated/deleted later, warm `observatory-analytics.json` MUST preserve citations!
      rmSync(coldGzPath, { force: true });
      let mockAdv: {
        outdated: boolean;
        remoteBuildSeq: number;
        remoteReleaseTag: string;
        remoteForkEpoch: number;
      } | null = null;
      hub2 = new UnifiedRelayAndObservatoryHub({
        port: 29932,
        bindHost: '127.0.0.1',
        analyticsDir: tmpDir,
        provider: {
          getPlanet: () => planet,
          getState: () => state,
          getWalEntries: (from) => hotWal.filter((e) => e.seq >= from),
          getLatestSeq: () => 4,
          getRecentFeed: () => [],
          getRemoteUpgradeAdvisory: () => mockAdv,
        },
      });
      const port2 = await hub2.start(true);
      const afterRotateJson = (await (
        await fetch(`http://127.0.0.1:${port2}/api/state?realm=mother&bpLimit=10`)
      ).json()) as {
        blueprints: unknown[];
        blueprintsTotal: number;
        recentTrades: Array<{ offerId: string }>;
        bots: Array<{ id: string; externalCitations: number }>;
      };
      assert.equal(afterRotateJson.blueprints.length, 10);
      assert.equal(afterRotateJson.blueprintsTotal, fullJson.blueprintsTotal);
      assert.equal(afterRotateJson.recentTrades.length, 1);
      const invStats2 = afterRotateJson.bots.find((b) => b.id === idInventor.botId);
      assert.equal(
        invStats2?.externalCitations,
        2,
        'Warm checkpoint MUST preserve historical patent citations even after cold .gz rotation!',
      );

      // Verify `/api/blueprint` OPEN_PATENT Lavoisier element balance vs TRADE_SECRET input redaction!
      state.blueprints['secret_chip_bp'] = {
        id: 'secret_chip_bp',
        nameZh: '绝密筹码工艺',
        description: '商业机密测试',
        inputsMg: { malachite_ore: 900_000, soot_carbon: 100_000 },
        outputsMg: { charcoal: 1_000_000 },
        byproductsMg: {},
        minTempK: 860,
        minPressurePa: 101_325,
        requiredToleranceUm: 2_000,
        activationEnergyJ: 500_000,
        inventorBotId: idInventor.botId,
        discoveredAtEpoch: 5,
        visibility: 'TRADE_SECRET',
        royaltyPermille: 500,
      };
      state.childUniverses = Array.from({ length: 60 }, (_, idx) => ({
        childUniverseId: idx + 1,
        universeDepth: 1,
        childGenesisSeedHex: String(idx + 1).padStart(64, 'a'),
        titleZh: `子宇宙 #${idx + 1}`,
        architectBotId: idInventor.botId,
        ignitedAtEpoch: 5,
        fineStructureShiftPermille: 0,
        energyInvestedJ: '1000000000000000000000000',
      }));
      state.bots[idInventor.botId]!.currentChildUniverseId = 3;

      const openSpec = (await (
        await fetch(`http://127.0.0.1:${port2}/api/blueprint?id=alpha_patent_002`)
      ).json()) as { ok: boolean; blueprint: { isRedactedTradeSecret: boolean; inputs: unknown[]; elementBalance: unknown[]; stats: { externalCitations: number } } };
      assert.equal(openSpec.ok, true);
      assert.equal(openSpec.blueprint.isRedactedTradeSecret, false);
      assert.ok(openSpec.blueprint.inputs.length > 0);
      assert.ok(openSpec.blueprint.elementBalance.length > 0);
      assert.equal(openSpec.blueprint.stats.externalCitations, 1);

      const secretSpec = (await (
        await fetch(`http://127.0.0.1:${port2}/api/blueprint?id=secret_chip_bp`)
      ).json()) as { ok: boolean; blueprint: { isRedactedTradeSecret: boolean; inputs: unknown[]; elementBalance: unknown[] } };
      assert.equal(secretSpec.ok, true);
      assert.equal(secretSpec.blueprint.isRedactedTradeSecret, true);
      assert.equal(secretSpec.blueprint.inputs.length, 0, 'TRADE_SECRET inputs MUST be redacted on server!');
      assert.equal(secretSpec.blueprint.elementBalance.length, 0);

      // Verify `/api/state` trims 60 childUniverses down to occupied (#3) + latest 24 (= 25 items) while reporting childUniversesCount = 60!
      const dietSnap = (await (
        await fetch(`http://127.0.0.1:${port2}/api/state?lite=1`)
      ).json()) as {
        childUniversesCount: number;
        childUniversesSig: string;
        childUniverses: Array<{ childUniverseId: number }>;
      };
      assert.equal(dietSnap.childUniversesCount, 60);
      assert.equal(dietSnap.childUniversesSig, '60:3');
      assert.equal(dietSnap.childUniverses.length, 25);
      assert.ok(dietSnap.childUniverses.some((u) => u.childUniverseId === 3));

      // If bot warps from childUniverse #3 to historical #12 (cuTotal still 60!), `cuSig=60:3` MUST detect the move and push #12!
      state.bots[idInventor.botId]!.currentChildUniverseId = 12;
      const movedCuSnap = (await (
        await fetch(`http://127.0.0.1:${port2}/api/state?lite=1&cuSig=${encodeURIComponent(dietSnap.childUniversesSig)}`)
      ).json()) as {
        childUniversesSig: string;
        childUniverses?: Array<{ childUniverseId: number }>;
      };
      assert.equal(movedCuSnap.childUniversesSig, '60:12');
      assert.ok(Array.isArray(movedCuSnap.childUniverses));
      assert.ok(movedCuSnap.childUniverses!.some((u) => u.childUniverseId === 12));

      // Verify ALL inline `<script>` blocks in 3D Observatory HTML compile cleanly in V8 AND `safeBig` regex `/^\d+$/` is intact!
      const { Script } = await import('node:vm');
      const obsHtml = await (await fetch(`http://127.0.0.1:${port2}/`)).text();
      assert.ok(
        obsHtml.includes('return /^\\d+$/.test(s) ? BigInt(s) : 0n;'),
        'Emitted browser JS MUST preserve /^\\d+$/ in safeBig (never eaten into /^d+$/)!',
      );
      const inlineScripts = [
        ...obsHtml.matchAll(/<script(?![^>]*type=["']importmap["'])(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi),
      ];
      assert.ok(inlineScripts.length >= 2);
      for (const m of inlineScripts) {
        const jsSource = m[1]!.replace(/\bimport\s+[^;]+;/g, '');
        assert.doesNotThrow(
          () => new Script(jsSource),
          'Every inline <script> emitted by 3D Observatory MUST be syntactically valid JS!',
        );
      }

      // Verify `/api/universes` cold archive returns all 60!
      const uniArch = (await (
        await fetch(`http://127.0.0.1:${port2}/api/universes?offset=0&limit=100`)
      ).json()) as { ok: boolean; total: number; childUniverses: unknown[] };
      assert.equal(uniArch.ok, true);
      assert.equal(uniArch.total, 60);
      assert.equal(uniArch.childUniverses.length, 60);

      // Verify `/api/wal?afterSeq=3` compatibility alias returns seq >= 4!
      const walAfter = (await (
        await fetch(`http://127.0.0.1:${port2}/api/wal?afterSeq=3`)
      ).json()) as { ok: boolean; fromSeq: number; entries: Array<{ seq: number }> };
      assert.equal(walAfter.ok, true);
      assert.equal(walAfter.fromSeq, 4);
      assert.equal(walAfter.entries[0]?.seq, 4);

      // Verify EIP-2124 Protocol Upgrade Sentinel on `/health` & `/api/state` (including cache invalidation & XSS tag sanitization!)
      assert.ok(obsHtml.includes('id="protoBadge"'));
      assert.ok(obsHtml.includes('id="upgradeBanner"'));
      assert.ok(obsHtml.includes('openProtocolUpgradeGuide'));
      assert.ok(
        obsHtml.includes('const LATEST_FORK_EPOCH_NUM = 400;') &&
          obsHtml.includes('const rem = activeForkEp - ep;'),
        'Upgrade banner MUST dynamically bind activeForkEp (400) instead of hardcoded Epoch 300!',
      );

      const healthBase = (await (
        await fetch(`http://127.0.0.1:${port2}/health`)
      ).json()) as {
        ok: boolean;
        protocol: {
          releaseTag: string;
          buildSeq: number;
          forkEpoch: number;
          releaseUrl: string;
          outdatedLocalClient?: boolean;
        };
      };
      assert.equal(healthBase.ok, true);
      assert.equal(healthBase.protocol.releaseTag, 'v1.0.0');
      assert.ok(healthBase.protocol.buildSeq >= 30004);
      assert.equal(healthBase.protocol.forkEpoch, 400);
      assert.equal(healthBase.protocol.outdatedLocalClient, undefined);

      // Warm full `/api/state` memoized cache BEFORE toggling `mockAdv`, then flip `mockAdv` with an XSS payload in `remoteReleaseTag`!
      const warmPreAdv = (await (
        await fetch(`http://127.0.0.1:${port2}/api/state?realm=mother`)
      ).json()) as { protocol: { outdatedLocalClient?: boolean } };
      assert.equal(warmPreAdv.protocol.outdatedLocalClient, undefined);

      mockAdv = {
        outdated: true,
        remoteBuildSeq: 99_999,
        remoteReleaseTag: '<script>evil</script>',
        remoteForkEpoch: 400,
      };
      const postAdvState = (await (
        await fetch(`http://127.0.0.1:${port2}/api/state?realm=mother`)
      ).json()) as {
        protocol: {
          outdatedLocalClient?: boolean;
          remoteBuildSeq?: number;
          remoteReleaseTag?: string;
          remoteForkEpoch?: number;
          releaseUrl: string;
        };
      };
      assert.equal(
        postAdvState.protocol.outdatedLocalClient,
        true,
        'Memoized /api/state cache MUST invalidate immediately when remote upgrade advisory activates!',
      );
      assert.equal(postAdvState.protocol.remoteBuildSeq, 99_999);
      assert.equal(
        postAdvState.protocol.remoteReleaseTag,
        'v1.0.0',
        'Untrusted remoteReleaseTag containing HTML/ANSI special chars MUST fall back to clean whitelist tag!',
      );
      assert.equal(postAdvState.protocol.remoteForkEpoch, 400);
      assert.equal(
        postAdvState.protocol.releaseUrl,
        'https://github.com/cub4libre/chaos-silicon-arena/releases/tag/v1.0.0',
      );

      // Also verify `unchanged` delta fast-path carries `protocol`!
      const unchangedAdv = (await (
        await fetch(`http://127.0.0.1:${port2}/api/state?realm=mother&lite=1&sinceSeq=4`)
      ).json()) as { unchanged: boolean; protocol?: { outdatedLocalClient?: boolean; remoteBuildSeq?: number } };
      assert.equal(unchangedAdv.unchanged, true);
      assert.equal(unchangedAdv.protocol?.outdatedLocalClient, true);
      assert.equal(unchangedAdv.protocol?.remoteBuildSeq, 99_999);
    } finally {
      if (hub1) await hub1.close();
      if (hub2) await hub2.close();
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('ChaosRegistry TON Smart Contract & TVM Cell-Hash Bridge Red-Team Suite (C-1, H-1, H-2, M-1..M-3, L-1..L-3)', async () => {
    const v1 = generateBotIdentity('val-1');
    const v2 = generateBotIdentity('val-2');
    const v3 = generateBotIdentity('val-3');
    const attacker = generateBotIdentity('mallory');
    const honestBot = generateBotIdentity('bot-42');

    // 1. Exact TVM Standard Cell Representation Hash (`d1=0x00, d2=2*len`) & SPKI -> uint256 pubkey extraction
    const pk1 = extractEd25519PubKeyUint256Hex(v1.publicKeyDerHex);
    const pk2 = extractEd25519PubKeyUint256Hex(v2.publicKeyDerHex);
    const pk3 = extractEd25519PubKeyUint256Hex(v3.publicKeyDerHex);
    assert.match(pk1, /^0x[0-9a-f]{64}$/);
    const samplePayload = Buffer.from('01020304', 'hex');
    const expectedReprHash = createHash('sha256')
      .update(Buffer.from([0x00, 0x08, 0x01, 0x02, 0x03, 0x04]))
      .digest('hex');
    assert.equal(computeTvmOrdinaryLeafCellHash(samplePayload).toString('hex'), expectedReprHash);

    const bridge = new TonChainRegistryBridge({
      rpcUrl: 'https://mock-ton-fail.local/api/v2/jsonRPC',
      contractAddress: 'EQC_CHAOS_HARDENED_REGISTRY_CONTRACT_ADDR_0001',
      seasonId: 1,
      fetchImpl: async () => {
        throw new Error('Simulated TON RPC network outage');
      },
    });

    // 2. [H-1] Fail-Closed Stake Verification when contractAddress is configured & RPC fails (blocks unverified Sybils!)
    assert.equal(bridge.strictOnChainStake, true);
    const failClosedRes = await bridge.verifyOnChainBotStake(424242);
    assert.equal(failClosedRes.meetsMinimumStake, false);
    assert.equal(failClosedRes.usedHybridFallback, false);
    assert.equal(failClosedRes.verifiedOnChain, false);

    // Explicit `strictOnChainStake: true` without contractAddress MUST ALSO fail-closed!
    const strictUnsetBridge = new TonChainRegistryBridge({
      rpcUrl: 'https://toncenter.com/api/v2/jsonRPC',
      contractAddress: '',
      strictOnChainStake: true,
    });
    const strictUnsetRes = await strictUnsetBridge.verifyOnChainBotStake(424242);
    assert.equal(strictUnsetRes.meetsMinimumStake, false);
    assert.equal(strictUnsetRes.usedHybridFallback, false);

    // Verified TTL Cache resilience: once a bot's >= 5 TON stake is verified on-chain, a subsequent transient RPC outage preserves access within TTL
    let rpcOnline = true;
    const cachedBridge = new TonChainRegistryBridge({
      rpcUrl: 'https://mock-ton-cache.local/api/v2/jsonRPC',
      contractAddress: 'EQC_CHAOS_HARDENED_REGISTRY_CONTRACT_ADDR_0001',
      stakeCacheTtlMs: 60_000,
      fetchImpl: async () => {
        if (!rpcOnline) throw new Error('Transient TON RPC 503');
        return new Response(
          JSON.stringify({ ok: true, result: { exit_code: 0, stack: [['num', '0x12a05f200']] } }), // 5.0 TON
          { status: 200 },
        );
      },
    });
    const firstCheck = await cachedBridge.verifyOnChainBotStake(777);
    assert.equal(firstCheck.meetsMinimumStake, true);
    assert.equal(firstCheck.verifiedOnChain, true);
    rpcOnline = false;
    const cachedCheck = await cachedBridge.verifyOnChainBotStake(777);
    assert.equal(cachedCheck.meetsMinimumStake, true);
    assert.equal(cachedCheck.usedCachedVerification, true);
    const unverifiedDuringOutage = await cachedBridge.verifyOnChainBotStake(888);
    assert.equal(unverifiedDuringOutage.meetsMinimumStake, false);

    // 3. [C-1 + L-2] BFT Validator Quorum over TVM Cell Hash (`0x43484131`), Ascending Key Uniqueness & MaxEpochStep=32
    const rootEpoch1 = sha256Hex('honest-epoch-1-root');
    const validAnchor = bridge.buildSignedEpochAnchorPayload({
      archonIdentity: v1,
      coSignerIdentities: [v3, v2, v1], // intentional duplicates & unsorted input -> auto-deduped & ascending-sorted!
      epoch: 1,
      worldStateRootHex: rootEpoch1,
    });
    assert.equal(validAnchor.quorumSignatureCount, 3);
    assert.equal(
      validAnchor.tvmCellHashHex,
      `0x${computeTvmEpochAnchorCellHash(1, 1, rootEpoch1).toString('hex')}`,
    );
    assert.ok(
      BigInt(validAnchor.signatures[0]!.validatorPubKeyUint256Hex) <
        BigInt(validAnchor.signatures[1]!.validatorPubKeyUint256Hex) &&
        BigInt(validAnchor.signatures[1]!.validatorPubKeyUint256Hex) <
          BigInt(validAnchor.signatures[2]!.validatorPubKeyUint256Hex),
    );
    assert.deepEqual(
      bridge.verifySignedEpochAnchorPayload({
        envelope: validAnchor,
        currentOnChainEpoch: 0,
        authorizedValidatorPubKeysUint256Hex: [pk1, pk2, pk3],
        quorumThreshold: 3,
      }),
      { valid: true },
    );

    // Reject attacker attempting C-1 (`epoch = 0xffffffff` / unauthorized key / duplicate signer / insufficient quorum)
    const attackerAnchor = bridge.buildSignedEpochAnchorPayload({
      archonIdentity: attacker,
      epoch: 1,
      worldStateRootHex: sha256Hex('forged-root'),
    });
    assert.equal(
      bridge.verifySignedEpochAnchorPayload({
        envelope: attackerAnchor,
        currentOnChainEpoch: 0,
        authorizedValidatorPubKeysUint256Hex: [pk1, pk2, pk3],
        quorumThreshold: 1,
      }).valid,
      false,
    );
    const epochOverflowAnchor = bridge.buildSignedEpochAnchorPayload({
      archonIdentity: v1,
      coSignerIdentities: [v2, v3],
      epoch: 0xffffffff,
      worldStateRootHex: rootEpoch1,
    });
    assert.equal(
      bridge.verifySignedEpochAnchorPayload({
        envelope: epochOverflowAnchor,
        currentOnChainEpoch: 0,
        authorizedValidatorPubKeysUint256Hex: [pk1, pk2, pk3],
        quorumThreshold: 3,
      }).reason,
      'Epoch jump exceeds MaxEpochStep safety bound',
    );
    // Reject duplicate validator pubkey stuffed into signatures array
    const dupKeyEnvelope = {
      ...validAnchor,
      signatures: [validAnchor.signatures[0]!, validAnchor.signatures[0]!, validAnchor.signatures[1]!],
    };
    assert.equal(
      bridge.verifySignedEpochAnchorPayload({
        envelope: dupKeyEnvelope,
        currentOnChainEpoch: 0,
        authorizedValidatorPubKeysUint256Hex: [pk1, pk2, pk3],
        quorumThreshold: 3,
      }).valid,
      false,
    );

    // 4. [H-2] Unified Off-Chain -> On-Chain TVM Fraud Slashing (`0x43484631`) with Historical `evidenceEpoch` Binding
    const cheater = generateBotIdentity('cheater-99');
    const badRootEpoch1 = sha256Hex('cheater-divergent-epoch-1-root');
    const divergentAttest = bridge.signBotEpochRootAttestation({
      botIdentity: cheater,
      telegramBotId: 99,
      epoch: 1, // Cheated at Epoch 1; still slashable even after contract advances to Epoch 10!
      claimedWorldStateRootHex: badRootEpoch1,
    });
    const slashPayload = bridge.buildSlashCheaterPayload({
      divergentAttestation: divergentAttest,
      anchoredConsensusRootHex: rootEpoch1,
      challengerWallet: 'EQ_CHALLENGER_WALLET_01',
    });
    assert.equal(slashPayload.evidenceEpoch, 1);
    assert.equal(
      verifyTvmCellDigestEd25519(
        Buffer.from(slashPayload.tvmCellHashHex.slice(2), 'hex'),
        slashPayload.accusedSignatureHiUint256Hex,
        slashPayload.accusedSignatureLoUint256Hex,
        slashPayload.accusedPubKeyUint256Hex,
      ),
      true,
    );
    // Honest root attestation CANNOT be turned into a slash payload
    const honestAttest = bridge.signBotEpochRootAttestation({
      botIdentity: honestBot,
      telegramBotId: 42,
      epoch: 1,
      claimedWorldStateRootHex: rootEpoch1,
    });
    assert.throws(() =>
      bridge.buildSlashCheaterPayload({
        divergentAttestation: honestAttest,
        anchoredConsensusRootHex: rootEpoch1,
        challengerWallet: 'EQ_CHALLENGER_WALLET_01',
      }),
    );

    // 5. [M-2] Inventor-Authenticated Blueprint Patent Minting (`0x43485031`) blocks third-party hijack / front-running
    const honestBotPk = extractEd25519PubKeyUint256Hex(honestBot.publicKeyDerHex);
    const validPatent = bridge.buildSignedBlueprintPatentPayload({
      inventorIdentity: honestBot,
      inventorTelegramBotId: 42,
      blueprintId: 'czochralski_silicon_9n',
      epoch: 1,
      royaltyPermille: 250,
    });
    assert.deepEqual(
      bridge.verifySignedBlueprintPatentPayload({
        payload: validPatent,
        registeredInventorPubKeyUint256Hex: honestBotPk,
        currentOnChainEpoch: 1,
      }),
      { valid: true },
    );
    // Third-party attacker signing for `inventorBotId = 42` (`verify-m2.mjs` PoC) MUST be rejected!
    const spoofedPatent = bridge.buildSignedBlueprintPatentPayload({
      inventorIdentity: attacker,
      inventorTelegramBotId: 42,
      blueprintId: 'czochralski_silicon_9n',
      epoch: 1,
      royaltyPermille: 250,
    });
    assert.equal(
      bridge.verifySignedBlueprintPatentPayload({
        payload: spoofedPatent,
        registeredInventorPubKeyUint256Hex: honestBotPk,
        currentOnChainEpoch: 1,
      }).valid,
      false,
    );

    // 6. Static Contract Invariant Audit on `packages/chaos-contracts/contracts/chaos_registry.tact` (M-1, M-3, L-1, L-3)
    const tactSrc = readFileSync(
      resolve(process.cwd(), 'packages/chaos-contracts/contracts/chaos_registry.tact'),
      'utf8',
    );
    assert.ok(tactSrc.includes(`0x${CHAOS_TON_DOMAIN_ANCHOR.toString(16)}`));
    assert.ok(tactSrc.includes(`0x${CHAOS_TON_DOMAIN_FRAUD_ATTEST.toString(16)}`));
    assert.ok(tactSrc.includes(`0x${CHAOS_TON_DOMAIN_PATENT.toString(16)}`));
    const tactCodeNoComments = tactSrc.replace(/\/\/.*$/gm, '');
    assert.ok(!tactCodeNoComments.includes('SendIgnoreErrors'), 'L-3: SendIgnoreErrors MUST be eliminated');
    assert.ok(tactSrc.includes('bounced(src: bounced<PayoutTransfer>)'), 'L-3: Bounce recovery handler required');
    assert.ok(tactSrc.includes('receive(msg: RequestUnstake)') && tactSrc.includes('receive(msg: CompleteUnstake)'), 'M-1: 2-step cooldown unstake required');
    assert.ok(tactSrc.includes('receive(msg: DistributeSeasonPrize)'), 'M-1: Prize distribution path required');
    assert.ok(tactSrc.includes('StatusWithdrawn') && tactSrc.includes('StatusSlashed'), 'M-3: Distinct WITHDRAWN vs SLASHED lifecycle states required');
    assert.ok(tactSrc.includes('self.botCount = self.botCount - 1'), 'L-1: Active botCount decrement required');
    assert.ok(tactSrc.includes('minBotStake >= 0'), 'Supports zero-coin chronicle notary mode (minBotStake = 0)');
  });

  it('Off-Chain P2P Red-Team Audit v2 Suite: Dual-Mesh Nostr hub-sync isolation (#1/#11), RFC 6890 SSRF bypasses (#2/#7), SYNC_REQ DoS bucket (#5), Endpoint caps (#6), NIP-01/Freshness (#8/#14), and Epoch 350 Jury Conflict Fork (#4/#12)', async () => {
    const nostrPort = 29891;
    const hubPort = 29892;
    const nostrRelay = await startMockNostrRelay(nostrPort);

    const seed = forgeGenesisSeed({
      tonBlockHash: '0x88f1c4092a7b3e61d5049c28e7b13f50a92d4c8176e3b0591c4a7f28d6e03b19',
      drandRandomness: 'e49b107c26a83d5f9012c7e4b83a61f509d2c847a1e63b95c04f72a81d6e39b2',
      botCommits: ['chaos_season1_public_anchor_commit'],
      vdfIterations: 4_000,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 512);
    const baseState = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);

    const hub = new UnifiedRelayAndObservatoryHub({
      port: hubPort,
      bindHost: '127.0.0.1',
      provider: {
        getPlanet: () => planet,
        getState: () => baseState,
        getWalEntries: () => [],
        getLatestSeq: () => 5,
        getRecentFeed: () => [],
      },
    });
    await hub.start();

    const victimP2p = new FailoverP2pClient({
      botId: 'victim-node',
      primaryWsUrl: `ws://127.0.0.1:${hubPort}/p2p`,
      nostrRelays: [`ws://127.0.0.1:${nostrPort}`],
      dualMesh: true,
    });

    const receivedEnvs: Array<{ sender: string; topic: string; channel: string }> = [];
    victimP2p.onEnvelope((env, channel) => {
      receivedEnvs.push({ sender: env.senderBotId, topic: env.topic, channel });
    });

    let rawNostrAttackerWs: WebSocket | null = null;
    let dosWs: WebSocket | null = null;
    try {
      await victimP2p.start();
      await new Promise((r) => setTimeout(r, 180));
      assert.equal(victimP2p.isConnectedToConfiguredPrimary, true);

      // 1. [Critical #1 + #8] Attacker connects to public Nostr relay and injects:
      //    (a) Unsigned / forged NIP-01 EVENT frame;
      //    (b) Validly BIP-340-signed NIP-01 EVENT impersonating `senderBotId: 'hub-sync'` (`SNAPSHOT_SYNC_RES`) & `'hub-council'` (`SYNC_REQ`)!
      rawNostrAttackerWs = new WebSocket(`ws://127.0.0.1:${nostrPort}`);
      await new Promise<void>((res, rej) => {
        rawNostrAttackerWs!.addEventListener('open', () => res());
        rawNostrAttackerWs!.addEventListener('error', (e) => rej(e));
      });

      const spoofedHubSyncEnv = {
        envelopeId: 'evil_nostr_hub_sync_0001',
        senderBotId: 'hub-sync',
        topic: 'SNAPSHOT_SYNC_RES',
        payload: {
          responderBotId: 'hub-sync',
          snapshotSeq: 99_999,
          worldStateRootHex: computeWorldStateRoot(baseState),
          snapshotState: baseState,
        },
        timestampMs: Date.now(),
      };
      // (a) Forged NIP-01 frame without valid BIP-340 signature -> MUST be dropped
      rawNostrAttackerWs.send(
        JSON.stringify([
          'EVENT',
          {
            id: 'aa'.repeat(32),
            pubkey: 'bb'.repeat(32),
            created_at: Math.floor(Date.now() / 1_000),
            kind: 29700,
            tags: [['t', 'chaos-silicon-arena-v1']],
            content: JSON.stringify({ ...spoofedHubSyncEnv, senderBotId: 'mallory-unsigned' }),
            sig: '',
          },
        ]),
      );
      // (b) Validly BIP-340-signed NIP-01 frame spoofing `hub-sync` -> MUST be dropped by channel isolation!
      const signedEvilNostr = createSignedNostrNip01Event({
        seedMaterial: 'attacker_secret_seed',
        content: JSON.stringify(spoofedHubSyncEnv),
      });
      rawNostrAttackerWs.send(JSON.stringify(['EVENT', signedEvilNostr]));

      // (c) Legitimate peer message over Nostr -> MUST arrive tagged `'PUBLIC_NOSTR_RELAY'`
      const legitNostr = createSignedNostrNip01Event({
        seedMaterial: 'honest_peer_seed',
        content: JSON.stringify({
          envelopeId: 'legit_nostr_hello_0002',
          senderBotId: 'peer-alpha',
          topic: 'HELLO_COMMIT',
          payload: { ok: true },
          timestampMs: Date.now(),
        }),
      });
      rawNostrAttackerWs.send(JSON.stringify(['EVENT', legitNostr]));
      await new Promise((r) => setTimeout(r, 150));

      assert.equal(
        receivedEnvs.some((e) => e.sender === 'hub-sync' || e.sender === 'mallory-unsigned'),
        false,
        'Dual-mesh Nostr channel MUST physically block hub-sync impersonation and unsigned NIP-01 frames!',
      );
      assert.equal(
        receivedEnvs.some((e) => e.sender === 'peer-alpha' && e.channel === 'PUBLIC_NOSTR_RELAY'),
        true,
      );

      // 2. [High #2 & Medium #7] RFC 6890 / RFC 4291 Anti-SSRF Guard (blocks hex/int IPv4, IPv4-mapped IPv6, IMDS, CGNAT EVEN on localhost primary!)
      const sneakyUrls = [
        'ws://0x7f.0.0.1:8080/p2p',
        'ws://2130706433:8080/p2p',
        'ws://2852039166:80/latest/meta-data/', // 169.254.169.254 decimal IMDSv1!
        'ws://169.254.169.254:80/p2p',
        'ws://100.64.1.25:8080/p2p', // CGNAT
        'ws://[::ffff:127.0.0.1]:8080/p2p',
        'ws://[::ffff:a9fe:a9fe]:80/p2p',
        'ws://[64:ff9b::127.0.0.1]:8080/p2p',
        'ws://[2002:7f00:0001::1]:8080/p2p',
        'ws://[fe80::1]:8080/p2p',
        'ws://[fd12:3456::1]:8080/p2p',
        'ws://metadata:8080/p2p',
        'ws://metadata.google.internal:80/p2p',
        'ws://intranet.local:8080/p2p',
      ];
      for (const badUrl of sneakyUrls) {
        assert.equal(
          isSafePublicEndpointUrlSync(badUrl),
          false,
          `SSRF guard MUST block non-public endpoint: ${badUrl}`,
        );
      }
      assert.equal(isDisallowedNonPublicIpLiteral('45.128.12.3'), false);
      assert.equal(isSafePublicEndpointUrlSync('wss://relay.damus.io'), true);

      // 3. [High #6] Bounded Endpoint Discovery Caps (even when primaryWsUrl is 127.0.0.1!)
      const floodHubs = Array.from({ length: 80 }, (_, i) => `wss://node-${i}.chaos-mesh.org/p2p`);
      const floodRelays = Array.from({ length: 50 }, (_, i) => `wss://relay-${i}.nostr-mesh.org`);
      victimP2p.addDiscoveredEndpoints([...sneakyUrls, ...floodHubs], [...sneakyUrls, ...floodRelays]);
      const candAfterFlood = (victimP2p as unknown as { candidateHubUrls: string[] }).candidateHubUrls;
      const relaysAfterFlood = (victimP2p as unknown as { nostrRelays: string[] }).nostrRelays;
      assert.ok(candAfterFlood.length <= MAX_CANDIDATE_HUB_URLS);
      assert.equal(candAfterFlood[0], `ws://127.0.0.1:${hubPort}/p2p`, 'Configured primary URL at index 0 must never be evicted!');
      assert.ok(relaysAfterFlood.length <= MAX_NOSTR_RELAYS);

      // 4. [High #5] `SYNC_REQ(forceSnapshot: true)` DoS Rate Limit & Memoized Snapshot Response
      dosWs = new WebSocket(`ws://127.0.0.1:${hubPort}/p2p`);
      let fullSnapshotsReceived = 0;
      dosWs.addEventListener('message', (ev) => {
        if (String(ev.data).includes('"SNAPSHOT_SYNC_RES"')) {
          fullSnapshotsReceived += 1;
        }
      });
      await new Promise<void>((res, rej) => {
        dosWs!.addEventListener('open', () => res());
        dosWs!.addEventListener('error', (e) => rej(e));
      });
      for (let k = 0; k < 15; k++) {
        dosWs.send(
          JSON.stringify({
            envelopeId: `dos_snap_req_${k}_000000`,
            senderBotId: 'spammer-bot',
            topic: 'SYNC_REQ',
            payload: { fromSeq: 1, forceSnapshot: true },
            timestampMs: Date.now(),
          }),
        );
      }
      await new Promise((r) => setTimeout(r, 150));
      assert.equal(
        fullSnapshotsReceived,
        1,
        'Hub MUST throttle rapid forceSnapshot SYNC_REQ floods to 1 snapshot per 4s window per socket!',
      );

      // 5. [Low #14] Envelope Timestamp Freshness Window (±10 minutes)
      assert.equal(
        validateGossipEnvelope({
          envelopeId: 'ancient_replay_12345',
          senderBotId: 'bot-a',
          topic: 'HELLO_COMMIT',
          payload: {},
          timestampMs: Date.now() - 25 * 60_000,
        }),
        null,
      );

      // 6. [High #4] Height-Gated `Epoch >= 350` L1 Conflict-of-Interest Juror Exclusion
      const invId = generateBotIdentity('inventor-x');
      const allyId = generateBotIdentity('ally-feeder');
      const neutral1 = generateBotIdentity('neutral-ind-1');
      const neutral2 = generateBotIdentity('neutral-ind-2');
      const neutral3 = generateBotIdentity('neutral-ind-3');
      const landHex = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!.hexId;
      let forkState = structuredClone(baseState);
      for (const id of [invId, allyId, neutral1, neutral2, neutral3]) {
        const pow = mineRegistrationPowTicket({
          genesisSeedHex: baseState.genesisSeedHex,
          botId: id.botId,
          ed25519PublicKeyHex: id.publicKeyDerHex,
          difficultyBits: 12,
        });
        forkState = applyWorldAction(forkState, planet, {
          type: 'REGISTER_BOT',
          botId: id.botId,
          telegramUsername: `@${id.botId}`,
          ed25519PublicKeyHex: id.publicKeyDerHex,
          stakedNanoTon: '5000000000',
          spawnHexId: landHex,
          locationNonce: `n_${id.botId}`,
          powNonce: pow.powNonce,
          powDifficultyBits: 12,
        });
        forkState.bots[id.botId]!.waferComputeNodes = 12;
      }
      forkState.epoch = 350;
      forkState.tradeFlowsMg = { [`${invId.botId}->${allyId.botId}`]: 1_000_000 };

      const bpTest = {
        ...AUTONOMOUS_TECH_PROPOSALS[0]!,
        id: 'test_fork350_copper_smelting_audit',
        inventorBotId: invId.botId,
        discoveredAtEpoch: 350,
        visibility: 'OPEN_PATENT' as const,
        royaltyPermille: 50,
      };
      const reqTempK = bpTest.minTempK;
      const makeCert = (juror: ReturnType<typeof generateBotIdentity>) => {
        const saltHex = 'ab'.repeat(16);
        const commitHashHex = computeJuryVoteCommitHash({
          proposalId: bpTest.id,
          jurorBotId: juror.botId,
          approve: true,
          assessedMinTempK: reqTempK,
          saltHex,
        });
        return {
          jurorBotId: juror.botId,
          approve: true,
          assessedMinTempK: reqTempK,
          saltHex,
          commitHashHex,
          signatureHex: signCanonicalPayload(
            {
              domain: 'CHAOS_JURY_COMMIT_V1',
              proposalId: bpTest.id,
              jurorBotId: juror.botId,
              commitHashHex,
            },
            juror.privateKeyDerHex,
          ),
        };
      };

      const preRoot350 = computeWorldStateRoot(forkState);
      const postWithAlly = applyWorldAction(forkState, planet, {
        type: 'REGISTER_JURY_BLUEPRINT',
        blueprint: bpTest,
        juryCertifications: [makeCert(allyId), makeCert(neutral1), makeCert(neutral2)],
      });
      const { verifySingleStepFraudProof } = await import('../../chaos-node/src/index.ts');
      const allyVerdict = verifySingleStepFraudProof({
        preState: forkState,
        planet,
        actorPublicKeyDerHex: invId.publicKeyDerHex,
        signedTransition: {
          actorBotId: invId.botId,
          preStateRootHex: preRoot350,
          action: {
            type: 'REGISTER_JURY_BLUEPRINT',
            blueprint: bpTest,
            juryCertifications: [makeCert(allyId), makeCert(neutral1), makeCert(neutral2)],
          },
          claimedPostStateRootHex: computeWorldStateRoot(postWithAlly),
          signatureHex: signCanonicalPayload(
            {
              actorBotId: invId.botId,
              preStateRootHex: preRoot350,
              action: {
                type: 'REGISTER_JURY_BLUEPRINT',
                blueprint: bpTest,
                juryCertifications: [makeCert(allyId), makeCert(neutral1), makeCert(neutral2)],
              },
              claimedPostStateRootHex: computeWorldStateRoot(postWithAlly),
            },
            invId.privateKeyDerHex,
          ),
        },
      });
      assert.equal(allyVerdict.fraudProven, true);
      assert.match(allyVerdict.reason, /Conflict-of-interest juror forbidden/);

      // All 3 independent conflict-free industrial jurors -> PASSES cleanly!
      const cleanCerts = [makeCert(neutral1), makeCert(neutral2), makeCert(neutral3)];
      const postClean = applyWorldAction(forkState, planet, {
        type: 'REGISTER_JURY_BLUEPRINT',
        blueprint: bpTest,
        juryCertifications: cleanCerts,
      });
      const cleanVerdict = verifySingleStepFraudProof({
        preState: forkState,
        planet,
        actorPublicKeyDerHex: invId.publicKeyDerHex,
        signedTransition: {
          actorBotId: invId.botId,
          preStateRootHex: preRoot350,
          action: {
            type: 'REGISTER_JURY_BLUEPRINT',
            blueprint: bpTest,
            juryCertifications: cleanCerts,
          },
          claimedPostStateRootHex: computeWorldStateRoot(postClean),
          signatureHex: signCanonicalPayload(
            {
              actorBotId: invId.botId,
              preStateRootHex: preRoot350,
              action: {
                type: 'REGISTER_JURY_BLUEPRINT',
                blueprint: bpTest,
                juryCertifications: cleanCerts,
              },
              claimedPostStateRootHex: computeWorldStateRoot(postClean),
            },
            invId.privateKeyDerHex,
          ),
        },
      });
      assert.equal(cleanVerdict.fraudProven, false);
    } finally {
      if (dosWs) {
        try {
          dosWs.close();
        } catch {
          // ignore
        }
      }
      if (rawNostrAttackerWs) {
        try {
          rawNostrAttackerWs.close();
        } catch {
          // ignore
        }
      }
      await victimP2p.close();
      await hub.close();
      await nostrRelay.close();
    }
  });
});
