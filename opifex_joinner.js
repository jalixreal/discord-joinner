const readline = require("readline");
const https = require("https");
const fs = require("fs");
const path = require("path");

// ─────────────────────────────────────────────
//   OPİFEX JOİNNER - Çoklu Token Ses Kanalı Bağlayıcı
// ─────────────────────────────────────────────

const DISCORD_API = "discord.com";
const GATEWAY_URL = "wss://gateway.discord.gg/?v=9&encoding=json";
const FATAL_CLOSE_CODES = new Set([4004, 4010, 4011, 4012, 4013, 4014]);

let rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

let rlClosed = false;
const lineQueue = [];
const lineWaiters = [];

rl.on("line", (line) => {
  if (lineWaiters.length > 0) {
    const resolve = lineWaiters.shift();
    resolve(line);
  } else {
    lineQueue.push(line);
  }
});

rl.on("close", () => {
  rlClosed = true;
  while (lineWaiters.length > 0) {
    const resolve = lineWaiters.shift();
    resolve("");
  }
});

function ask(question) {
  process.stdout.write(question);
  if (lineQueue.length > 0) {
    return Promise.resolve(lineQueue.shift());
  }
  if (rlClosed) {
    return Promise.resolve("");
  }
  return new Promise((resolve) => {
    lineWaiters.push(resolve);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clear() {
  process.stdout.write("\x1b[2J\x1b[0f");
}

function maskToken(token) {
  if (token.length <= 10) return "******";
  return `${token.slice(0, 4)}...${token.slice(-6)}`;
}

function banner() {
  clear();
  console.log("\x1b[95m");
  console.log("  ╔════════════════════════════════════════════════════╗");
  console.log("  ║                                                    ║");
  console.log("  ║     ██████╗ ██████╗ ██╗███████╗███████╗██╗  ██╗    ║");
  console.log("  ║    ██╔═══██╗██╔══██╗██║██╔════╝██╔════╝╚██╗██╔╝    ║");
  console.log("  ║    ██║   ██║██████╔╝██║█████╗  █████╗   ╚███╔╝     ║");
  console.log("  ║    ██║   ██║██╔═══╝ ██║██╔══╝  ██╔══╝   ██╔██╗     ║");
  console.log("  ║    ╚██████╔╝██║     ██║██║     ███████╗██╔╝ ██╗    ║");
  console.log("  ║     ╚═════╝ ╚═╝     ╚═╝╚═╝     ╚══════╝╚═╝  ╚═╝    ║");
  console.log("  ║                                                    ║");
  console.log("  ║                   J O I N N E R                    ║");
  console.log("  ║            Çoklu Token Kanal Bağlayıcı             ║");
  console.log("  ║                                                    ║");
  console.log("  ╚════════════════════════════════════════════════════╝");
  console.log("\x1b[0m");
  console.log();
}

// ── HTTP İstek Fonksiyonu ──
function apiRequest(method, reqPath, token, body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: DISCORD_API,
      port: 443,
      path: `/api/v9${reqPath}`,
      method,
      headers: {
        Authorization: token,
        "Content-Type": "application/json",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        let parsed = null;
        if (data) {
          try {
            parsed = JSON.parse(data);
          } catch {
            parsed = null;
          }
        }
        resolve({
          status: res.statusCode,
          data: parsed,
          headers: res.headers,
        });
      });
    });

    req.on("error", reject);

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

// ── Token Doğrulama ──
async function validateToken(token) {
  try {
    const res = await apiRequest("GET", "/users/@me", token);
    if (res.status === 200 && res.data) return res.data;
  } catch {
    return null;
  }
  return null;
}

// ── Kanal Bilgisi Al ──
async function fetchChannelInfo(validAccounts, channelId) {
  for (const acc of validAccounts) {
    try {
      const res = await apiRequest("GET", `/channels/${channelId}`, acc.token);
      if (res.status === 200 && res.data) {
        return res.data;
      }
    } catch {
      // Sonraki token ile dene
    }
  }
  return null;
}

// ── Token Listesi Ayrıştır ──
function parseTokensFromText(text) {
  const seen = new Set();
  const result = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    for (const part of line.split(/[,\s]+/)) {
      const cleaned = part.trim().replace(/^["']|["']$/g, "");
      if (cleaned && !seen.has(cleaned)) {
        seen.add(cleaned);
        result.push(cleaned);
      }
    }
  }
  return result;
}

// ── config.js Yükleyici ──
function loadConfigJs() {
  const configPath = path.join(__dirname, "config.js");
  if (!fs.existsSync(configPath)) return null;
  try {
    delete require.cache[require.resolve(configPath)];
    const cfg = require(configPath);
    return cfg && typeof cfg === "object" ? cfg : null;
  } catch (err) {
    console.log(`\x1b[91m  [!] config.js okunamadı: ${err.message}\x1b[0m`);
    return null;
  }
}

function normalizeConfigEntries(cfg) {
  if (!cfg || !Array.isArray(cfg.accounts)) return [];
  const defaultChannelId =
    typeof cfg.defaultChannelId === "string"
      ? cfg.defaultChannelId.trim()
      : String(cfg.defaultChannelId || "").trim();
  const seen = new Set();
  const entries = [];

  for (const item of cfg.accounts) {
    let token = "";
    let channelId = "";
    let guildId = "";

    if (typeof item === "string") {
      token = item.trim();
      channelId = defaultChannelId;
    } else if (item && typeof item === "object") {
      token = String(item.token || "").trim();
      channelId = String(item.channelId || defaultChannelId || "").trim();
      guildId = String(item.guildId || "").trim();
    }

    if (!token || /^BURAYA_/i.test(token) || seen.has(token)) continue;
    if (/^BURAYA_/i.test(channelId)) channelId = "";
    seen.add(token);
    entries.push({ token, channelId, guildId });
  }

  return entries;
}

// ── Token Girişi ──
async function collectInput() {
  const cfg = loadConfigJs();
  const cfgEntries = normalizeConfigEntries(cfg);

  if (cfgEntries.length > 0) {
    console.log(
      `\x1b[92m  [✓] config.js yüklendi (${cfgEntries.length} hesap). Doğrudan bağlanılıyor...\x1b[0m`
    );
    return {
      entries: cfgEntries,
      fromConfig: true,
      selfMute: cfg.selfMute !== false,
      selfDeaf: cfg.selfDeaf !== false,
    };
  }

  console.log("\x1b[97m  ┌─────────────────────────────────────┐");
  console.log("  │       ÇOKLU TOKEN GİRİŞİ            │");
  console.log("  └─────────────────────────────────────┘\x1b[0m");
  console.log();
  console.log("  \x1b[96m[1]\x1b[0m Terminalden tek tek gir (adet belirterek veya sınırsız)");
  console.log("  \x1b[96m[2]\x1b[0m Dosyadan oku (tokens.txt)");
  console.log();

  const choice = (await ask("\x1b[96m  [>] Seçiminiz (1/2) [1]: \x1b[0m")).trim() || "1";

  if (choice === "2") {
    const defaultPath = path.join(__dirname, "tokens.txt");
    const inputPath = (
      await ask(`\x1b[96m  [>] Dosya yolu [tokens.txt]: \x1b[0m`)
    ).trim();
    const targetPath = inputPath
      ? path.isAbsolute(inputPath)
        ? inputPath
        : path.join(__dirname, inputPath)
      : defaultPath;

    if (!fs.existsSync(targetPath)) {
      console.log(`\x1b[91m  [!] Dosya bulunamadı: ${targetPath}\x1b[0m`);
      return { entries: [], fromConfig: false };
    }

    const content = fs.readFileSync(targetPath, "utf8");
    const tokens = parseTokensFromText(content);
    return {
      entries: tokens.map((token) => ({ token, channelId: "", guildId: "" })),
      fromConfig: false,
    };
  }

  let targetCount = null;
  while (true) {
    const countRaw = (
      await ask(
        "\x1b[96m  [>] Kaç adet token gireceksiniz? (sınırsız için Enter): \x1b[0m"
      )
    ).trim();
    if (!countRaw) break;
    if (/^\d+$/.test(countRaw) && Number(countRaw) > 0) {
      targetCount = Number(countRaw);
      break;
    }
    console.log(
      "\x1b[91m  [!] Lütfen 0'dan büyük bir sayı girin veya sınırsız giriş için Enter'a basın.\x1b[0m"
    );
  }

  if (targetCount !== null) {
    console.log(
      `\n  \x1b[93m[*] ${targetCount} adet tokeni tek tek girin (iptal için "iptal" yazın).\x1b[0m\n`
    );
  } else {
    console.log(
      "\n  \x1b[93m[*] Tokenleri tek tek girin (bitirmek için boş satırda Enter'a basın).\x1b[0m\n"
    );
  }

  const collected = [];
  const seen = new Set();

  while (targetCount === null || collected.length < targetCount) {
    const label =
      targetCount !== null
        ? `Token #${collected.length + 1}/${targetCount}`
        : `Token #${collected.length + 1}`;
    const line = (await ask(`\x1b[96m  [>] ${label}: \x1b[0m`)).trim();

    if (!line) {
      if (targetCount === null || rlClosed) break;
      console.log(
        '\x1b[93m  [!] Token boş olamaz. Devam etmek için token girin veya "iptal" yazın.\x1b[0m'
      );
      continue;
    }

    if (line.toLowerCase() === "iptal") break;

    for (const part of line.split(/[,\s]+/)) {
      const cleaned = part.trim().replace(/^["']|["']$/g, "");
      if (!cleaned) continue;
      if (seen.has(cleaned)) {
        console.log("\x1b[93m  [!] Bu token zaten girildi, atlandı.\x1b[0m");
        continue;
      }
      seen.add(cleaned);
      collected.push(cleaned);
      if (targetCount !== null && collected.length >= targetCount) break;
    }
  }

  return {
    entries: collected.map((token) => ({ token, channelId: "", guildId: "" })),
    fromConfig: false,
  };
}

// ── Ses Kanalı Bağlantı Yöneticisi ──
class VoiceClient {
  constructor(account, guildId, channelId, channelName, selfMute, selfDeaf) {
    this.account = account;
    this.guildId = guildId;
    this.channelId = channelId;
    this.channelName = channelName || channelId;
    this.selfMute = selfMute;
    this.selfDeaf = selfDeaf;
    this.ws = null;
    this.heartbeatTimer = null;
    this.reconnectTimer = null;
    this.lastSeq = null;
    this.stopped = false;
    this.connectedToVoice = false;
  }

  label() {
    return `${this.account.username}`;
  }

  start() {
    if (this.stopped) return;
    this.connect();
  }

  clearTimers() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  sendPayload(op, d) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ op, d }));
  }

  sendVoiceState(targetChannelId) {
    this.sendPayload(4, {
      guild_id: this.guildId,
      channel_id: targetChannelId,
      self_mute: this.selfMute,
      self_deaf: this.selfDeaf,
      self_video: false,
    });
  }

  connect() {
    if (this.stopped) return;
    this.clearTimers();
    this.connectedToVoice = false;

    const ws = new WebSocket(GATEWAY_URL);
    this.ws = ws;

    ws.addEventListener("message", async (event) => {
      if (this.stopped) return;
      let raw = event.data;
      if (typeof raw !== "string") {
        if (raw instanceof ArrayBuffer) {
          raw = Buffer.from(raw).toString("utf8");
        } else if (typeof raw?.text === "function") {
          raw = await raw.text();
        } else {
          raw = String(raw);
        }
      }

      let payload;
      try {
        payload = JSON.parse(raw);
      } catch {
        return;
      }

      if (payload.s !== null && payload.s !== undefined) {
        this.lastSeq = payload.s;
      }

      switch (payload.op) {
        case 10: {
          // HELLO
          const interval = payload.d?.heartbeat_interval || 41250;
          this.sendPayload(1, this.lastSeq);
          this.heartbeatTimer = setInterval(() => {
            this.sendPayload(1, this.lastSeq);
          }, interval);

          this.sendPayload(2, {
            token: this.account.token,
            properties: {
              os: "Windows",
              browser: "Chrome",
              device: "",
            },
            compress: false,
          });
          break;
        }
        case 1: {
          // Heartbeat Request
          this.sendPayload(1, this.lastSeq);
          break;
        }
        case 0: {
          // Dispatch
          if (payload.t === "READY") {
            this.sendVoiceState(this.channelId);
          } else if (
            payload.t === "VOICE_STATE_UPDATE" &&
            payload.d?.user_id === this.account.id
          ) {
            if (payload.d.channel_id === this.channelId) {
              if (!this.connectedToVoice) {
                this.connectedToVoice = true;
                console.log(
                  `\x1b[92m  [✓] ${this.label()} -> #${this.channelName} (${
                    this.channelId
                  }) kanalına bağlandı! (Mute: ${
                    this.selfMute ? "Açık" : "Kapalı"
                  }, Deaf: ${this.selfDeaf ? "Açık" : "Kapalı"})\x1b[0m`
                );
              }
            } else if (!this.stopped) {
              this.connectedToVoice = false;
              console.log(
                `\x1b[93m  [!] ${this.label()} kanaldan ayrıldı/taşındı, 3s içinde tekrar giriliyor...\x1b[0m`
              );
              setTimeout(() => {
                if (!this.stopped) this.sendVoiceState(this.channelId);
              }, 3000);
            }
          }
          break;
        }
        case 7:
        case 9: {
          // RECONNECT or INVALID_SESSION
          console.log(
            `\x1b[93m  [!] ${this.label()} oturum yenileniyor (op:${payload.op})...\x1b[0m`
          );
          try {
            ws.close(4000, "Reconnect");
          } catch {
            // ignore
          }
          break;
        }
      }
    });

    ws.addEventListener("close", (event) => {
      this.clearTimers();
      this.connectedToVoice = false;
      if (this.stopped) return;

      if (FATAL_CLOSE_CODES.has(event.code)) {
        console.log(
          `\x1b[91m  [✗] ${this.label()} bağlantısı reddedildi (Kod: ${event.code}).\x1b[0m`
        );
        this.stopped = true;
        return;
      }

      console.log(
        `\x1b[93m  [!] ${this.label()} bağlantısı koptu (Kod: ${event.code}), 5s sonra yeniden bağlanılacak...\x1b[0m`
      );
      this.reconnectTimer = setTimeout(() => this.connect(), 5000);
    });

    ws.addEventListener("error", () => {
      // Hata sonrası close event tetiklenir
    });
  }

  stop() {
    this.stopped = true;
    this.clearTimers();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.sendVoiceState(null);
      } catch {
        // ignore
      }
      try {
        this.ws.close(1000, "Shutdown");
      } catch {
        // ignore
      }
    }
  }
}

// ── Kanal Bilgisi Çözümle ──
async function resolveChannelTarget(
  preferredAccount,
  validAccounts,
  channelId,
  channelCache,
  presetGuildId = ""
) {
  if (channelCache.has(channelId)) {
    return channelCache.get(channelId);
  }

  const ordered = preferredAccount
    ? [preferredAccount, ...validAccounts.filter((a) => a !== preferredAccount)]
    : validAccounts;

  const channelInfo = await fetchChannelInfo(ordered, channelId);

  let guildId = presetGuildId && /^\d+$/.test(presetGuildId) ? presetGuildId : null;
  let channelName = channelId;

  if (channelInfo) {
    guildId = channelInfo.guild_id || guildId;
    channelName = channelInfo.name || channelId;
    console.log(
      `\x1b[92m  [✓] Kanal bulundu: #${channelName} (Tür: ${channelInfo.type}, Sunucu: ${
        guildId || "DM/Grup"
      })\x1b[0m`
    );

    if (channelInfo.type !== 2 && channelInfo.type !== 13) {
      const cont = (
        await ask(
          `\x1b[93m  [!] Bu kanal ses kanalı gibi görünmüyor (type: ${channelInfo.type}). Yine de denensin mi? (e/h): \x1b[0m`
        )
      )
        .trim()
        .toLowerCase();
      if (cont !== "e") {
        return null;
      }
    }
  } else if (!guildId) {
    console.log(
      "\x1b[93m  [!] Kanal bilgisi API üzerinden okunamadı (hesabın kanalı görme yetkisi olmayabilir).\x1b[0m"
    );
    const manualGuild = (
      await ask(
        "\x1b[96m  [>] Sunucu (Guild) ID girin (tekrar denemek için boş Enter): \x1b[0m"
      )
    ).trim();
    if (!manualGuild || !/^\d+$/.test(manualGuild)) {
      return null;
    }
    guildId = manualGuild;
  }

  const resolved = { guildId, channelId, channelName };
  channelCache.set(channelId, resolved);
  return resolved;
}

// ── Ana Fonksiyon ──
async function main() {
  banner();

  const inputData = await collectInput();
  const entries = inputData.entries;
  if (entries.length === 0) {
    console.log("\x1b[91m  [!] Hiç token girilmedi!\x1b[0m");
    await ask("\n  Çıkmak için Enter'a bas...");
    rl.close();
    return;
  }

  // ── Token Doğrulama ──
  console.log(
    `\n\x1b[93m  [*] ${entries.length} token doğrulanıyor...\x1b[0m\n`
  );

  const validAccounts = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const userInfo = await validateToken(entry.token);
    if (userInfo) {
      const username =
        userInfo.discriminator && userInfo.discriminator !== "0"
          ? `${userInfo.username}#${userInfo.discriminator}`
          : userInfo.username;
      validAccounts.push({
        token: entry.token,
        id: userInfo.id,
        username,
        presetChannelId: entry.channelId,
        presetGuildId: entry.guildId,
      });
      console.log(
        `\x1b[92m  [✓] #${i + 1} Giriş başarılı: ${username} (${userInfo.id})\x1b[0m`
      );
    } else {
      console.log(
        `\x1b[91m  [✗] #${i + 1} Geçersiz token (${maskToken(entry.token)})\x1b[0m`
      );
    }
    await sleep(150);
  }

  if (validAccounts.length === 0) {
    console.log("\n\x1b[91m  [!] Geçerli token bulunamadı!\x1b[0m");
    await ask("\n  Çıkmak için Enter'a bas...");
    rl.close();
    return;
  }

  const channelCache = new Map();
  const assignments = [];

  if (inputData.fromConfig) {
    console.log("\n\x1b[93m  [*] config.js kanal eşleşmeleri kontrol ediliyor...\x1b[0m\n");
    for (let i = 0; i < validAccounts.length; i++) {
      const acc = validAccounts[i];
      let channelId = acc.presetChannelId;
      let target = null;

      if (channelId && /^\d+$/.test(channelId)) {
        target = await resolveChannelTarget(
          acc,
          validAccounts,
          channelId,
          channelCache,
          acc.presetGuildId
        );
      } else if (channelId) {
        console.log(
          `\x1b[91m  [!] ${acc.username} için config.js kanal ID geçersiz (${channelId}).\x1b[0m`
        );
      }

      while (!target && !rlClosed) {
        channelId = (
          await ask(
            `\x1b[96m  [>] #${i + 1}/${validAccounts.length} (${acc.username}) Kanal ID: \x1b[0m`
          )
        ).trim();
        if (!channelId || !/^\d+$/.test(channelId)) {
          if (rlClosed) break;
          console.log(
            "\x1b[91m  [!] Geçersiz kanal ID! Sadece rakam olmalıdır.\x1b[0m"
          );
          continue;
        }
        target = await resolveChannelTarget(
          acc,
          validAccounts,
          channelId,
          channelCache,
          acc.presetGuildId
        );
      }

      if (target) {
        assignments.push({ acc, ...target });
      }
    }
  } else {
    // ── Kanal ID Girişi ──
    console.log();
    console.log("\x1b[97m  ┌─────────────────────────────────────┐");
    console.log("  │       HEDEF KANAL ID GİRİŞİ         │");
    console.log("  └─────────────────────────────────────┘\x1b[0m");
    console.log();
    console.log("  \x1b[96m[1]\x1b[0m Her token için ayrı Kanal ID gir");
    console.log("  \x1b[96m[2]\x1b[0m Tüm tokenler için tek Kanal ID gir");
    console.log();

    const channelMode =
      (await ask("\x1b[96m  [>] Seçiminiz (1/2) [1]: \x1b[0m")).trim() || "1";

    if (channelMode === "2") {
      while (true) {
        if (rlClosed) break;
        const channelId = (await ask("\x1b[96m  [>] Kanal ID: \x1b[0m")).trim();
        if (!channelId || !/^\d+$/.test(channelId)) {
          if (rlClosed) break;
          console.log(
            "\x1b[91m  [!] Geçersiz kanal ID! Sadece rakam olmalıdır.\x1b[0m"
          );
          continue;
        }

        console.log(`\n\x1b[93m  [*] Kanal bilgisi alınıyor...\x1b[0m`);
        const target = await resolveChannelTarget(
          validAccounts[0],
          validAccounts,
          channelId,
          channelCache
        );
        if (!target) {
          if (rlClosed) break;
          console.log("\x1b[93m  [!] Lütfen geçerli bir Kanal ID girin.\x1b[0m");
          continue;
        }

        for (const acc of validAccounts) {
          assignments.push({ acc, ...target });
        }
        break;
      }
    } else {
      console.log(
        `\n  \x1b[93m[*] ${validAccounts.length} geçerli token için sırayla Kanal ID girin.\x1b[0m\n`
      );

      for (let i = 0; i < validAccounts.length; i++) {
        const acc = validAccounts[i];
        while (true) {
          if (rlClosed) break;
          const channelId = (
            await ask(
              `\x1b[96m  [>] #${i + 1}/${validAccounts.length} (${acc.username}) Kanal ID: \x1b[0m`
            )
          ).trim();

          if (!channelId || !/^\d+$/.test(channelId)) {
            if (rlClosed) break;
            console.log(
              "\x1b[91m  [!] Geçersiz kanal ID! Sadece rakam olmalıdır.\x1b[0m"
            );
            continue;
          }

          const target = await resolveChannelTarget(
            acc,
            validAccounts,
            channelId,
            channelCache
          );
          if (!target) {
            if (rlClosed) break;
            console.log(
              `\x1b[93m  [!] ${acc.username} için tekrar Kanal ID girin.\x1b[0m`
            );
            continue;
          }

          assignments.push({ acc, ...target });
          break;
        }
        if (rlClosed) break;
      }
    }
  }

  if (assignments.length === 0) {
    console.log("\x1b[91m  [!] Kanal ataması yapılmadı, çıkılıyor.\x1b[0m");
    await ask("\n  Çıkmak için Enter'a bas...");
    rl.close();
    return;
  }

  // ── Ses Ayarları ──
  let selfMute;
  let selfDeaf;
  if (inputData.fromConfig) {
    selfMute = inputData.selfMute;
    selfDeaf = inputData.selfDeaf;
  } else {
    console.log();
    const muteAns = (
      await ask("\x1b[96m  [?] Mikrofon kapalı (Mute) olsun mu? (E/h): \x1b[0m")
    )
      .trim()
      .toLowerCase();
    const deafAns = (
      await ask("\x1b[96m  [?] Kulaklık kapalı (Deaf) olsun mu? (E/h): \x1b[0m")
    )
      .trim()
      .toLowerCase();

    selfMute = muteAns !== "h";
    selfDeaf = deafAns !== "h";
  }

  // readline kapatılır ki Ctrl+C doğrudan process SIGINT olarak yakalansın
  rl.close();

  console.log(
    `\n\x1b[93m  [*] ${assignments.length} hesap kanallara bağlanıyor...\x1b[0m\n`
  );

  const clients = assignments.map(
    ({ acc, guildId, channelId, channelName }) =>
      new VoiceClient(acc, guildId, channelId, channelName, selfMute, selfDeaf)
  );

  let exiting = false;
  const shutdown = async () => {
    if (exiting) return;
    exiting = true;
    console.log(
      "\n\x1b[93m  [*] Tüm hesaplar kanaldan çıkarılıyor ve kapatılıyor...\x1b[0m"
    );
    for (const client of clients) {
      client.stop();
    }
    await sleep(500);
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  for (const client of clients) {
    client.start();
    await sleep(400);
  }

  console.log(
    "\x1b[96m  [*] Hesaplar kanalda aktif tutuluyor. Çıkmak için Ctrl+C basın.\x1b[0m\n"
  );

  // Süreci canlı tut
  setInterval(() => {}, 60000);
}

main().catch((err) => {
  console.error("\x1b[91m  [!] Beklenmeyen hata:\x1b[0m", err.message);
  process.exit(1);
});
