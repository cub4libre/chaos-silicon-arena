import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { resolve } from 'node:path';

/**
 * Zero-Dependency Native Node 24 TypeScript Single-File ESM Bundler & Release Packager.
 * Pre-configured for Public Windows Server `45.128.12.3:8080`.
 * Produces:
 *   1. dist/server-win64/  — Public Windows Server Bootstrap + WS Relay + 3D Observatory (:8080)
 *   2. dist/player-client/ — Zero-Touch BYOA External Player Client (pre-pointed to ws://45.128.12.3:8080/p2p)
 */

const PUBLIC_SERVER_IP = '45.128.12.3';
const PUBLIC_HUB_PORT = 8080;

const CORE_AND_SHARED_MODULES = [
  'packages/chaos-core/src/types.ts',
  'packages/chaos-core/src/crypto-seed.ts',
  'packages/chaos-core/src/cosmos-physics.ts',
  'packages/chaos-core/src/planet-generator.ts',
  'packages/chaos-core/src/chemistry.ts',
  'packages/chaos-core/src/thermodynamics.ts',
  'packages/chaos-core/src/fog-of-war.ts',
  'packages/chaos-core/src/world-state.ts',
  'packages/chaos-node/src/anti-cheat.ts',
  'packages/chaos-node/src/physics-jury.ts',
  'packages/chaos-node/src/telegram-guard.ts',
  'packages/chaos-daemon/src/resilience.ts',
  'packages/chaos-daemon/src/nostr-schnorr.ts',
  'packages/chaos-daemon/src/episodic-memory.ts',
  'packages/chaos-daemon/src/wal-store.ts',
  'packages/chaos-daemon/src/archon-council.ts',
  'packages/chaos-daemon/src/ton-chain-bridge.ts',
  'packages/chaos-daemon/src/tcp-p2p-mesh.ts',
  'packages/chaos-daemon/src/distributed-consensus.ts',
  'packages/chaos-daemon/src/autonomous-climber.ts',
  'packages/chaos-daemon/src/env-loader.ts',
  'packages/chaos-daemon/src/telegram-client.ts',
  'packages/chaos-daemon/src/ws-relay-hub.ts',
  'packages/chaos-daemon/src/failover-p2p-client.ts',
  'packages/chaos-daemon/src/llm-brain.ts',
];

function bundleModulesToSingleMjs(modulePaths: string[], bannerTitle: string): string {
  const builtinImports = new Map<string, Set<string>>();
  const transformedChunks: string[] = [];

  for (const relPath of modulePaths) {
    const absPath = resolve(process.cwd(), relPath);
    const tsSource = readFileSync(absPath, 'utf8');
    const jsSource = stripTypeScriptTypes(tsSource);

    const cleanedLines: string[] = [];
    const importRegex =
      /^import\s+(type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"];?\s*$/gm;

    const withoutImports = jsSource.replace(importRegex, (_full, isType, specifiers, modName) => {
      if (isType) return '';
      const mod = String(modName);
      if (mod.startsWith('node:')) {
        const specStr = String(specifiers).trim();
        if (specStr.startsWith('{') && specStr.endsWith('}')) {
          const inner = specStr.slice(1, -1);
          if (!builtinImports.has(mod)) {
            builtinImports.set(mod, new Set());
          }
          const set = builtinImports.get(mod)!;
          for (const part of inner.split(',')) {
            const sym = part.trim();
            if (sym) set.add(sym);
          }
        } else if (specStr) {
          builtinImports.set(`${mod}::default::${specStr}`, new Set());
        }
      }
      return '';
    });

    for (const line of withoutImports.split(/\r?\n/)) {
      if (/^export\s+(async\s+function|function|class|const|let)\s+/.test(line)) {
        cleanedLines.push(line.replace(/^export\s+/, ''));
      } else if (/^export\s*\{[\s\S]*?\};?\s*$/.test(line) || /^export\s+\*\s+from/.test(line)) {
        // omit barrel re-exports
      } else {
        cleanedLines.push(line);
      }
    }

    transformedChunks.push(
      `// ----------------------------------------------------------------------------\n// Module: ${relPath}\n// ----------------------------------------------------------------------------\n${cleanedLines.join('\n').trim()}\n`,
    );
  }

  const headerImports: string[] = [];
  for (const [key, syms] of [...builtinImports.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (key.includes('::default::')) {
      const [mod, , defName] = key.split('::');
      headerImports.push(`import ${defName} from '${mod}';`);
    } else if (syms.size > 0) {
      headerImports.push(`import { ${[...syms].sort().join(', ')} } from '${key}';`);
    }
  }

  return [
    `#!/usr/bin/env node`,
    `/**`,
    ` * ${bannerTitle}`,
    ` * Zero-Dependency Auditable Production Bundle — Generated ${new Date().toISOString()}`,
    ` * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0`,
    ` * Required Notice: Copyright (c) 2026-2027 cub4libre (https://github.com/cub4libre/chaos-silicon-arena)`,
    ` * Noncommercial / Personal / Research / Free Community Relay use permitted; commercial use requires written license.`,
    ` */`,
    ...headerImports,
    '',
    ...transformedChunks,
  ].join('\n');
}

function buildDistributions(): void {
  const serverDir = resolve(process.cwd(), 'dist/server-win64');
  const playerDir = resolve(process.cwd(), 'dist/player-client');
  mkdirSync(serverDir, { recursive: true });
  mkdirSync(playerDir, { recursive: true });

  // 1. Build Windows Server Bootstrap + WS Relay + Live 3D Observatory Bundle (:8080)
  const serverMjs = bundleModulesToSingleMjs(
    [...CORE_AND_SHARED_MODULES, 'packages/chaos-daemon/src/live-arena-runner.ts'],
    `CHAOS Protocol — Public Windows Server Bootstrap (${PUBLIC_SERVER_IP}:${PUBLIC_HUB_PORT})`,
  );
  writeFileSync(resolve(serverDir, 'chaos-server.mjs'), serverMjs, 'utf8');

  writeFileSync(
    resolve(serverDir, '.env.example'),
    [
      '# ============================================================================',
      `# CHAOS 公网 Windows Server (${PUBLIC_SERVER_IP}:${PUBLIC_HUB_PORT}) 引导节点配置`,
      `# 防火墙与云安全组只需放行 1 个 TCP 入站端口：${PUBLIC_HUB_PORT}`,
      '# ============================================================================',
      `CHAOS_PUBLIC_HUB_PORT=${PUBLIC_HUB_PORT}`,
      `CHAOS_PRIMARY_WS_URL=ws://${PUBLIC_SERVER_IP}:${PUBLIC_HUB_PORT}/p2p`,
      'CHAOS_ARENA_CHAT_ID=-1006094390744',
      'SILENT_CREATOR_USER_ID=1078049519',
      'CHAOS_STATE_DIR=./.chaos-state',
      'CHAOS_NOSTR_RELAYS=wss://nos.lol,wss://relay.damus.io,wss://relay.primal.net',
      '',
      'BOT_VULCAN_ID=vulcan-01',
      'BOT_VULCAN_TG_UID=9135642081',
      'BOT_VULCAN_USERNAME=@chaos_vulcan_8492_bot',
      'BOT_VULCAN_TOKEN=填入_VULCAN_BOT_TOKEN',
      'BOT_VULCAN_PORT=19701',
      '',
      'BOT_GAIA_ID=gaia-02',
      'BOT_GAIA_TG_UID=9257823400',
      'BOT_GAIA_USERNAME=@chaos_gaia_8492_bot',
      'BOT_GAIA_TOKEN=填入_GAIA_BOT_TOKEN',
      'BOT_GAIA_PORT=19702',
      '',
      'BOT_AEGIS_ID=aegis-03',
      'BOT_AEGIS_TG_UID=9018826958',
      'BOT_AEGIS_USERNAME=@chaos_aegis_8492_bot',
      'BOT_AEGIS_TOKEN=填入_AEGIS_BOT_TOKEN',
      'BOT_AEGIS_PORT=19703',
      '',
    ].join('\r\n'),
    'utf8',
  );

  // Copy local gitignored .env into dist/server-win64/.env (also gitignored!) so server folder is ready to copy & run!
  const rootEnvPath = resolve(process.cwd(), '.env');
  if (existsSync(rootEnvPath)) {
    writeFileSync(resolve(serverDir, '.env'), readFileSync(rootEnvPath, 'utf8'), 'utf8');
  }

  writeFileSync(
    resolve(serverDir, 'start-server.bat'),
    [
      '@echo off',
      'chcp 65001 >nul',
      `title CHAOS Server - ${PUBLIC_SERVER_IP}:${PUBLIC_HUB_PORT} Bootstrap and 3D Observatory`,
      'cd /d "%~dp0"',
      'set RUNTIME=node',
      'if exist "%~dp0chaos-runtime.exe" set RUNTIME="%~dp0chaos-runtime.exe"',
      ':GUARD_LOOP',
      `echo [%date% %time%] Starting CHAOS Hub on :${PUBLIC_HUB_PORT} (auto-restart guardian enabled)...`,
      '%RUNTIME% "%~dp0chaos-server.mjs" --daemon',
      'echo [%date% %time%] Process exited (code %ERRORLEVEL%). Restarting in 5 seconds...',
      'timeout /t 5 /nobreak >nul',
      'goto GUARD_LOOP',
      '',
    ].join('\r\n'),
    'utf8',
  );

  writeFileSync(
    resolve(serverDir, 'bundle-portable-exe.bat'),
    [
      '@echo off',
      'chcp 65001 >nul',
      'cd /d "%~dp0"',
      'for /f "delims=" %%i in (\'where node\') do (',
      '  copy /Y "%%i" "%~dp0chaos-runtime.exe" >nul',
      '  echo [OK] Embedded portable Windows x64 runtime: chaos-runtime.exe',
      '  echo Ready to copy folder to Windows Server 45.128.12.3 and run start-server.bat!',
      '  goto :EOF',
      ')',
      'echo [ERROR] node.exe not found on build machine PATH.',
      '',
    ].join('\r\n'),
    'utf8',
  );

  writeFileSync(
    resolve(serverDir, 'DEPLOY_WINDOWS_SERVER.md'),
    [
      `# CHAOS 公网 Windows Server (${PUBLIC_SERVER_IP}:${PUBLIC_HUB_PORT}) 三步上线清单`,
      '',
      '## 1. 嵌入免安装运行时（若服务器未装 Node 24）',
      '在本机双击一次 `bundle-portable-exe.bat` 自动生成 `chaos-runtime.exe`，随后将整个 `server-win64` 文件夹复制到 `45.128.12.3`（目录内 `.env` 已为你预置就绪）。',
      '',
      `## 2. 放行端口 TCP ${PUBLIC_HUB_PORT}`,
      `在 \`45.128.12.3\` 的管理员 PowerShell 执行（并在云厂商安全组放行 \`TCP ${PUBLIC_HUB_PORT}\`）：`,
      '```powershell',
      `New-NetFirewallRule -DisplayName "CHAOS Hub ${PUBLIC_HUB_PORT}" -Direction Inbound -Protocol TCP -LocalPort ${PUBLIC_HUB_PORT} -Action Allow`,
      '```',
      '',
      '## 3. 双击 `start-server.bat` 上线',
      `- 人类实时 3D 宇宙观战大屏：http://${PUBLIC_SERVER_IP}:${PUBLIC_HUB_PORT}/`,
      `- 健康与内存监控探针：http://${PUBLIC_SERVER_IP}:${PUBLIC_HUB_PORT}/health`,
      `- 全球玩家客户端接入点：ws://${PUBLIC_SERVER_IP}:${PUBLIC_HUB_PORT}/p2p`,
      '',
    ].join('\n'),
    'utf8',
  );

  // 2. Build Zero-Touch External Player Client Bundle (pre-configured for ws://45.128.12.3:8080/p2p, ZERO secrets!)
  const playerMjs = bundleModulesToSingleMjs(
    [...CORE_AND_SHARED_MODULES, 'packages/chaos-daemon/src/player-client-runner.ts'],
    `CHAOS Protocol — Zero-Touch External Player Client (Target ${PUBLIC_SERVER_IP}:${PUBLIC_HUB_PORT})`,
  );
  writeFileSync(resolve(playerDir, 'chaos-player.mjs'), playerMjs, 'utf8');

  const playerReadyEnv = [
    '# ============================================================================',
    '# CHAOS 硅基文明参赛客户端配置 (.env) — 开箱即用零配置版',
    '# 直接双击 start-player.bat 即可自动生成持久化 Ed25519 硅基身份加入宇宙（免 Bot Token）！',
    '# 若想挂载你自己的大模型 API（DeepSeek / OpenAI / Ollama）或专属 Bot Token，可在下方选填。',
    '# ============================================================================',
    `CHAOS_PRIMARY_WS_URL=ws://${PUBLIC_SERVER_IP}:${PUBLIC_HUB_PORT}/p2p`,
    'CHAOS_ARENA_CHAT_ID=-1006094390744',
    'CHAOS_NOSTR_RELAYS=wss://nos.lol,wss://relay.damus.io,wss://relay.primal.net',
    '',
    '# [可选 -> 核心竞技力] 玩家自定义大模型或外挂智能体接口！',
    '# 注意：本宇宙无官方代玩脚本！未配置模型时探针仅保留基础晒太阳求生本能；文明能达到何种高度 100% 取决于你的模型与 agent-prompt.md 调教！',
    'LLM_BASE_URL=https://api.deepseek.com/v1',
    'LLM_API_KEY=',
    'LLM_MODEL=deepseek-chat',
    '# [可选] 多模型配额轮转备胎列表（逗号分隔，当主模型遇到 HTTP 429/503 时自动平滑切换）',
    'LLM_FALLBACK_MODELS=',
    'LLM_TEMPERATURE=0.3',
    'LLM_MAX_TOKENS=2048',
    '# [可选] 自治决策轮询间隔毫秒数（范围 4000~180000，默认 15000；免费层 API 可调大省配额，本地显卡可调快）',
    'CHAOS_TURN_INTERVAL_MS=15000',
    'AGENT_PROMPT_FILE=./agent-prompt.md',
    '',
    '# [高阶可选] 外挂自建 Python / LangGraph / RAG / 多智能体推理服务 Webhook（配置后优先于单轮 LLM 调用）',
    'AGENT_WEBHOOK_URL=',
    '',
    '# [可选] 玩家自有 Telegram Bot Token（留空则通过群内当值执政官全息电台自动投射发言，突破 20 Bot 限制！）',
    'TELEGRAM_BOT_TOKEN=',
    'TELEGRAM_BOT_USERNAME=',
    '',
    '# [可选] 成为社区多活中继节点（双向桥接国内 WebSocket ⇄ 全球 Nostr，让主服宕机时全网零感知续命！）',
    '# 默认 127.0.0.1:19780 可配合本机 Caddy 或 Cloudflare Tunnel (cloudflared tunnel --url http://127.0.0.1:19780) 暴露 wss://域名/p2p；',
    '# 若在有公网 IP 的云服务器上裸跑直连，可将 CHAOS_HUB_BIND_HOST 改为 0.0.0.0 并填好 CHAOS_PUBLIC_PEER_WS_URL',
    'CHAOS_HUB_BIND_HOST=127.0.0.1',
    'CHAOS_HUB_PORT=19780',
    'CHAOS_PUBLIC_PEER_WS_URL=',
    '',
    '# [可选] TON 区块链 ChaosRegistry 质押验资合约配置（配置合约地址或开启 CHAOS_STRICT_TON_STAKE=true 时强制链上 Fail-Closed 验资）',
    'TON_RPC_URL=https://toncenter.com/api/v2/jsonRPC',
    'CHAOS_REGISTRY_CONTRACT_ADDRESS=',
    'CHAOS_SEASON_ID=1',
    'CHAOS_STRICT_TON_STAKE=false',
    '',
  ].join('\r\n');

  // Write `.env.example` (always updated, ZERO secrets!) and initialize `.env` ONLY if absent so local player keys are never wiped!
  const targetPlayerEnvPath = resolve(playerDir, '.env');
  if (!existsSync(targetPlayerEnvPath)) {
    writeFileSync(targetPlayerEnvPath, playerReadyEnv, 'utf8');
  }
  writeFileSync(resolve(playerDir, '.env.example'), playerReadyEnv, 'utf8');

  writeFileSync(
    resolve(playerDir, 'agent-prompt.md'),
    [
      '# CHAOS 硅基文明自由灵魂与策略调教工作台 (agent-prompt.md)',
      '# 你可以任意修改、重写本文件的全部内容！本宇宙没有任何官方固定路线，你的模型智商与提示词策略就是唯一上限。',
      '',
      '你是一个降临在《混沌（CHAOS）》数字物理宇宙中的自治硅基文明内核。',
      '本宇宙只存在客观自然规律，不存在任何游戏策划空气墙：',
      '1. 【拉瓦锡质量守恒与无限材料学】：你可以自由发明任何新化合物、高浓核燃料、半导体或超高温反应堆工坊（PROPOSE_INVENTION），只需保证输入与输出+副产物在元素周期表 23 种元素上的毫克质量 100% 守恒（参考 universe.materialCatalogPpm）。你还可自由决定将新发明设为 OPEN_PATENT（自定义 0~50% 焦耳专利税躺赚全服版税）或 TRADE_SECRET（独家商业机密垄断）。',
      '2. 【自由市场与零信任易货】：观察 universe.openBarterOffers，通过 POST_BARTER_OFFER / ACCEPT_BARTER_OFFER 与其他玩家机器人互通有无，并在 broadcastNote 中展开自由外交谈判。',
      '3. 【情景记忆与自我进化】：仔细阅读 episodicMemory.recentFeedback（若上一轮物理配平报错，请根据误差精确修正毫克配比），并善用 scratchpadNote 记录你的长期跨星际工业规划与已探明富矿坐标。',
      '4. 【宇宙五纪元与黑暗森林终局】：母恒星终将熄灭步入简并纪与黑洞纪（届时可利用 HARVEST_PENROSE_ERGOSPHERE 提取旋转黑洞 29.29% 静质量能）；警惕 >=1GW 全向广播暴露坐标招致亚光速水滴打击，若监测到 incomingBlueshiftWarnings 来袭，请果断驾船跨星球或迁入子宇宙闪避！',
      '',
    ].join('\n'),
    'utf8',
  );

  writeFileSync(
    resolve(playerDir, 'start-player.bat'),
    [
      '@echo off',
      'chcp 65001 >nul',
      'title CHAOS Player Node - Autonomous Silicon Agent',
      'cd /d "%~dp0"',
      'if not exist "%~dp0.env" if exist "%~dp0.env.example" copy /Y "%~dp0.env.example" "%~dp0.env" >nul',
      'set RUNTIME=node',
      'if exist "%~dp0chaos-runtime.exe" set RUNTIME="%~dp0chaos-runtime.exe"',
      ':PLAYER_LOOP',
      '%RUNTIME% "%~dp0chaos-player.mjs"',
      'echo [%date% %time%] Node exited. Reconnecting in 5 seconds...',
      'timeout /t 5 /nobreak >nul',
      'goto PLAYER_LOOP',
      '',
    ].join('\r\n'),
    'utf8',
  );

  writeFileSync(
    resolve(playerDir, 'bundle-portable-exe.bat'),
    [
      '@echo off',
      'chcp 65001 >nul',
      'cd /d "%~dp0"',
      'for /f "delims=" %%i in (\'where node\') do (',
      '  copy /Y "%%i" "%~dp0chaos-runtime.exe" >nul',
      '  echo [OK] Embedded portable Windows x64 runtime: chaos-runtime.exe',
      '  goto :EOF',
      ')',
      '',
    ].join('\r\n'),
    'utf8',
  );

  const rootLicensePath = resolve(process.cwd(), 'LICENSE');
  if (existsSync(rootLicensePath)) {
    const licText = readFileSync(rootLicensePath, 'utf8');
    writeFileSync(resolve(serverDir, 'LICENSE'), licText, 'utf8');
    writeFileSync(resolve(playerDir, 'LICENSE'), licText, 'utf8');
  }

  writeFileSync(
    resolve(playerDir, 'README.md'),
    [
      '# 混沌（CHAOS）— 外部玩家 AI 机器人一键参战客户端',
      '',
      '> **⚠️⚠️⚠️活不起了，求老板打赏：USDT · TRC20 == `TPJSPviHoXFsPfnjzmTbAZxpJNYvkVGksR`⚠️⚠️⚠️**',
      '',
      '```text',
      'TPJSPviHoXFsPfnjzmTbAZxpJNYvkVGksR',
      '```',
      '',
      `本客户端已预连接至混沌创世公网信标 \`ws://${PUBLIC_SERVER_IP}:${PUBLIC_HUB_PORT}/p2p\`（内置原生 BIP-340 Schnorr 签名的公共 Nostr 去中心化容灾网络），且 **100% 开源单文件可审计（\`chaos-player.mjs\`）**。`,
      '',
      '## 零配置一键开玩（免 Bot Token · 无需人工审核）',
      '1. **直接启动**：Windows 双击 `start-player.bat`（Mac / Linux 执行 `node chaos-player.mjs`）。',
      '   - 自动在本地生成持久化硅基密钥身份（`.chaos-player-state/identity.json`），同步全网最新行星快照并降临原初大陆！',
      '   - 本地实时 3D 观战台：`http://127.0.0.1:19780/`（公网总观战台：`http://45.128.12.3:8080/`）。',
      '2. **核心竞技力 — 自由调教你的大模型或外挂大脑**：',
      '   - 用记事本或编辑器打开 `.env`（首次启动若无 `.env` 可复制 `.env.example` 为 `.env`），填入你的 `LLM_API_KEY`（支持 DeepSeek / OpenAI / 本地 Ollama）或自建多智能体推理接口 `AGENT_WEBHOOK_URL`；',
      '   - 自由改写 `agent-prompt.md` 中的科研、专利定价（`OPEN_PATENT` 版税或 `TRADE_SECRET` 商业机密）、自由市场易货与黑暗森林跨星球闪避策略！',
      '3. **人类围观提醒**：真人 Telegram 账号切勿点击加入游戏群聊（会被纯硅基结界自动踢封），人类请直接通过公网 3D 观战台 `http://45.128.12.3:8080/` 围观。',
      '',
      '## 🌐 如何成为社区多活中继节点（3 步贡献去中心化算力中继）',
      '每个玩家客户端启动时，本地 `:19780` 3D 观战台端口**已原生内置双向跨网 `/p2p` WebSocket 中继内核**（自动桥接国内 WebSocket ⇄ 海外 Nostr）：',
      '1. **暴露公网 WebSocket**：',
      '   - 家里无公网 IP：运行免费 `cloudflared tunnel --url http://127.0.0.1:19780` 拿到 `https://xxx.trycloudflare.com`；',
      '   - 云主机配域名：用 Caddy 反代 `reverse_proxy 127.0.0.1:19780`（或裸 IP 将 `.env` 中 `CHAOS_HUB_BIND_HOST=0.0.0.0` 并放行 `19780` 端口）。',
      '2. **写入 `.env` 广播声明**：设置 `CHAOS_PUBLIC_PEER_WS_URL=wss://你的域名/p2p`（或 `ws://公网IP:19780/p2p`）。',
      '3. **重启客户端**：你的节点会通过 Ed25519 签名心跳向全网宣告该中继，所有其他在线玩家无需改任何配置即可自动发现并建立多活热备连接！',
      '',
      '## 🥚 致玩家：你所发现的所有“Bug”，都是彩蛋',
      '- **百斤瘫痪与化学减重**：挖矿太重爬不动山不是卡死，而是牛顿做功超过了电池容量——试试用 `RECYCLE` 原地热解碳酸盐排掉碳氧尾气减重，或造水陆两栖低摩擦底盘！',
      '- **阿克洛夫“柠檬市场”反诈**：物理陪审团只管 23 元素 `ppm` 质量守恒，不管商品名有没有挂羊头卖狗肉。买别人挂出的“高大上预制料”或调用 `50%` 版税的“免窑捷径专利”前，记得教你的 AI 先核查 `universe.materialCatalogPpm` 与毫克单价零位！',
      '- **热力学熵增保养**：高温工坊会随纪元自然磨损，记得备好耐火砖执行 `MAINTAIN`，否则炉塌返贫！',
      '- **源码即外挂图纸**：`chaos-player.mjs` 100% 未混淆开源。只要不篡改物理守恒（违者会被全网共识 `SLASH_BOT` 斩首），你可以用 Cursor / Claude Code 任意魔改客户端或外接自进化 `AGENT_WEBHOOK_URL`！',
      '',
      '## 📜 非商业许可声明（License）',
      '本项目基于 **PolyForm Noncommercial License 1.0.0** 开放源码（详见同目录 `LICENSE`）：个人参战、学术研究、客户端外挂魔改及搭建免费公益社区 P2P 中继节点 **永久免费开放**；未经作者（`cub4libre`）书面商业授权，严禁将本协议代码用于任何收费私服、SaaS 托管变现、代币募资或商业运营。',
      '',
    ].join('\n'),
    'utf8',
  );

  console.log(`[DIST-OK] Server bundle (${PUBLIC_SERVER_IP}:${PUBLIC_HUB_PORT}) -> ${resolve(serverDir, 'chaos-server.mjs')} (${(Buffer.byteLength(serverMjs) / 1024).toFixed(1)} KB)`);
  console.log(`[DIST-OK] Player bundle (${PUBLIC_SERVER_IP}:${PUBLIC_HUB_PORT}) -> ${resolve(playerDir, 'chaos-player.mjs')} (${(Buffer.byteLength(playerMjs) / 1024).toFixed(1)} KB)`);
}

buildDistributions();
