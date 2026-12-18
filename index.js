const CARD_COUNTS = {
  rooster: 18,
  hen: 18,
  nest: 12,
  fox: 7,
  trap: 3,
  snake: 2,
};
const CARD_LABELS = {
  rooster: "خروس",
  hen: "مرغ",
  nest: "لانه",
  fox: "روباه",
  trap: "تله",
  snake: "مار",
};
const ANIMAL_CARDS = ["rooster", "hen", "fox", "snake"];

function buildDeck() {
  const deck = [];
  for (const [type, count] of Object.entries(CARD_COUNTS)) {
    for (let i = 0; i < count; i++) deck.push(type);
  }
  return deck;
}

function shuffle(cards, random = Math.random) {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function createRoomState(code) {
  return {
    code,
    phase: "lobby",
    hostSeat: 0,
    players: [],
    drawPile: [],
    discardPile: [],
    centerEggs: 18,
    turnSeat: 0,
    pendingDefense: null,
    pendingTrap: null,
    winnerSeat: null,
    chat: [],
    lastAction: "",
  };
}

function cleanName(name) {
  const clean = String(name || "").trim().replace(/\s+/g, " ").slice(0, 24);
  if (!clean) throw new Error("نام را وارد کنید");
  return clean;
}

function addPlayer(game, name) {
  if (game.phase !== "lobby") throw new Error("بازی شروع شده است و بازیکن تازه نمی‌تواند وارد شود");
  if (game.players.length >= 6) throw new Error("اتاق پر است؛ حداکثر شش بازیکن");
  const clean = cleanName(name);
  if (game.players.some((p) => p.name.toLocaleLowerCase("fa") === clean.toLocaleLowerCase("fa"))) {
    throw new Error("این نام در اتاق هست");
  }
  const player = { seat: game.players.length, name: clean, hand: [], eggs: 0, chicks: 0 };
  game.players.push(player);
  return player;
}

function startGame(game, random = Math.random) {
  if (game.phase !== "lobby") throw new Error("بازی قبلاً شروع شده است");
  if (game.players.length < 2 || game.players.length > 6) throw new Error("برای شروع، دو تا شش بازیکن لازم است");
  const deck = shuffle(buildDeck(), random);
  for (const player of game.players) {
    player.hand = deck.splice(0, 4);
    player.eggs = 0;
    player.chicks = 0;
  }
  game.drawPile = deck;
  game.discardPile = [];
  game.centerEggs = 18;
  game.turnSeat = game.hostSeat;
  game.pendingDefense = null;
  game.pendingTrap = null;
  game.winnerSeat = null;
  game.phase = "playing";
  game.lastAction = `بازی شروع شد؛ نوبت ${game.players[game.turnSeat].name} است.`;
  return game;
}

function rematch(game, random = Math.random) {
  if (game.phase !== "finished") throw new Error("بازی هنوز تمام نشده است");
  game.phase = "lobby";
  return startGame(game, random);
}

function playerAt(game, seat) {
  const player = game.players[seat];
  if (!player) throw new Error("بازیکن پیدا نشد");
  return player;
}
function count(player, type) {
  return player.hand.filter((card) => card === type).length;
}
function requireCards(player, requirements) {
  for (const [type, needed] of Object.entries(requirements)) {
    if (count(player, type) < needed) throw new Error(`کارت ${CARD_LABELS[type]} کافی ندارید`);
  }
}
function discardCards(game, player, requirements) {
  requireCards(player, requirements);
  for (const [type, needed] of Object.entries(requirements)) {
    for (let i = 0; i < needed; i++) {
      player.hand.splice(player.hand.indexOf(type), 1);
      game.discardPile.push(type);
    }
  }
}
function drawUp(game, player, random = Math.random) {
  while (player.hand.length < 4) {
    if (!game.drawPile.length) {
      if (!game.discardPile.length) break;
      game.drawPile = shuffle(game.discardPile, random);
      game.discardPile = [];
    }
    player.hand.push(game.drawPile.pop());
  }
}
function advanceTurn(game) {
  game.turnSeat = (game.turnSeat + 1) % game.players.length;
}
function finishTurn(game, player, random) {
  drawUp(game, player, random);
  advanceTurn(game);
}
function requireTurn(game, seat) {
  if (game.phase !== "playing") throw new Error("بازی در جریان نیست");
  if (game.pendingDefense) throw new Error("منتظر تصمیم مدافع در برابر روباه هستیم");
  if (game.pendingTrap) throw new Error("ابتدا کارت تله را کامل کنید");
  if (game.turnSeat !== seat) throw new Error("نوبت شما نیست");
}
function targetPlayer(game, seat, targetSeat) {
  if (!Number.isInteger(targetSeat) || targetSeat === seat) throw new Error("بازیکن هدف را انتخاب کنید");
  return playerAt(game, targetSeat);
}

function act(game, seat, action, random = Math.random) {
  requireTurn(game, seat);
  const player = playerAt(game, seat);
  const type = action?.type;

  if (type === "layEgg") {
    if (game.centerEggs < 1) throw new Error("در وسط زمین تخم‌مرغی نمانده است");
    discardCards(game, player, { rooster: 1, hen: 1, nest: 1 });
    game.centerEggs -= 1;
    player.eggs += 1;
    game.lastAction = `${player.name} تخم‌مرغ گذاشت.`;
    finishTurn(game, player, random);
  } else if (type === "hatch") {
    if (player.eggs < 1) throw new Error("تخم‌مرغی برای جوجه شدن ندارید");
    discardCards(game, player, { hen: 2 });
    player.eggs -= 1;
    player.chicks += 1;
    game.lastAction = `${player.name} یک جوجه آورد.`;
    if (player.chicks >= 3) {
      game.phase = "finished";
      game.winnerSeat = seat;
      drawUp(game, player, random);
    } else {
      finishTurn(game, player, random);
    }
  } else if (type === "fox") {
    const target = targetPlayer(game, seat, action.targetSeat);
    if (target.eggs < 1) throw new Error("این بازیکن تخم‌مرغ ندارد؛ جوجه را نمی‌شود دزدید");
    discardCards(game, player, { fox: 1 });
    game.pendingDefense = { attackerSeat: seat, defenderSeat: target.seat };
    game.lastAction = `${player.name} با روباه به ${target.name} حمله کرد.`;
  } else if (type === "trap") {
    const target = targetPlayer(game, seat, action.targetSeat);
    discardCards(game, player, { trap: 1 });
    game.pendingTrap = { playerSeat: seat, targetSeat: target.seat };
    game.lastAction = `${player.name} برای ${target.name} تله گذاشت.`;
  } else if (type === "snake") {
    const target = targetPlayer(game, seat, action.targetSeat);
    const amount = action.amount;
    if (![1, 2].includes(amount)) throw new Error("یک یا دو تخم‌مرغ را انتخاب کنید");
    if (target.eggs < amount) throw new Error("این بازیکن آن‌قدر تخم‌مرغ ندارد");
    discardCards(game, player, { snake: 1 });
    target.eggs -= amount;
    game.centerEggs += amount;
    game.lastAction = `${player.name} با مار ${amount} تخم‌مرغ ${target.name} را شکست.`;
    finishTurn(game, player, random);
  } else if (type === "pass") {
    const card = action.card;
    if (!CARD_COUNTS[card]) throw new Error("کارتی برای باطل کردن انتخاب کنید");
    discardCards(game, player, { [card]: 1 });
    game.lastAction = `${player.name} یک کارت ${CARD_LABELS[card]} باطل کرد و کارت تازه کشید.`;
    finishTurn(game, player, random);
  } else {
    throw new Error("حرکت ناشناخته است");
  }
  return game;
}

function defendFox(game, seat, block, random = Math.random) {
  if (game.phase !== "playing" || !game.pendingDefense) throw new Error("حملهٔ روباهی در جریان نیست");
  const { attackerSeat, defenderSeat } = game.pendingDefense;
  if (seat !== defenderSeat) throw new Error("فقط بازیکن مورد حمله می‌تواند تصمیم بگیرد");
  const attacker = playerAt(game, attackerSeat);
  const defender = playerAt(game, defenderSeat);
  if (block) {
    discardCards(game, defender, { rooster: 2 });
    game.lastAction = `${defender.name} با دو خروس جلوی روباه را گرفت.`;
    drawUp(game, defender, random);
  } else {
    if (defender.eggs < 1) throw new Error("تخم‌مرغی برای دزدیده شدن نمانده است");
    defender.eggs -= 1;
    attacker.eggs += 1;
    game.lastAction = `روباه ${attacker.name} یک تخم‌مرغ از ${defender.name} دزدید.`;
  }
  game.pendingDefense = null;
  finishTurn(game, attacker, random);
  return game;
}

function chooseTrapCard(game, seat, card, random = Math.random) {
  if (game.phase !== "playing" || !game.pendingTrap) throw new Error("تله‌ای در جریان نیست");
  const { playerSeat, targetSeat } = game.pendingTrap;
  if (seat !== playerSeat) throw new Error("فقط بازیکن تله‌گذار می‌تواند کارت را انتخاب کند");
  if (!ANIMAL_CARDS.includes(card)) throw new Error("فقط کارت حیوانی را می‌شود باطل کرد");
  const player = playerAt(game, playerSeat);
  const target = playerAt(game, targetSeat);
  discardCards(game, target, { [card]: 1 });
  game.lastAction = `${player.name} با تله یک کارت ${CARD_LABELS[card]} از ${target.name} باطل کرد.`;
  game.pendingTrap = null;
  drawUp(game, target, random);
  finishTurn(game, player, random);
  return game;
}

function addChatMessage(game, seat, text) {
  const player = playerAt(game, seat);
  const clean = String(text || "").trim().replace(/\s+/g, " ").slice(0, 500);
  if (!clean) throw new Error("پیام خالی است");
  game.chat.push({ seat, name: player.name, text: clean, at: Date.now() });
  game.chat = game.chat.slice(-100);
  return game.chat.at(-1);
}

function publicState(game, seat, connectedSeats = []) {
  const connected = new Set(connectedSeats);
  const me = game.players[seat] || null;
  let pendingTrap = null;
  if (game.pendingTrap) {
    pendingTrap = {
      playerSeat: game.pendingTrap.playerSeat,
      targetSeat: game.pendingTrap.targetSeat,
      targetHand: seat === game.pendingTrap.playerSeat
        ? [...game.players[game.pendingTrap.targetSeat].hand]
        : null,
    };
  }
  return {
    code: game.code,
    phase: game.phase,
    hostSeat: game.hostSeat,
    turnSeat: game.turnSeat,
    centerEggs: game.centerEggs,
    drawCount: game.drawPile.length,
    discardCount: game.discardPile.length,
    winnerSeat: game.winnerSeat,
    lastAction: game.lastAction,
    pendingDefense: game.pendingDefense ? { ...game.pendingDefense } : null,
    pendingTrap,
    chat: game.chat.slice(-100),
    you: me ? { seat: me.seat, name: me.name, hand: [...me.hand], eggs: me.eggs, chicks: me.chicks } : null,
    players: game.players.map((p) => ({
      seat: p.seat,
      name: p.name,
      eggs: p.eggs,
      chicks: p.chicks,
      handCount: p.hand.length,
      connected: connected.has(p.seat),
      isHost: p.seat === game.hostSeat,
      isTurn: game.phase === "playing" && p.seat === game.turnSeat,
    })),
  };
}


const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function secureRandom() {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] / 4294967296;
}
function randomCode(length = 6) {
  const values = new Uint8Array(length);
  crypto.getRandomValues(values);
  return [...values].map((v) => CODE_ALPHABET[v % CODE_ALPHABET.length]).join("");
}
function randomToken() {
  const values = new Uint8Array(32);
  crypto.getRandomValues(values);
  return btoa(String.fromCharCode(...values)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
async function hashToken(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(token)));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function json(data, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}
async function readJson(request) {
  const text = await request.text();
  if (text.length > 4096) throw new Error("درخواست بیش از حد بزرگ است");
  return text ? JSON.parse(text) : {};
}

export class GameRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.record = null;
  }
  async load() {
    if (!this.record) this.record = await this.ctx.storage.get("record");
    return this.record;
  }
  async save() {
    await this.ctx.storage.put("record", this.record);
  }
  connectedSeats() {
    const seats = [];
    for (const socket of this.ctx.getWebSockets()) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      const a = socket.deserializeAttachment();
      if (a?.authed && Number.isInteger(a.seat)) seats.push(a.seat);
    }
    return [...new Set(seats)];
  }
  stateFor(seat) {
    return publicState(this.record.game, seat, this.connectedSeats());
  }
  broadcast() {
    if (!this.record) return;
    for (const socket of this.ctx.getWebSockets()) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      const a = socket.deserializeAttachment();
      if (!a?.authed) continue;
      try {
        socket.send(JSON.stringify({ type: "state", state: this.stateFor(a.seat) }));
      } catch {}
    }
  }
  async issueToken(seat) {
    const token = randomToken();
    this.record.tokenHashes[seat] = await hashToken(token);
    await this.save();
    return token;
  }
  async fetch(request) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/init" && request.method === "POST") return await this.init(request);
      if (url.pathname === "/join" && request.method === "POST") return await this.join(request);
      if (url.pathname === "/ws") return await this.websocket(request);
      return json({ error: "یافت نشد" }, 404);
    } catch (error) {
      return json({ error: error?.message || "خطای سرور" }, 400);
    }
  }
  async init(request) {
    if (await this.load()) return json({ error: "این کد قبلاً ساخته شده است", collision: true }, 409);
    const body = await readJson(request);
    const code = String(body.code || "").toUpperCase();
    const game = createRoomState(code);
    const player = addPlayer(game, body.name);
    this.record = { game, tokenHashes: [] };
    const token = await this.issueToken(player.seat);
    return json({ code, seat: player.seat, token, state: this.stateFor(player.seat) }, 201);
  }
  async join(request) {
    const record = await this.load();
    if (!record) return json({ error: "اتاقی با این کد پیدا نشد" }, 404);
    const body = await readJson(request);
    const game = record.game;
    if (body.token) {
      const hash = await hashToken(body.token);
      const seat = record.tokenHashes.findIndex((saved) => saved && saved === hash);
      if (seat >= 0 && game.players[seat]) {
        return json({ code: game.code, seat, token: body.token, state: this.stateFor(seat) });
      }
    }
    const cleanName = String(body.name || "").trim().replace(/\s+/g, " ").slice(0, 24);
    const existing = game.players.find(
      (p) => p.name.toLocaleLowerCase("fa") === cleanName.toLocaleLowerCase("fa"),
    );
    if (existing) {
      if (this.connectedSeats().includes(existing.seat)) {
        return json({ error: "این بازیکن همین حالا وصل است؛ برای برگشت از همان دستگاه قبلی استفاده کنید" }, 409);
      }
      const token = await this.issueToken(existing.seat);
      return json({ code: game.code, seat: existing.seat, token, state: this.stateFor(existing.seat) });
    }
    const player = addPlayer(game, cleanName);
    const token = await this.issueToken(player.seat);
    this.broadcast();
    return json({ code: game.code, seat: player.seat, token, state: this.stateFor(player.seat) });
  }
  async websocket(request) {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return json({ error: "اتصال لحظه‌ای لازم است" }, 426);
    }
    if (!(await this.load())) return json({ error: "اتاق پیدا نشد" }, 404);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ authed: false, seat: null });
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(socket, message) {
    try {
      if (typeof message !== "string" || message.length > 4096) throw new Error("پیام معتبر نیست");
      const data = JSON.parse(message);
      await this.load();
      if (!this.record) throw new Error("اتاق پیدا نشد");
      if (data.type === "auth") {
        const hash = await hashToken(data.token || "");
        const seat = this.record.tokenHashes.findIndex((saved) => saved && saved === hash);
        if (seat < 0) throw new Error("نشست شما معتبر نیست؛ دوباره وارد اتاق شوید");
        socket.serializeAttachment({ authed: true, seat });
        socket.send(JSON.stringify({ type: "state", state: this.stateFor(seat) }));
        this.broadcast();
        return;
      }
      const attachment = socket.deserializeAttachment();
      if (!attachment?.authed) throw new Error("ابتدا وارد اتاق شوید");
      const seat = attachment.seat;
      const game = this.record.game;
      if (data.type === "ping") {
        socket.send(JSON.stringify({ type: "pong", at: Date.now() }));
        return;
      } else if (data.type === "chat") {
        addChatMessage(game, seat, data.text);
      } else if (data.type === "start") {
        if (seat !== game.hostSeat) throw new Error("فقط سازندهٔ اتاق می‌تواند بازی را شروع کند");
        startGame(game, secureRandom);
      } else if (data.type === "rematch") {
        if (seat !== game.hostSeat) throw new Error("فقط سازندهٔ اتاق می‌تواند بازی تازه را شروع کند");
        rematch(game, secureRandom);
      } else if (data.type === "act") {
        act(game, seat, data.action, secureRandom);
      } else if (data.type === "defend") {
        defendFox(game, seat, Boolean(data.block), secureRandom);
      } else if (data.type === "trapChoose") {
        chooseTrapCard(game, seat, String(data.card || ""), secureRandom);
      } else {
        throw new Error("دستور ناشناخته است");
      }
      await this.save();
      this.broadcast();
    } catch (error) {
      try {
        socket.send(JSON.stringify({ type: "error", error: error?.message || "خطای سرور" }));
      } catch {}
    }
  }
  async webSocketClose() {
    await this.load();
    this.broadcast();
  }
  async webSocketError() {
    await this.load();
    this.broadcast();
  }
}

const PAGE = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>مرغ‌دونی آنلاین</title>
<style>
:root{--bg:#fff8e6;--card:#fff;--ink:#3b2a12;--muted:#7a6748;--accent:#e8890c;--accent2:#2e7d32;--line:#ecd9ae;--danger:#b3261e}
*{box-sizing:border-box}body{margin:0;font-family:Tahoma,Arial,sans-serif;background:var(--bg);color:var(--ink)}
.wrap{max-width:980px;margin:0 auto;padding:16px}h1{text-align:center;margin:8px 0 4px}.sub{text-align:center;color:var(--muted);margin-bottom:16px}
.panel{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;margin:12px 0;box-shadow:0 2px 10px rgba(0,0,0,.05)}
input,select,button{font:inherit;padding:11px 14px;border-radius:12px;border:1px solid var(--line)}
input,select{width:100%;margin:6px 0}button{background:var(--accent);color:#fff;border:0;cursor:pointer;font-weight:bold}
button.secondary{background:#fff;color:var(--ink);border:1px solid var(--line)}button.green{background:var(--accent2)}button.danger{background:var(--danger)}
button:disabled{opacity:.45;cursor:not-allowed}.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.row>*{flex:1}
.players{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.player{border:2px solid var(--line);border-radius:14px;padding:12px;background:#fffdf6;cursor:pointer}
.player.turn{border-color:var(--accent);background:#fff3d6}.player.target{border-color:var(--accent2);box-shadow:0 0 0 3px #cde8ce}
.player .name{font-weight:bold;font-size:18px}.muted{color:var(--muted);font-size:14px}
.hand{display:flex;gap:10px;flex-wrap:wrap}.card{width:104px;min-height:132px;border:2px solid var(--line);border-radius:16px;background:linear-gradient(#fff,#fff6df);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:8px;text-align:center}
.card .emoji{font-size:46px}.card .label{font-weight:bold}
.actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.center{text-align:center;font-size:20px;font-weight:bold}
.chat{max-height:240px;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:10px;background:#fffdf6}
.chat div{margin:6px 0}.error{color:var(--danger);font-weight:bold;min-height:24px}.ok{color:var(--accent2);font-weight:bold}
.code{font-size:30px;letter-spacing:4px;font-weight:bold;text-align:center;direction:ltr}
.hidden{display:none!important}.banner{font-size:22px;text-align:center;font-weight:bold}
@media(max-width:560px){.card{width:78px;min-height:108px}.card .emoji{font-size:36px}}
</style>
</head>
<body>
<div class="wrap">
<h1>🐔 مرغ‌دونی آنلاین</h1>
<div class="sub">دو تا شش نفره؛ اولین کسی که سه جوجه بیاورد برنده است.</div>
<div id="error" class="error"></div>

<section id="entry" class="panel">
  <label>نام شما<input id="name" maxlength="24" placeholder="مثلاً نادر"></label>
  <button id="create" style="width:100%">ساخت اتاق تازه</button>
  <p class="muted" style="text-align:center">یا با کد دعوت وارد شوید</p>
  <label>کد دعوت<input id="joinCode" maxlength="10" style="direction:ltr;text-align:center" placeholder="ABC123"></label>
  <button id="join" class="green" style="width:100%">ورود به اتاق</button>
  <p class="muted">اگر وسط بازی قطع شدید، با همین دستگاه و کد اتاق برگردید؛ جای شما حفظ می‌شود.</p>
</section>

<section id="lobby" class="panel hidden">
  <div>کد دعوت اتاق</div><div id="roomCode" class="code"></div>
  <p class="muted" style="text-align:center">لینک همین صفحه و این کد را برای بقیه بفرستید.</p>
  <div id="lobbyPlayers" class="players"></div>
  <button id="start" class="green" style="width:100%;margin-top:12px">شروع بازی</button>
  <p id="lobbyHint" class="muted"></p>
</section>

<section id="game" class="hidden">
  <div class="panel">
    <div id="banner" class="banner"></div>
    <div id="lastAction" class="muted" style="text-align:center;margin-top:6px"></div>
    <div class="center" style="margin-top:10px">🥚 تخم‌مرغ وسط: <span id="centerEggs"></span> &nbsp; 🂠 دسته: <span id="drawCount"></span></div>
  </div>
  <div class="panel"><h3>بازیکن‌ها <span class="muted">(برای انتخاب هدف روی بازیکن بزنید)</span></h3><div id="players" class="players"></div></div>

  <div id="defense" class="panel hidden">
    <h3>🦊 حملهٔ روباه</h3><p id="defenseText"></p>
    <div class="row"><button id="block" class="green">با دو خروس جلویش را می‌گیرم</button><button id="allow" class="danger">تخم‌مرغ را ببرد</button></div>
  </div>

  <div id="trapPanel" class="panel hidden">
    <h3>🪤 تله</h3><p>کارت‌های بازیکن هدف را فقط شما می‌بینید؛ یک کارت حیوانی را برای باطل شدن انتخاب کنید:</p>
    <div id="trapHand" class="hand"></div>
  </div>

  <div class="panel">
    <h3>کارت‌های شما</h3><div id="hand" class="hand"></div>
    <h3>حرکت شما</h3>
    <div class="actions">
      <button data-act="layEgg">🥚 تخم‌مرغ بگذار<br><small>خروس + مرغ + لانه</small></button>
      <button data-act="hatch">🐣 جوجه بیاور<br><small>دو مرغ</small></button>
      <button data-act="fox">🦊 روباه<br><small>دزدیدن تخم‌مرغ هدف</small></button>
      <button data-act="trap">🪤 تله<br><small>دیدن دست هدف</small></button>
      <button data-act="snake1">🐍 مار<br><small>شکستن یک تخم‌مرغ هدف</small></button>
      <button data-act="snake2">🐍 مار<br><small>شکستن دو تخم‌مرغ هدف</small></button>
    </div>
    <div class="row" style="margin-top:10px">
      <select id="passCard"></select>
      <button id="pass" class="secondary">این کارت را باطل کن و کارت تازه بکش</button>
    </div>
    <button id="rematch" class="green hidden" style="width:100%;margin-top:10px">بازی تازه</button>
  </div>
</section>

<section id="chatPanel" class="panel hidden">
  <h3>💬 چت اتاق</h3>
  <div id="chat" class="chat"></div>
  <div class="row" style="margin-top:8px"><input id="chatText" maxlength="500" placeholder="پیام بنویسید"><button id="sendChat" style="flex:0 0 110px">ارسال</button></div>
</section>
</div>
<script>
const $=id=>document.getElementById(id);
const LABELS={rooster:'خروس',hen:'مرغ',nest:'لانه',fox:'روباه',trap:'تله',snake:'مار'};
const EMOJI={rooster:'🐓',hen:'🐔',nest:'🪺',fox:'🦊',trap:'🪤',snake:'🐍'};
let ws=null,state=null,seat=null,code=null,targetSeat=null,reconnectTimer=null;
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function showError(m){$('error').textContent=m||''}
function saveSession(token){localStorage.setItem('morgh-session',JSON.stringify({code,seat,token,name:$('name').value.trim()}))}
function loadSession(){try{return JSON.parse(localStorage.getItem('morgh-session')||'null')}catch{return null}}
async function api(path,body){
  const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(data.error||'خطا در ارتباط با سرور');
  return data;
}
async function enter(data){
  code=data.code;seat=data.seat;state=data.state;saveSession(data.token);
  history.replaceState(null,'','?room='+encodeURIComponent(code));
  connect(data.token);render();
}
function connect(token){
  if(ws)try{ws.close()}catch{}
  const proto=location.protocol==='https:'?'wss:':'ws:';
  ws=new WebSocket(proto+'//'+location.host+'/api/rooms/'+encodeURIComponent(code)+'/ws');
  ws.onopen=()=>ws.send(JSON.stringify({type:'auth',token}));
  ws.onmessage=ev=>{
    const data=JSON.parse(ev.data);
    if(data.type==='state'){state=data.state;render()}
    if(data.type==='error')showError(data.error);
  };
  ws.onclose=()=>{
    clearTimeout(reconnectTimer);
    reconnectTimer=setTimeout(async()=>{
      const s=loadSession();if(!s||s.code!==code)return;
      try{const data=await api('/api/rooms/'+encodeURIComponent(code)+'/join',{name:s.name,token:s.token});await enter(data)}
      catch(e){showError('اتصال قطع شد؛ صفحه را تازه کنید.')}
    },1500);
  };
}
function send(data){showError('');if(!ws||ws.readyState!==1){showError('اتصال لحظه‌ای برقرار نیست');return}ws.send(JSON.stringify(data))}
function counts(hand){const c={};for(const x of hand)c[x]=(c[x]||0)+1;return c}
function playerCard(p){
  const cls='player'+(p.isTurn?' turn':'')+(targetSeat===p.seat?' target':'');
  return '<div class="'+cls+'" data-seat="'+p.seat+'"><div class="name">'+esc(p.name)+(p.seat===seat?' (شما)':'')+'</div>'+
  '<div>🥚 '+p.eggs+' &nbsp; 🐣 '+p.chicks+' / ۳</div><div class="muted">کارت: '+p.handCount+(p.connected?' • وصل':' • قطع')+(p.isHost?' • سازنده':'')+(p.isTurn?' • نوبت اوست':'')+'</div></div>';
}
function render(){
  if(!state)return;
  $('entry').classList.add('hidden');
  $('chatPanel').classList.remove('hidden');
  $('roomCode').textContent=state.code;
  $('lobby').classList.toggle('hidden',state.phase!=='lobby');
  $('game').classList.toggle('hidden',state.phase==='lobby');
  $('lobbyPlayers').innerHTML=state.players.map(playerCard).join('');
  const isHost=seat===state.hostSeat;
  $('start').classList.toggle('hidden',!isHost);
  $('start').disabled=state.players.length<2;
  $('lobbyHint').textContent=isHost?(state.players.length<2?'منتظر دست‌کم یک بازیکن دیگر هستیم.':'هر وقت آماده بودید بازی را شروع کنید.'):'منتظر شروع بازی توسط سازندهٔ اتاق هستیم.';
  $('players').innerHTML=state.players.map(playerCard).join('');
  document.querySelectorAll('.player').forEach(el=>el.onclick=()=>{
    const s=Number(el.dataset.seat);if(s!==seat){targetSeat=s;render()}
  });
  $('centerEggs').textContent=state.centerEggs;$('drawCount').textContent=state.drawCount;
  $('lastAction').textContent=state.lastAction||'';
  const turn=state.players[state.turnSeat];
  $('banner').textContent=state.phase==='finished'
    ?'🏆 برنده: '+(state.players[state.winnerSeat]?.name||'')
    :(state.turnSeat===seat?'نوبت شماست':'نوبت '+((turn&&turn.name)||'')+' است');
  const hand=state.you?state.you.hand:[];
  $('hand').innerHTML=hand.map(c=>'<div class="card"><div class="emoji">'+EMOJI[c]+'</div><div class="label">'+LABELS[c]+'</div></div>').join('')||'<span class="muted">کارتی ندارید</span>';
  const c=counts(hand),myTurn=state.phase==='playing'&&state.turnSeat===seat&&!state.pendingDefense&&!state.pendingTrap;
  const target=state.players[targetSeat];
  const enabled={
    layEgg:myTurn&&c.rooster&&c.hen&&c.nest&&state.centerEggs>0,
    hatch:myTurn&&(c.hen||0)>=2&&state.you.eggs>0,
    fox:myTurn&&c.fox&&target&&target.eggs>0,
    trap:myTurn&&c.trap&&target,
    snake1:myTurn&&c.snake&&target&&target.eggs>=1,
    snake2:myTurn&&c.snake&&target&&target.eggs>=2,
  };
  document.querySelectorAll('[data-act]').forEach(b=>b.disabled=!enabled[b.dataset.act]);
  $('passCard').innerHTML=[...new Set(hand)].map(x=>'<option value="'+x+'">'+LABELS[x]+'</option>').join('');
  $('pass').disabled=!myTurn||!hand.length;
  const defense=state.pendingDefense;
  $('defense').classList.toggle('hidden',!(defense&&defense.defenderSeat===seat));
  if(defense&&defense.defenderSeat===seat){
    $('defenseText').textContent=state.players[defense.attackerSeat].name+' با روباه می‌خواهد یک تخم‌مرغ شما را بدزدد.';
    $('block').disabled=(c.rooster||0)<2;
  }
  const trap=state.pendingTrap;
  $('trapPanel').classList.toggle('hidden',!(trap&&trap.playerSeat===seat));
  if(trap&&trap.playerSeat===seat&&trap.targetHand){
    $('trapHand').innerHTML=trap.targetHand.map(x=>{
      const animal=['rooster','hen','fox','snake'].includes(x);
      return '<button class="card" data-trap-card="'+x+'" '+(animal?'':'disabled')+'><div class="emoji">'+EMOJI[x]+'</div><div class="label">'+LABELS[x]+'</div></button>';
    }).join('');
    document.querySelectorAll('[data-trap-card]').forEach(b=>b.onclick=()=>send({type:'trapChoose',card:b.dataset.trapCard}));
  }
  $('rematch').classList.toggle('hidden',!(state.phase==='finished'&&isHost));
  $('chat').innerHTML=state.chat.map(m=>'<div><b>'+esc(m.name)+':</b> '+esc(m.text)+'</div>').join('');
  $('chat').scrollTop=$('chat').scrollHeight;
}
$('create').onclick=async()=>{try{showError('');await enter(await api('/api/rooms',{name:$('name').value}))}catch(e){showError(e.message)}};
$('join').onclick=async()=>{
  try{
    showError('');const c=$('joinCode').value.trim().toUpperCase();const s=loadSession();
    await enter(await api('/api/rooms/'+encodeURIComponent(c)+'/join',{name:$('name').value,token:s&&s.code===c?s.token:undefined}));
  }catch(e){showError(e.message)}
};
$('start').onclick=()=>send({type:'start'});
$('rematch').onclick=()=>send({type:'rematch'});
document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{
  const a=b.dataset.act;
  if(a==='layEgg'||a==='hatch')send({type:'act',action:{type:a}});
  else if(a==='fox'||a==='trap')send({type:'act',action:{type:a,targetSeat}});
  else send({type:'act',action:{type:'snake',targetSeat,amount:a==='snake2'?2:1}});
});
$('pass').onclick=()=>send({type:'act',action:{type:'pass',card:$('passCard').value}});
$('block').onclick=()=>send({type:'defend',block:true});
$('allow').onclick=()=>send({type:'defend',block:false});
function sendChat(){const text=$('chatText').value.trim();if(!text)return;$('chatText').value='';send({type:'chat',text})}
$('sendChat').onclick=sendChat;
$('chatText').addEventListener('keydown',e=>{if(e.key==='Enter')sendChat()});
const params=new URLSearchParams(location.search);
if(params.get('room'))$('joinCode').value=params.get('room').toUpperCase();
const saved=loadSession();
if(saved){$('name').value=saved.name||'';if(saved.code&&!$('joinCode').value)$('joinCode').value=saved.code}
setInterval(()=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify({type:'ping'}))},25000);
</script>
</body>
</html>`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") return json({ ok: true });
    if (url.pathname === "/api/rooms" && request.method === "POST") {
      const body = await readJson(request).catch(() => ({}));
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = randomCode();
        const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(code));
        const response = await stub.fetch("https://room/init", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code, name: body.name }),
        });
        if (response.status !== 409) return response;
      }
      return json({ error: "ساخت کد اتاق ناموفق بود؛ دوباره تلاش کنید" }, 503);
    }
    const roomMatch = url.pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,10})\/(join|ws)$/);
    if (roomMatch) {
      const code = roomMatch[1].toUpperCase();
      const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(code));
      if (roomMatch[2] === "ws") return stub.fetch("https://room/ws", request);
      if (request.method !== "POST") return json({ error: "روش درخواست معتبر نیست" }, 405);
      return stub.fetch("https://room/join", request);
    }
    if (url.pathname.startsWith("/api/")) return json({ error: "یافت نشد" }, 404);
    return new Response(PAGE, {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    });
  },
};
