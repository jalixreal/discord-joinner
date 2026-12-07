import asyncio
import json
import os
import random
import re
import subprocess
import sys
import aiohttp

# ─────────────────────────────────────────────
#   OPİFEX JOİNNER - Çoklu Token Ses Kanalı Bağlayıcı
# ─────────────────────────────────────────────

DISCORD_API = "https://discord.com/api/v9"
GATEWAY_URL = "wss://gateway.discord.gg/?v=9&encoding=json"
USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
FATAL_CLOSE_CODES = {4004, 4010, 4011, 4012, 4013, 4014}


def enable_windows_ansi():
    if os.name == "nt":
        os.system("")


def clear():
    os.system("cls" if os.name == "nt" else "clear")


def mask_token(token: str) -> str:
    if len(token) <= 10:
        return "******"
    return f"{token[:4]}...{token[-6:]}"


def banner():
    clear()
    print("\033[95m")
    print("  ╔════════════════════════════════════════════════════╗")
    print("  ║                                                    ║")
    print("  ║     ██████╗ ██████╗ ██╗███████╗███████╗██╗  ██╗    ║")
    print("  ║    ██╔═══██╗██╔══██╗██║██╔════╝██╔════╝╚██╗██╔╝    ║")
    print("  ║    ██║   ██║██████╔╝██║█████╗  █████╗   ╚███╔╝     ║")
    print("  ║    ██║   ██║██╔═══╝ ██║██╔══╝  ██╔══╝   ██╔██╗     ║")
    print("  ║    ╚██████╔╝██║     ██║██║     ███████╗██╔╝ ██╗    ║")
    print("  ║     ╚═════╝ ╚═╝     ╚═╝╚═╝     ╚══════╝╚═╝  ╚═╝    ║")
    print("  ║                                                    ║")
    print("  ║                   J O I N N E R                    ║")
    print("  ║            Çoklu Token Kanal Bağlayıcı             ║")
    print("  ║                                                    ║")
    print("  ╚════════════════════════════════════════════════════╝")
    print("\033[0m")
    print()


def get_headers(token: str) -> dict:
    return {
        "Authorization": token,
        "Content-Type": "application/json",
        "User-Agent": USER_AGENT,
    }


def parse_tokens_from_text(text: str) -> list[str]:
    seen = set()
    result = []
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        for part in line.replace(",", " ").split():
            cleaned = part.strip().strip('"').strip("'")
            if cleaned and cleaned not in seen:
                seen.add(cleaned)
                result.append(cleaned)
    return result


def load_config_js() -> dict | None:
    base_dir = os.path.dirname(os.path.abspath(__file__))
    config_path = os.path.join(base_dir, "config.js")
    if not os.path.isfile(config_path):
        return None

    try:
        proc = subprocess.run(
            ["node", "-e", "console.log(JSON.stringify(require(process.argv[1])))", config_path],
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=5,
        )
        if proc.returncode == 0 and proc.stdout.strip():
            data = json.loads(proc.stdout)
            return data if isinstance(data, dict) else None
    except Exception:
        pass

    # Fallback: basit JS yorum temizleyip JSON benzeri alanları oku
    try:
        with open(config_path, "r", encoding="utf-8") as f:
            raw = f.read()
        no_comments = re.sub(r"//.*", "", raw)
        no_comments = re.sub(r"/\*[\s\S]*?\*/", "", no_comments)
        body = re.sub(r".*?module\.exports\s*=\s*", "", no_comments, flags=re.DOTALL)
        body = re.sub(r";\s*$", "", body.strip())
        body = re.sub(r"([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:", r'\1"\2":', body)
        body = re.sub(r",(\s*[}\]])", r"\1", body)
        data = json.loads(body)
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def normalize_config_entries(cfg: dict | None) -> list[dict]:
    if not cfg or not isinstance(cfg.get("accounts"), list):
        return []

    default_channel_id = str(cfg.get("defaultChannelId") or "").strip()
    seen = set()
    entries = []

    for item in cfg["accounts"]:
        token = ""
        channel_id = ""
        guild_id = ""

        if isinstance(item, str):
            token = item.strip()
            channel_id = default_channel_id
        elif isinstance(item, dict):
            token = str(item.get("token") or "").strip()
            channel_id = str(item.get("channelId") or default_channel_id or "").strip()
            guild_id = str(item.get("guildId") or "").strip()

        if not token or token.upper().startswith("BURAYA_") or token in seen:
            continue
        if channel_id.upper().startswith("BURAYA_"):
            channel_id = ""
        seen.add(token)
        entries.append(
            {
                "token": token,
                "channel_id": channel_id,
                "guild_id": guild_id,
            }
        )

    return entries


def collect_input() -> dict:
    cfg = load_config_js()
    cfg_entries = normalize_config_entries(cfg)

    if cfg_entries:
        print(
            f"\033[92m  [✓] config.js yüklendi ({len(cfg_entries)} hesap). "
            f"Doğrudan bağlanılıyor...\033[0m"
        )
        return {
            "entries": cfg_entries,
            "from_config": True,
            "self_mute": cfg.get("selfMute") is not False,
            "self_deaf": cfg.get("selfDeaf") is not False,
        }

    print("\033[97m  ┌─────────────────────────────────────┐")
    print("  │       ÇOKLU TOKEN GİRİŞİ            │")
    print("  └─────────────────────────────────────┘\033[0m")
    print()
    print("  \033[96m[1]\033[0m Terminalden tek tek gir (adet belirterek veya sınırsız)")
    print("  \033[96m[2]\033[0m Dosyadan oku (tokens.txt)")
    print()

    choice = input("\033[96m  [>] Seçiminiz (1/2) [1]: \033[0m").strip() or "1"

    if choice == "2":
        base_dir = os.path.dirname(os.path.abspath(__file__))
        default_path = os.path.join(base_dir, "tokens.txt")
        input_path = input("\033[96m  [>] Dosya yolu [tokens.txt]: \033[0m").strip()
        if input_path:
            target_path = (
                input_path
                if os.path.isabs(input_path)
                else os.path.join(base_dir, input_path)
            )
        else:
            target_path = default_path

        if not os.path.isfile(target_path):
            print(f"\033[91m  [!] Dosya bulunamadı: {target_path}\033[0m")
            return {"entries": [], "from_config": False}

        with open(target_path, "r", encoding="utf-8") as f:
            tokens = parse_tokens_from_text(f.read())
        return {
            "entries": [
                {"token": t, "channel_id": "", "guild_id": ""} for t in tokens
            ],
            "from_config": False,
        }

    target_count = None
    while True:
        count_raw = input(
            "\033[96m  [>] Kaç adet token gireceksiniz? (sınırsız için Enter): \033[0m"
        ).strip()
        if not count_raw:
            break
        if count_raw.isdigit() and int(count_raw) > 0:
            target_count = int(count_raw)
            break
        print(
            "\033[91m  [!] Lütfen 0'dan büyük bir sayı girin veya sınırsız giriş için Enter'a basın.\033[0m"
        )

    if target_count is not None:
        print(
            f'\n  \033[93m[*] {target_count} adet tokeni tek tek girin (iptal için "iptal" yazın).\033[0m\n'
        )
    else:
        print(
            "\n  \033[93m[*] Tokenleri tek tek girin (bitirmek için boş satırda Enter'a basın).\033[0m\n"
        )

    collected = []
    seen = set()

    while target_count is None or len(collected) < target_count:
        label = (
            f"Token #{len(collected) + 1}/{target_count}"
            if target_count is not None
            else f"Token #{len(collected) + 1}"
        )
        try:
            line = input(f"\033[96m  [>] {label}: \033[0m").strip()
        except EOFError:
            break

        if not line:
            if target_count is None:
                break
            print(
                '\033[93m  [!] Token boş olamaz. Devam etmek için token girin veya "iptal" yazın.\033[0m'
            )
            continue

        if line.lower() == "iptal":
            break

        for part in line.replace(",", " ").split():
            cleaned = part.strip().strip('"').strip("'")
            if not cleaned:
                continue
            if cleaned in seen:
                print("\033[93m  [!] Bu token zaten girildi, atlandı.\033[0m")
                continue
            seen.add(cleaned)
            collected.append(cleaned)
            if target_count is not None and len(collected) >= target_count:
                break

    return {
        "entries": [
            {"token": t, "channel_id": "", "guild_id": ""} for t in collected
        ],
        "from_config": False,
    }


async def validate_token(session: aiohttp.ClientSession, token: str):
    try:
        async with session.get(
            f"{DISCORD_API}/users/@me", headers=get_headers(token)
        ) as resp:
            if resp.status == 200:
                return await resp.json()
    except Exception:
        return None
    return None


async def fetch_channel_info(
    session: aiohttp.ClientSession, valid_accounts: list[dict], channel_id: str
):
    for acc in valid_accounts:
        try:
            async with session.get(
                f"{DISCORD_API}/channels/{channel_id}",
                headers=get_headers(acc["token"]),
            ) as resp:
                if resp.status == 200:
                    return await resp.json()
        except Exception:
            continue
    return None


class VoiceClient:
    def __init__(
        self,
        session: aiohttp.ClientSession,
        account: dict,
        guild_id: str | None,
        channel_id: str,
        channel_name: str,
        self_mute: bool,
        self_deaf: bool,
    ):
        self.session = session
        self.account = account
        self.guild_id = guild_id
        self.channel_id = channel_id
        self.channel_name = channel_name or channel_id
        self.self_mute = self_mute
        self.self_deaf = self_deaf
        self.ws: aiohttp.ClientWebSocketResponse | None = None
        self.heartbeat_task: asyncio.Task | None = None
        self.last_seq = None
        self.stopped = False
        self.connected_to_voice = False

    def label(self) -> str:
        return self.account["username"]

    async def send_payload(self, op: int, d):
        if self.ws and not self.ws.closed:
            await self.ws.send_json({"op": op, "d": d})

    async def send_voice_state(self, target_channel_id: str | None):
        await self.send_payload(
            4,
            {
                "guild_id": self.guild_id,
                "channel_id": target_channel_id,
                "self_mute": self.self_mute,
                "self_deaf": self.self_deaf,
                "self_video": False,
            },
        )

    async def heartbeat_loop(self, interval_ms: int):
        interval = max(interval_ms / 1000.0, 5.0)
        await asyncio.sleep(interval * random.uniform(0.1, 0.5))
        while not self.stopped and self.ws and not self.ws.closed:
            try:
                await self.send_payload(1, self.last_seq)
            except Exception:
                break
            await asyncio.sleep(interval)

    async def rejoin_after_delay(self):
        await asyncio.sleep(3)
        if not self.stopped and self.ws and not self.ws.closed:
            await self.send_voice_state(self.channel_id)

    async def run(self):
        while not self.stopped:
            self.connected_to_voice = False
            try:
                async with self.session.ws_connect(GATEWAY_URL) as ws:
                    self.ws = ws
                    async for msg in ws:
                        if self.stopped:
                            break
                        if msg.type != aiohttp.WSMsgType.TEXT:
                            if msg.type in (
                                aiohttp.WSMsgType.CLOSE,
                                aiohttp.WSMsgType.CLOSED,
                                aiohttp.WSMsgType.ERROR,
                            ):
                                break
                            continue

                        try:
                            payload = json.loads(msg.data)
                        except json.JSONDecodeError:
                            continue

                        if payload.get("s") is not None:
                            self.last_seq = payload["s"]

                        op = payload.get("op")
                        d = payload.get("d")
                        t = payload.get("t")

                        if op == 10:
                            interval = (d or {}).get("heartbeat_interval", 41250)
                            if self.heartbeat_task:
                                self.heartbeat_task.cancel()
                            self.heartbeat_task = asyncio.create_task(
                                self.heartbeat_loop(interval)
                            )
                            await self.send_payload(
                                2,
                                {
                                    "token": self.account["token"],
                                    "properties": {
                                        "os": "Windows",
                                        "browser": "Chrome",
                                        "device": "",
                                    },
                                    "compress": False,
                                },
                            )
                        elif op == 1:
                            await self.send_payload(1, self.last_seq)
                        elif op == 0:
                            if t == "READY":
                                await self.send_voice_state(self.channel_id)
                            elif (
                                t == "VOICE_STATE_UPDATE"
                                and isinstance(d, dict)
                                and d.get("user_id") == self.account["id"]
                            ):
                                if d.get("channel_id") == self.channel_id:
                                    if not self.connected_to_voice:
                                        self.connected_to_voice = True
                                        mute_txt = "Açık" if self.self_mute else "Kapalı"
                                        deaf_txt = "Açık" if self.self_deaf else "Kapalı"
                                        print(
                                            f"\033[92m  [✓] {self.label()} -> #{self.channel_name} ({self.channel_id}) "
                                            f"kanalına bağlandı! (Mute: {mute_txt}, Deaf: {deaf_txt})\033[0m"
                                        )
                                elif not self.stopped:
                                    self.connected_to_voice = False
                                    print(
                                        f"\033[93m  [!] {self.label()} kanaldan ayrıldı/taşındı, "
                                        f"3s içinde tekrar giriliyor...\033[0m"
                                    )
                                    asyncio.create_task(self.rejoin_after_delay())
                        elif op in (7, 9):
                            print(
                                f"\033[93m  [!] {self.label()} oturum yenileniyor (op:{op})...\033[0m"
                            )
                            await ws.close(code=4000)
                            break

                    close_code = ws.close_code
            except asyncio.CancelledError:
                raise
            except Exception:
                close_code = None
            finally:
                if self.heartbeat_task:
                    self.heartbeat_task.cancel()
                    self.heartbeat_task = None
                self.ws = None
                self.connected_to_voice = False

            if self.stopped:
                break

            if close_code in FATAL_CLOSE_CODES:
                print(
                    f"\033[91m  [✗] {self.label()} bağlantısı reddedildi (Kod: {close_code}).\033[0m"
                )
                self.stopped = True
                break

            print(
                f"\033[93m  [!] {self.label()} bağlantısı koptu (Kod: {close_code}), "
                f"5s sonra yeniden bağlanılacak...\033[0m"
            )
            await asyncio.sleep(5)

    async def stop(self):
        self.stopped = True
        if self.heartbeat_task:
            self.heartbeat_task.cancel()
            self.heartbeat_task = None
        if self.ws and not self.ws.closed:
            try:
                await self.send_voice_state(None)
            except Exception:
                pass
            try:
                await self.ws.close(code=1000)
            except Exception:
                pass


async def resolve_channel_target(
    session: aiohttp.ClientSession,
    preferred_account: dict | None,
    valid_accounts: list[dict],
    channel_id: str,
    channel_cache: dict[str, dict],
    preset_guild_id: str = "",
) -> dict | None:
    if channel_id in channel_cache:
        return channel_cache[channel_id]

    ordered = (
        [preferred_account, *[a for a in valid_accounts if a is not preferred_account]]
        if preferred_account
        else valid_accounts
    )

    channel_info = await fetch_channel_info(session, ordered, channel_id)
    guild_id = preset_guild_id if preset_guild_id and preset_guild_id.isdigit() else None
    channel_name = channel_id

    if channel_info:
        guild_id = channel_info.get("guild_id") or guild_id
        channel_name = channel_info.get("name") or channel_id
        ch_type = channel_info.get("type")
        print(
            f"\033[92m  [✓] Kanal bulundu: #{channel_name} "
            f"(Tür: {ch_type}, Sunucu: {guild_id or 'DM/Grup'})\033[0m"
        )
        if ch_type not in (2, 13):
            cont = (
                input(
                    f"\033[93m  [!] Bu kanal ses kanalı gibi görünmüyor (type: {ch_type}). "
                    f"Yine de denensin mi? (e/h): \033[0m"
                )
                .strip()
                .lower()
            )
            if cont != "e":
                return None
    elif not guild_id:
        print(
            "\033[93m  [!] Kanal bilgisi API üzerinden okunamadı "
            "(hesabın kanalı görme yetkisi olmayabilir).\033[0m"
        )
        manual_guild = input(
            "\033[96m  [>] Sunucu (Guild) ID girin (tekrar denemek için boş Enter): \033[0m"
        ).strip()
        if not manual_guild or not manual_guild.isdigit():
            return None
        guild_id = manual_guild

    resolved = {
        "guild_id": guild_id,
        "channel_id": channel_id,
        "channel_name": channel_name,
    }
    channel_cache[channel_id] = resolved
    return resolved


async def async_main():
    enable_windows_ansi()
    banner()

    input_data = collect_input()
    entries = input_data["entries"]
    if not entries:
        print("\033[91m  [!] Hiç token girilmedi!\033[0m")
        input("\n  Çıkmak için Enter'a bas...")
        return

    print(f"\n\033[93m  [*] {len(entries)} token doğrulanıyor...\033[0m\n")

    connector = aiohttp.TCPConnector(limit=0)
    async with aiohttp.ClientSession(connector=connector) as session:
        valid_accounts = []
        for idx, entry in enumerate(entries, start=1):
            user_info = await validate_token(session, entry["token"])
            if user_info:
                disc = user_info.get("discriminator")
                username = (
                    f"{user_info['username']}#{disc}"
                    if disc and disc != "0"
                    else user_info["username"]
                )
                valid_accounts.append(
                    {
                        "token": entry["token"],
                        "id": user_info["id"],
                        "username": username,
                        "preset_channel_id": entry["channel_id"],
                        "preset_guild_id": entry["guild_id"],
                    }
                )
                print(
                    f"\033[92m  [✓] #{idx} Giriş başarılı: {username} ({user_info['id']})\033[0m"
                )
            else:
                print(
                    f"\033[91m  [✗] #{idx} Geçersiz token ({mask_token(entry['token'])})\033[0m"
                )
            await asyncio.sleep(0.15)

        if not valid_accounts:
            print("\n\033[91m  [!] Geçerli token bulunamadı!\033[0m")
            input("\n  Çıkmak için Enter'a bas...")
            return

        channel_cache: dict[str, dict] = {}
        assignments: list[dict] = []

        if input_data["from_config"]:
            print("\n\033[93m  [*] config.js kanal eşleşmeleri kontrol ediliyor...\033[0m\n")
            for idx, acc in enumerate(valid_accounts, start=1):
                channel_id = acc["preset_channel_id"]
                target = None

                if channel_id and channel_id.isdigit():
                    target = await resolve_channel_target(
                        session,
                        acc,
                        valid_accounts,
                        channel_id,
                        channel_cache,
                        acc["preset_guild_id"],
                    )
                elif channel_id:
                    print(
                        f"\033[91m  [!] {acc['username']} için config.js kanal ID geçersiz ({channel_id}).\033[0m"
                    )

                while not target:
                    try:
                        channel_id = input(
                            f"\033[96m  [>] #{idx}/{len(valid_accounts)} ({acc['username']}) Kanal ID: \033[0m"
                        ).strip()
                    except EOFError:
                        channel_id = ""
                        break
                    if not channel_id or not channel_id.isdigit():
                        print(
                            "\033[91m  [!] Geçersiz kanal ID! Sadece rakam olmalıdır.\033[0m"
                        )
                        continue
                    target = await resolve_channel_target(
                        session,
                        acc,
                        valid_accounts,
                        channel_id,
                        channel_cache,
                        acc["preset_guild_id"],
                    )

                if target:
                    assignments.append({"acc": acc, **target})
        else:
            print()
            print("\033[97m  ┌─────────────────────────────────────┐")
            print("  │       HEDEF KANAL ID GİRİŞİ         │")
            print("  └─────────────────────────────────────┘\033[0m")
            print()
            print("  \033[96m[1]\033[0m Her token için ayrı Kanal ID gir")
            print("  \033[96m[2]\033[0m Tüm tokenler için tek Kanal ID gir")
            print()

            channel_mode = (
                input("\033[96m  [>] Seçiminiz (1/2) [1]: \033[0m").strip() or "1"
            )

            if channel_mode == "2":
                while True:
                    try:
                        channel_id = input("\033[96m  [>] Kanal ID: \033[0m").strip()
                    except EOFError:
                        break
                    if not channel_id or not channel_id.isdigit():
                        print("\033[91m  [!] Geçersiz kanal ID! Sadece rakam olmalıdır.\033[0m")
                        continue

                    print("\n\033[93m  [*] Kanal bilgisi alınıyor...\033[0m")
                    target = await resolve_channel_target(
                        session, valid_accounts[0], valid_accounts, channel_id, channel_cache
                    )
                    if not target:
                        print("\033[93m  [!] Lütfen geçerli bir Kanal ID girin.\033[0m")
                        continue

                    for acc in valid_accounts:
                        assignments.append({"acc": acc, **target})
                    break
            else:
                print(
                    f"\n  \033[93m[*] {len(valid_accounts)} geçerli token için sırayla Kanal ID girin.\033[0m\n"
                )
                for idx, acc in enumerate(valid_accounts, start=1):
                    while True:
                        try:
                            channel_id = input(
                                f"\033[96m  [>] #{idx}/{len(valid_accounts)} ({acc['username']}) Kanal ID: \033[0m"
                            ).strip()
                        except EOFError:
                            channel_id = ""
                            break
                        if not channel_id or not channel_id.isdigit():
                            print(
                                "\033[91m  [!] Geçersiz kanal ID! Sadece rakam olmalıdır.\033[0m"
                            )
                            continue

                        target = await resolve_channel_target(
                            session, acc, valid_accounts, channel_id, channel_cache
                        )
                        if not target:
                            print(
                                f"\033[93m  [!] {acc['username']} için tekrar Kanal ID girin.\033[0m"
                            )
                            continue

                        assignments.append({"acc": acc, **target})
                        break
                    if not channel_id:
                        break

        if not assignments:
            print("\033[91m  [!] Kanal ataması yapılmadı, çıkılıyor.\033[0m")
            input("\n  Çıkmak için Enter'a bas...")
            return

        if input_data["from_config"]:
            self_mute = input_data["self_mute"]
            self_deaf = input_data["self_deaf"]
        else:
            print()
            mute_ans = (
                input("\033[96m  [?] Mikrofon kapalı (Mute) olsun mu? (E/h): \033[0m")
                .strip()
                .lower()
            )
            deaf_ans = (
                input("\033[96m  [?] Kulaklık kapalı (Deaf) olsun mu? (E/h): \033[0m")
                .strip()
                .lower()
            )

            self_mute = mute_ans != "h"
            self_deaf = deaf_ans != "h"

        print(
            f"\n\033[93m  [*] {len(assignments)} hesap kanallara bağlanıyor...\033[0m\n"
        )

        clients = [
            VoiceClient(
                session,
                item["acc"],
                item["guild_id"],
                item["channel_id"],
                item["channel_name"],
                self_mute,
                self_deaf,
            )
            for item in assignments
        ]

        tasks = []
        for client in clients:
            tasks.append(asyncio.create_task(client.run()))
            await asyncio.sleep(0.4)

        print(
            "\033[96m  [*] Hesaplar kanalda aktif tutuluyor. Çıkmak için Ctrl+C basın.\033[0m\n"
        )

        try:
            await asyncio.gather(*tasks)
        except asyncio.CancelledError:
            pass
        finally:
            print(
                "\n\033[93m  [*] Tüm hesaplar kanaldan çıkarılıyor ve kapatılıyor...\033[0m"
            )
            await asyncio.gather(*(c.stop() for c in clients), return_exceptions=True)
            for t in tasks:
                if not t.done():
                    t.cancel()
            await asyncio.sleep(0.3)


def main():
    try:
        asyncio.run(async_main())
    except KeyboardInterrupt:
        pass
    except Exception as err:
        print(f"\033[91m  [!] Beklenmeyen hata: {err}\033[0m")
        sys.exit(1)


if __name__ == "__main__":
    main()
