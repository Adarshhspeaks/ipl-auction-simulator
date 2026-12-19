import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { TEAMS, TEAM_BY_CODE, PLAYERS, PLAYER_BY_ID, TIMER_OPTIONS, PURSE, MAX_SQUAD, MAX_OVERSEAS } from './data.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});
app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: 0 }));

const rooms = new Map();
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const uid = () => crypto.randomBytes(9).toString('hex');
const secret = () => crypto.randomBytes(24).toString('hex');
const now = () => Date.now();
const round2 = (n) => Math.round(n * 100) / 100;
class ApiError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (msg, status = 400) => { throw new ApiError(status, msg); };

// ---------- optional PostgreSQL persistence (production) ----------
let pgPool = null;
async function initDb() {
  if (!process.env.DATABASE_URL) { console.log('[db] DATABASE_URL not set — in-memory state (survives refresh/reconnect while instance runs)'); return; }
  try {
    const { default: pg } = await import('pg');
    pgPool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL === 'disable' ? false : process.env.PGSSL === 'no-verify' ? { rejectUnauthorized: false } : true, max: 5 });
    await pgPool.query('CREATE TABLE IF NOT EXISTS ipl_rooms (code TEXT PRIMARY KEY, state JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT now())');
    const { rows } = await pgPool.query('SELECT state FROM ipl_rooms WHERE updated_at > now() - interval \'7 days\'');
    for (const r of rows) { const room = r.state; rooms.set(room.code, room); }
    console.log(`[db] PostgreSQL connected, restored ${rows.length} room(s)`);
  } catch (e) { console.error('[db] PostgreSQL unavailable, continuing in-memory:', e.message); pgPool = null; }
}
const saveTimers = new Map();
function persist(room) {
  if (!pgPool) return;
  clearTimeout(saveTimers.get(room.code));
  saveTimers.set(room.code, setTimeout(async () => {
    saveTimers.delete(room.code);
    try {
      await pgPool.query('INSERT INTO ipl_rooms(code,state,updated_at) VALUES($1,$2,now()) ON CONFLICT(code) DO UPDATE SET state=$2, updated_at=now()', [room.code, JSON.stringify(room)]);
    } catch (e) { console.error('[db] save failed:', e.message); }
  }, 400));
}

// Evict stale rooms from memory every hour (rooms > 24h old with no recent activity)
setInterval(() => {
  const cutoff = now() - 24 * 60 * 60 * 1000;
  for (const [code, room] of rooms) {
    const lastActivity = room.log?.length ? room.log[room.log.length - 1].at : room.createdAt;
    if (lastActivity < cutoff) {
      clearTimeout(saveTimers.get(code));
      saveTimers.delete(code);
      rooms.delete(code);
    }
  }
}, 60 * 60 * 1000).unref();

// ---------- room construction ----------
function coreSquad(code) {
  return PLAYERS.filter((p) => p.formerTeam === code && p.core).map((p) => ({ playerId: p.id, price: 0, how: 'core' }));
}
function freshTeams() {
  const teams = {};
  for (const t of TEAMS) teams[t.code] = {
    code: t.code, active: false, ownerId: null, ownerName: null, isAI: false,
    purse: PURSE, squad: coreSquad(t.code), retained: [], rtmCards: 0, rtmUsed: 0, spent: 0,
  };
  return teams;
}
function validateConfig(c = {}) {
  const timerSec = c.timerSec ?? 14;
  if (!TIMER_OPTIONS.includes(timerSec)) fail(`Bid timer must be one of ${TIMER_OPTIONS.join(', ')} seconds`);
  const rtmTimerSec = c.rtmTimerSec ?? 20;
  if (![10, 15, 20, 30, 45, 60].includes(rtmTimerSec)) fail('RTM timer must be 10, 15, 20, 30, 45 or 60 seconds');
  const rtmFixedCards = c.rtmFixedCards ?? 2;
  if (!Number.isInteger(rtmFixedCards) || rtmFixedCards < 0 || rtmFixedCards > 5) fail('RTM cards must be 0-5');
  return {
    timerSec, rtmTimerSec, rtmFixedCards,
    sitOut: c.sitOut !== false,           // empty teams sit out (humans-only) by default
    aiFill: !!c.aiFill,                    // fill unclaimed teams with AI (multiplayer)
    rtmEnabled: c.rtmEnabled !== false,
    rtmCardsMode: c.rtmCardsMode === 'fixed' ? 'fixed' : 'retention',
    finalRaise: c.finalRaise !== false,
    tradingSec: [60, 180, 300, 600].includes(c.tradingSec) ? c.tradingSec : 300,
    mode: c.mode === 'solo' ? 'solo' : 'multi',
  };
}
function makeCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code;
  do { code = Array.from({ length: 6 }, () => chars[crypto.randomInt(chars.length)]).join(''); } while (rooms.has(code));
  return code;
}
function log(room, text) { room.log.push({ at: now(), text }); if (room.log.length > 250) room.log.splice(0, room.log.length - 250); }
function createRoom({ name, teamCode, config }) {
  const cfg = validateConfig(config);
  if (!name || String(name).trim().length < 2) fail('Enter your name');
  if (!TEAM_BY_CODE[teamCode]) fail('Pick a valid team');
  const room = {
    code: makeCode(), createdAt: now(), version: 1, phase: 'lobby', config: cfg,
    hostId: null, participants: [], teams: freshTeams(), proposals: [],
    pool: [], lotIndex: 0, lot: null, unsold: [], sold: [], rtm: null, rtmHistory: [],
    recallNominations: {}, recallSubmitted: [], stats: {}, log: [], lastSold: null,
    tradingDeadline: null, retentionConfirmed: [], releasedBy: {}, soldSeq: 0,
  };
  const host = addParticipant(room, { name, teamCode, spectator: false, isHost: true });
  room.hostId = host.participant.id;
  rooms.set(room.code, room);
  log(room, `${name} created the room and claimed ${teamCode}.`);
  persist(room);
  return { room, ...host };
}
function addParticipant(room, { name, teamCode, spectator, isHost }) {
  if (room.participants.length >= 20) fail('Room is full (20 people max: 10 owners + spectators)', 409);
  if (!name || String(name).trim().length < 2) fail('Enter your name');
  let team = null;
  if (!spectator) {
    if (!TEAM_BY_CODE[teamCode]) fail('Pick a valid team, or join as spectator');
    team = room.teams[teamCode];
    if (team.ownerId) fail(`${teamCode} is already claimed`, 409);
    if (room.phase !== 'lobby') fail('Auction already started — join as spectator', 409);
  }
  const sec = secret();
  const participant = {
    id: uid(), name: String(name).trim().slice(0, 40), teamCode: spectator ? null : teamCode,
    spectator: !!spectator, isHost: !!isHost, secretHash: sha(sec), connected: true, lastActionAt: 0,
  };
  room.participants.push(participant);
  if (team) { team.ownerId = participant.id; team.ownerName = participant.name; }
  log(room, spectator ? `${participant.name} joined as spectator.` : `${participant.name} claimed ${teamCode}.`);
  return { participant, secret: sec };
}
function publicState(room) {
  const { participants, ...rest } = room;
  return {
    ...rest,
    participants: participants.map(({ secretHash, lastActionAt, ...p }) => p),
    serverNow: now(),
  };
}
function touch(room) { room.version++; persist(room); io.to(room.code).emit('state', publicState(room)); }
function auth(room, participantId, sec) {
  const p = room.participants.find((x) => x.id === participantId);
  if (!p || !sec || sha(sec) !== p.secretHash) fail('Invalid participant credentials — rejoin the room', 401);
  return p;
}
function myTeam(room, p) {
  if (p.spectator || !p.teamCode) fail('Spectators cannot do that', 403);
  return room.teams[p.teamCode];
}
function hostOnly(room, p) { if (!p.isHost) fail('Only the host can do that', 403); }

// ---------- game helpers ----------
const activeTeams = (room) => Object.values(room.teams).filter((t) => t.active);
const overseasCount = (team) => team.squad.filter((s) => PLAYER_BY_ID[s.playerId].overseas).length;
function canAffordSlot(room, team, player, price) {
  if (!team.active) return 'Team is not active in this auction';
  if (team.squad.length >= MAX_SQUAD) return 'Squad is full (25)';
  if (player.overseas && overseasCount(team) >= MAX_OVERSEAS) return 'Overseas limit reached (8)';
  if (price > team.purse) return 'Not enough purse left';
  return null;
}
function increment(bid) {
  if (bid < 0.5) return 0.05;
  if (bid < 2) return 0.1;
  if (bid < 5) return 0.25;
  if (bid < 10) return 0.5;
  return 1;
}
function nextBid(room) {
  const lot = room.lot; const player = PLAYER_BY_ID[lot.playerId];
  return lot.leader ? round2(lot.currentBid + increment(lot.currentBid)) : player.basePrice;
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- flow ----------
function startGame(room) {
  if (room.phase !== 'lobby') fail('Game already started');
  const claimed = Object.values(room.teams).filter((t) => t.ownerId);
  if (!claimed.length) fail('At least one owner needed');
  for (const t of Object.values(room.teams)) {
    if (t.ownerId) { t.active = true; t.isAI = false; }
    else if (room.config.mode === 'solo' || room.config.aiFill) { t.active = true; t.isAI = true; t.ownerName = t.code + ' (AI)'; }
    else { t.active = false; t.isAI = false; } // empty teams sit out — no AI
  }
  room.phase = 'trading';
  room.tradingDeadline = now() + room.config.tradingSec * 1000;
  log(room, `Trading window open for ${room.config.tradingSec / 60} minute(s). Active teams: ${activeTeams(room).map((t) => t.code).join(', ')}.`);
  aiAiTrades(room);
}
function aiAiTrades(room) {
  const ai = activeTeams(room).filter((t) => t.isAI);
  for (let n = 0; n < Math.min(3, ai.length); n++) {
    const a = ai[crypto.randomInt(ai.length)]; const b = ai[crypto.randomInt(ai.length)];
    if (a === b || !a.squad.length || !b.squad.length) continue;
    const pa = a.squad[a.squad.length - 1]; const pb = b.squad[b.squad.length - 1];
    a.squad[a.squad.length - 1] = pb; b.squad[b.squad.length - 1] = pa;
    log(room, `Trade: ${a.code} ⇄ ${b.code} (${PLAYER_BY_ID[pa.playerId].name} for ${PLAYER_BY_ID[pb.playerId].name}).`);
  }
}
function closeTrading(room) {
  if (room.phase !== 'trading') fail('Trading window is not open');
  room.phase = 'retention'; room.tradingDeadline = null;
  room.proposals = room.proposals.filter((p) => p.status !== 'pending');
  for (const t of activeTeams(room)) if (t.isAI) confirmRetention(room, t, [...t.squad].sort((x, y) => PLAYER_BY_ID[y.playerId].rating - PLAYER_BY_ID[x.playerId].rating).slice(0, 2).map((s) => s.playerId));
  log(room, 'Trading closed. Retention list time — max 2 players at ₹5 Cr each.');
}
function confirmRetention(room, team, playerIds) {
  if (room.retentionConfirmed.includes(team.code)) return;
  const ids = [...new Set(playerIds || [])];
  if (ids.length > 2) fail('Maximum 2 retentions');
  for (const id of ids) if (!team.squad.some((s) => s.playerId === id)) fail('You can only retain players in your squad');
  const cost = ids.length * 5;
  if (cost > team.purse) fail('Not enough purse for retention');
  for (const s of team.squad) if (!ids.includes(s.playerId)) room.releasedBy[s.playerId] = team.code;
  team.retained = ids;
  team.squad = ids.map((id) => ({ playerId: id, price: 5, how: 'retained' }));
  team.purse = round2(team.purse - cost); team.spent = round2(team.spent + cost);
  team.rtmCards = !room.config.rtmEnabled ? 0
    : room.config.rtmCardsMode === 'fixed' ? room.config.rtmFixedCards
    : ids.length >= 2 ? 1 : ids.length === 1 ? 2 : 3;
  room.retentionConfirmed.push(team.code);
  log(room, `${team.code} retained ${ids.length ? ids.map((i) => PLAYER_BY_ID[i].name).join(', ') : 'nobody'} (${team.rtmCards} RTM card(s)).`);
}
function startAuction(room) {
  const retained = new Set(activeTeams(room).flatMap((t) => t.retained));
  const pool = PLAYERS.filter((p) => !retained.has(p.id)).map((p) => p.id);
  // star sets first, shuffled within rating tiers; EVERY player gets a lot (no accelerated round)
  pool.sort((a, b) => PLAYER_BY_ID[b].rating - PLAYER_BY_ID[a].rating);
  const tiered = [];
  for (let i = 0; i < pool.length; i += 40) tiered.push(...shuffle(pool.slice(i, i + 40)));
  room.pool = tiered; room.lotIndex = 0; room.phase = 'auction';
  log(room, `Auction started — ${pool.length} players, no accelerated round. Purse ₹${PURSE} Cr, timer ${room.config.timerSec}s.`);
  nextLot(room, 'main');
}
function nextLot(room, round) {
  if (room.lotIndex >= room.pool.length) {
    room.lot = null;
    if (round === 'main') return startRecall(room);
    return finish(room);
  }
  const playerId = room.pool[room.lotIndex];
  room.lot = {
    playerId, round, currentBid: 0, leader: null, passes: [], history: [],
    deadline: now() + room.config.timerSec * 1000, seq: room.lotIndex + 1, total: room.pool.length,
  };
  log(room, `Lot ${room.lot.seq}/${room.lot.total}: ${PLAYER_BY_ID[playerId].name} (base ₹${PLAYER_BY_ID[playerId].basePrice} Cr).`);
}
function allocate(room, playerId, teamCode, price, how) {
  const team = room.teams[teamCode]; const player = PLAYER_BY_ID[playerId];
  const err = canAffordSlot(room, team, player, price);
  if (err) fail(err);
  team.purse = round2(team.purse - price); team.spent = round2(team.spent + price);
  team.squad.push({ playerId, price, how });
  room.sold.push({ playerId, team: teamCode, price, how, round: room.lot?.round || 'main' });
  room.soldSeq++;
  room.lastSold = { seq: room.soldSeq, playerId, team: teamCode, price, at: now() }; // celebration only here
  log(room, `SOLD: ${player.name} to ${teamCode} for ₹${price} Cr${how === 'rtm' ? ' (RTM)' : ''}.`);
}
function advance(room) {
  const round = room.lot?.round || 'main';
  room.rtm = null; room.lotIndex++;
  nextLot(room, round);
}
function closeLot(room) {
  const lot = room.lot; if (!lot) return;
  const player = PLAYER_BY_ID[lot.playerId];
  if (!lot.leader) {
    room.unsold.push(lot.playerId);
    log(room, `UNSOLD: ${player.name}.`);
    return advance(room);
  }
  // RTM opportunity?
  const formerCode = room.releasedBy[lot.playerId];
  const former = formerCode ? room.teams[formerCode] : null;
  if (room.config.rtmEnabled && lot.round === 'main' && former && former.active && formerCode !== lot.leader
      && former.rtmCards > 0 && !canAffordSlot(room, former, player, lot.currentBid)) {
    room.rtm = { stage: 'offer', playerId: lot.playerId, former: formerCode, winner: lot.leader, bid: lot.currentBid, finalBid: null, deadline: now() + room.config.rtmTimerSec * 1000 };
    log(room, `RTM chance for ${formerCode} on ${player.name} at ₹${lot.currentBid} Cr.`);
    if (former.isAI) setTimeout(() => { try { aiRtmOffer(room); touch(room); } catch {} }, 1500);
    return;
  }
  allocate(room, lot.playerId, lot.leader, lot.currentBid, 'auction');
  advance(room);
}
function aiRtmOffer(room) {
  const r = room.rtm; if (!r || r.stage !== 'offer') return;
  const former = room.teams[r.former]; const player = PLAYER_BY_ID[r.playerId];
  const value = player.basePrice * (player.rating >= 88 ? 9 : player.rating >= 82 ? 6 : 3.5);
  rtmDecision(room, former, r.bid <= value && former.squad.length < 20 ? 'use' : 'decline');
}
function rtmDecision(room, team, decision) {
  const r = room.rtm; if (!r) fail('No RTM decision pending');
  if (r.stage === 'offer') {
    if (team.code !== r.former) fail('Only the former team can use RTM', 403);
    if (decision === 'decline') {
      room.rtmHistory.push({ ...r, decision: 'declined', finalTeam: r.winner, finalPrice: r.bid });
      log(room, `${r.former} declined RTM for ${PLAYER_BY_ID[r.playerId].name}.`);
      allocate(room, r.playerId, r.winner, r.bid, 'auction'); return advance(room);
    }
    if (decision !== 'use') fail('Decision must be use or decline');
    if (!room.config.finalRaise) return rtmMatch(room, team, true);
    r.stage = 'raise'; r.deadline = now() + room.config.rtmTimerSec * 1000;
    log(room, `${r.former} used RTM — ${r.winner} may raise once.`);
    const winner = room.teams[r.winner];
    if (winner.isAI) setTimeout(() => { try { aiRtmRaise(room); touch(room); } catch {} }, 1500);
    return;
  }
  fail('RTM is not at the offer stage');
}
function aiRtmRaise(room) {
  const r = room.rtm; if (!r || r.stage !== 'raise') return;
  const winner = room.teams[r.winner]; const player = PLAYER_BY_ID[r.playerId];
  const raiseTo = round2(r.bid + increment(r.bid) * 2);
  const value = player.basePrice * (player.rating >= 88 ? 9 : 5);
  if (raiseTo <= value && !canAffordSlot(room, winner, player, raiseTo) && Math.random() < 0.7) rtmRaise(room, winner, raiseTo);
  else rtmRaise(room, winner, null);
}
function rtmRaise(room, team, amount) {
  const r = room.rtm; if (!r || r.stage !== 'raise') fail('No final-raise pending');
  if (team.code !== r.winner) fail('Only the highest bidder can raise', 403);
  if (amount == null) { // no raise -> former matches original bid
    log(room, `${r.winner} did not raise.`);
    return rtmMatch(room, room.teams[r.former], true);
  }
  const amt = round2(Number(amount));
  if (!(amt > r.bid)) fail('Final raise must be higher than the winning bid');
  const player = PLAYER_BY_ID[r.playerId];
  const err = canAffordSlot(room, team, player, amt); if (err) fail(err);
  r.finalBid = amt; r.stage = 'match'; r.deadline = now() + room.config.rtmTimerSec * 1000;
  log(room, `${r.winner} raised to ₹${amt} Cr — ${r.former} to match or decline.`);
  const former = room.teams[r.former];
  if (former.isAI) setTimeout(() => { try { const v = player.basePrice * 7; rtmMatch(room, former, amt <= v); touch(room); } catch {} }, 1500);
}
function rtmMatch(room, team, match) {
  const r = room.rtm; if (!r) fail('No RTM pending');
  if (team.code !== r.former) fail('Only the former team can match', 403);
  const price = r.finalBid ?? r.bid;
  if (match) {
    const player = PLAYER_BY_ID[r.playerId];
    const err = canAffordSlot(room, team, player, price); if (err) fail(err);
    if (team.rtmCards <= 0) fail('No RTM cards left');
    team.rtmCards--; team.rtmUsed++;
    room.rtmHistory.push({ ...r, decision: 'matched', finalTeam: r.former, finalPrice: price });
    allocate(room, r.playerId, r.former, price, 'rtm');
  } else {
    room.rtmHistory.push({ ...r, decision: 'declined-final', finalTeam: r.winner, finalPrice: price });
    log(room, `${r.former} declined to match ₹${price} Cr.`);
    allocate(room, r.playerId, r.winner, price, 'auction');
  }
  advance(room);
}
function startRecall(room) {
  room.phase = 'recall_nominate'; room.recallNominations = {}; room.recallSubmitted = [];
  for (const t of activeTeams(room)) if (t.isAI) {
    const picks = [...room.unsold].sort((a, b) => PLAYER_BY_ID[b].rating - PLAYER_BY_ID[a].rating)
      .filter((id) => !PLAYER_BY_ID[id].overseas || overseasCount(t) < MAX_OVERSEAS).slice(0, 5);
    room.recallNominations[t.code] = picks; room.recallSubmitted.push(t.code);
  }
  log(room, `Main auction done. Unsold recall: each owner may nominate up to 5 names (${room.unsold.length} unsold).`);
  maybeStartRecallAuction(room);
}
function maybeStartRecallAuction(room) {
  const humans = activeTeams(room).filter((t) => !t.isAI);
  if (room.phase !== 'recall_nominate') return;
  if (!humans.every((t) => room.recallSubmitted.includes(t.code))) return;
  const nominated = [...new Set(Object.values(room.recallNominations).flat())].filter((id) => room.unsold.includes(id));
  room.unsold = room.unsold.filter((id) => !nominated.includes(id));
  if (!nominated.length) return finish(room);
  room.pool = nominated.sort((a, b) => PLAYER_BY_ID[b].rating - PLAYER_BY_ID[a].rating);
  room.lotIndex = 0; room.phase = 'auction';
  log(room, `Unsold recall round: ${nominated.length} player(s) back under the hammer.`);
  nextLot(room, 'recall');
}
function finish(room) {
  room.phase = 'finished'; room.lot = null; room.rtm = null;
  log(room, 'Auction finished. Final squads are ready in Results.');
}

// ---------- bidding ----------
function placeBid(room, team, amount) {
  if (room.phase !== 'auction' || !room.lot || room.rtm) fail('No live lot to bid on');
  const lot = room.lot; const player = PLAYER_BY_ID[lot.playerId];
  if (lot.leader === team.code) fail('You are already the highest bidder');
  if (lot.passes.includes(team.code)) fail('You already passed on this player');
  const min = nextBid(room);
  const amt = amount == null ? min : round2(Number(amount));
  if (!(amt >= min)) fail(`Minimum next bid is ₹${min} Cr`);
  const err = canAffordSlot(room, team, player, amt); if (err) fail(err);
  lot.currentBid = amt; lot.leader = team.code;
  lot.deadline = now() + room.config.timerSec * 1000; // full reset after every bid
  lot.history.push({ team: team.code, amount: amt, at: now() });
  log(room, `${team.code} bid ₹${amt} Cr for ${player.name}.`);
}
function passLot(room, team) {
  if (room.phase !== 'auction' || !room.lot || room.rtm) fail('No live lot');
  const lot = room.lot;
  if (lot.leader === team.code) fail('Highest bidder cannot pass');
  if (!lot.passes.includes(team.code)) lot.passes.push(team.code);
  log(room, `${team.code} passed on ${PLAYER_BY_ID[lot.playerId].name}.`);
  const remaining = activeTeams(room).filter((t) => t.code !== lot.leader && !lot.passes.includes(t.code));
  if (!remaining.length) closeLot(room);
}
function aiValue(player) {
  const mult = player.rating >= 92 ? 11 : player.rating >= 88 ? 8.5 : player.rating >= 84 ? 6 : player.rating >= 80 ? 4.2 : player.rating >= 75 ? 2.8 : 1.8;
  return player.basePrice * mult;
}
function aiTick(room) {
  if (room.phase !== 'auction' || !room.lot || room.rtm) return;
  const lot = room.lot; const player = PLAYER_BY_ID[lot.playerId];
  const ais = shuffle(activeTeams(room).filter((t) => t.isAI && t.code !== lot.leader && !lot.passes.includes(t.code)));
  for (const team of ais) {
    const need = team.squad.length < 18 ? 1.15 : team.squad.length < 22 ? 0.9 : 0.55;
    const roleCount = team.squad.filter((s) => PLAYER_BY_ID[s.playerId].role === player.role).length;
    const roleFactor = roleCount >= 7 ? 0.6 : roleCount <= 2 ? 1.2 : 1;
    const cap = Math.min(aiValue(player) * need * roleFactor, team.purse - Math.max(0, (18 - team.squad.length)) * 0.3);
    const nb = nextBid(room);
    if (nb <= cap && !canAffordSlot(room, team, player, nb)) {
      if (Math.random() < 0.75) { try { placeBid(room, team, nb); touch(room); } catch {} return; }
    } else if (Math.random() < 0.35) {
      try { passLot(room, team); touch(room); } catch {}
      return;
    }
  }
}
function simulateLot(room) {
  // Resolve current lot with AI only; human teams pass, human RTM auto-declines.
  const startPlayer = room.lot?.playerId;
  let guard = 0;
  while (room.phase === 'auction' && room.lot && room.lot.playerId === startPlayer && guard++ < 500) {
    if (room.rtm) {
      const r = room.rtm;
      if (r.stage === 'offer') { const f = room.teams[r.former]; if (f.isAI) aiRtmOffer(room); else rtmDecision(room, f, 'decline'); }
      else if (r.stage === 'raise') { const w = room.teams[r.winner]; if (w.isAI) aiRtmRaise(room); else rtmRaise(room, w, null); }
      else { const f = room.teams[r.former]; rtmMatch(room, f, f.isAI && (r.finalBid ?? r.bid) <= aiValue(PLAYER_BY_ID[r.playerId])); }
      continue;
    }
    const lot = room.lot; const player = PLAYER_BY_ID[lot.playerId];
    let acted = false;
    for (const team of shuffle(activeTeams(room).filter((t) => t.code !== lot.leader && !lot.passes.includes(t.code)))) {
      if (!team.isAI) { passLot(room, team); acted = true; break; }
      const nb = nextBid(room);
      if (nb <= Math.min(aiValue(player), team.purse) && !canAffordSlot(room, team, player, nb) && Math.random() < 0.85) {
        placeBid(room, team, nb); acted = true; break;
      }
      passLot(room, team); acted = true; break;
    }
    if (!acted || !room.lot || room.lot !== lot) {
      if (room.lot === lot && !room.rtm) closeLot(room);
    }
  }
}

// ---------- trades ----------
function proposeTrade(room, fromTeam, { toTeam, givePlayerId, getPlayerId, cash }) {
  if (room.phase !== 'trading') fail('Trading window is closed');
  const to = room.teams[toTeam];
  if (!to || !to.active || to.code === fromTeam.code) fail('Pick another active team');
  if (!fromTeam.squad.some((s) => s.playerId === givePlayerId)) fail('You do not own the player you offered');
  if (!to.squad.some((s) => s.playerId === getPlayerId)) fail('That team does not own the requested player');
  const cashAmt = round2(Number(cash) || 0);
  if (cashAmt < 0 || cashAmt > fromTeam.purse) fail('Cash amount exceeds your purse');
  const proposal = { id: uid(), from: fromTeam.code, to: to.code, givePlayerId, getPlayerId, cash: cashAmt, status: 'pending', at: now() };
  room.proposals.push(proposal);
  log(room, `Trade proposed: ${fromTeam.code} offers ${PLAYER_BY_ID[givePlayerId].name}${cashAmt ? ` + ₹${cashAmt} Cr` : ''} for ${PLAYER_BY_ID[getPlayerId].name} (${to.code}).`);
  if (to.isAI) {
    const gain = PLAYER_BY_ID[givePlayerId].rating + cashAmt * 2 - PLAYER_BY_ID[getPlayerId].rating;
    resolveTrade(room, proposal, gain >= -4);
  }
  return proposal;
}
function resolveTrade(room, proposal, accept) {
  if (proposal.status !== 'pending') fail('Proposal already resolved');
  const from = room.teams[proposal.from]; const to = room.teams[proposal.to];
  if (!accept) { proposal.status = 'rejected'; log(room, `${to.code} rejected the trade from ${from.code}.`); return; }
  if (!from.squad.some((s) => s.playerId === proposal.givePlayerId) || !to.squad.some((s) => s.playerId === proposal.getPlayerId)) fail('Squad changed — trade no longer valid');
  if (proposal.cash > from.purse) fail('Proposer no longer has the cash');
  from.squad = from.squad.filter((s) => s.playerId !== proposal.givePlayerId);
  to.squad = to.squad.filter((s) => s.playerId !== proposal.getPlayerId);
  from.squad.push({ playerId: proposal.getPlayerId, price: 0, how: 'trade' });
  to.squad.push({ playerId: proposal.givePlayerId, price: 0, how: 'trade' });
  from.purse = round2(from.purse - proposal.cash); to.purse = round2(to.purse + proposal.cash);
  proposal.status = 'accepted';
  log(room, `Trade done: ${PLAYER_BY_ID[proposal.givePlayerId].name} → ${to.code}, ${PLAYER_BY_ID[proposal.getPlayerId].name} → ${from.code}${proposal.cash ? `, ₹${proposal.cash} Cr to ${to.code}` : ''}.`);
}

// ---------- stats import (never fabricated) ----------
const STAT_FIELDS = ['matches','innings','runs','highScore','battingAvg','strikeRate','centuries','halfCenturies','fours','sixes','overs','wickets','bowlingAvg','economy','bestBowling','fiveWickets','age','battingStyle','bowlingStyle','nationality'];
function importStats(room, rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 500) fail('Send 1-500 stat rows');
  let count = 0;
  for (const row of rows) {
    const player = PLAYERS.find((p) => p.id === row.playerId || p.name.toLowerCase() === String(row.name || '').toLowerCase());
    if (!player) continue;
    const clean = { source: String(row.source || 'host import').slice(0, 120), updatedAt: String(row.updatedAt || new Date().toISOString().slice(0, 10)).slice(0, 30) };
    for (const f of STAT_FIELDS) if (row[f] !== undefined && row[f] !== '') clean[f] = typeof row[f] === 'number' ? row[f] : String(row[f]).slice(0, 60);
    if (row.photoUrl && /^https:\/\//.test(row.photoUrl)) clean.photoUrl = String(row.photoUrl).slice(0, 500);
    room.stats[player.id] = clean; count++;
  }
  log(room, `Host imported statistics for ${count} player(s).`);
  return count;
}

// ---------- action dispatch ----------
function dispatch(room, p, action) {
  const type = action?.type;
  const team = () => myTeam(room, p);
  switch (type) {
    case 'setTimer': {
      hostOnly(room, p);
      if (!TIMER_OPTIONS.includes(action.timerSec)) fail(`Bid timer must be one of ${TIMER_OPTIONS.join(', ')} seconds`);
      room.config.timerSec = action.timerSec;
      if (room.lot && !room.rtm) room.lot.deadline = now() + action.timerSec * 1000;
      log(room, `Host set bid timer to ${action.timerSec}s.`); return;
    }
    case 'setConfig': {
      hostOnly(room, p);
      if (room.phase !== 'lobby') fail('Settings can only change in the lobby');
      room.config = validateConfig({ ...room.config, ...action.config, mode: room.config.mode });
      log(room, 'Host updated room settings.'); return;
    }
    case 'start': hostOnly(room, p); return startGame(room);
    case 'proposeTrade': return proposeTrade(room, team(), action);
    case 'respondTrade': {
      const proposal = room.proposals.find((x) => x.id === action.proposalId);
      if (!proposal) fail('Proposal not found');
      if (proposal.to !== team().code) fail('Only the receiving team can respond', 403);
      return resolveTrade(room, proposal, !!action.accept);
    }
    case 'closeTrading': hostOnly(room, p); return closeTrading(room);
    case 'confirmRetention': {
      if (room.phase !== 'retention') fail('Retention phase is not open');
      confirmRetention(room, team(), action.playerIds);
      const humans = activeTeams(room).filter((t) => !t.isAI);
      if (humans.every((t) => room.retentionConfirmed.includes(t.code))) startAuction(room);
      return;
    }
    case 'forceStartAuction': {
      hostOnly(room, p);
      if (room.phase !== 'retention') fail('Not in retention phase');
      for (const t of activeTeams(room)) if (!room.retentionConfirmed.includes(t.code)) confirmRetention(room, t, []);
      return startAuction(room);
    }
    case 'bid': return placeBid(room, team(), action.amount);
    case 'pass': return passLot(room, team());
    case 'closeLot': hostOnly(room, p); if (room.rtm) fail('RTM decision pending'); return closeLot(room);
    case 'simulateLot': hostOnly(room, p); return simulateLot(room);
    case 'simulateToEnd': {
      hostOnly(room, p);
      let guard = 0;
      while (room.phase === 'auction' && guard++ < 600) simulateLot(room);
      if (room.phase === 'recall_nominate') {
        for (const t of activeTeams(room)) if (!room.recallSubmitted.includes(t.code)) {
          room.recallNominations[t.code] = room.unsold.slice(0, 5); room.recallSubmitted.push(t.code);
        }
        maybeStartRecallAuction(room);
        guard = 0;
        while (room.phase === 'auction' && guard++ < 100) simulateLot(room);
      }
      return;
    }
    case 'rtmDecision': return rtmDecision(room, team(), action.decision);
    case 'rtmRaise': return rtmRaise(room, team(), action.amount ?? null);
    case 'rtmMatch': return rtmMatch(room, team(), !!action.match);
    case 'nominateRecall': {
      if (room.phase !== 'recall_nominate') fail('Recall nominations are not open');
      const t = team();
      const ids = [...new Set(action.playerIds || [])];
      if (ids.length > 5) fail('Maximum 5 recall nominations');
      for (const id of ids) if (!room.unsold.includes(id)) fail('Only unsold players can be nominated');
      room.recallNominations[t.code] = ids;
      if (!room.recallSubmitted.includes(t.code)) room.recallSubmitted.push(t.code);
      log(room, `${t.code} nominated ${ids.length} unsold player(s) for recall.`);
      return maybeStartRecallAuction(room);
    }
    case 'importStats': hostOnly(room, p); return importStats(room, action.rows);
    default: fail('Unknown action');
  }
}

// ---------- timers ----------
setInterval(() => {
  for (const room of rooms.values()) {
    try {
      let changed = false;
      if (room.phase === 'trading' && room.tradingDeadline && now() >= room.tradingDeadline) { closeTrading(room); changed = true; }
      if (room.rtm && now() >= room.rtm.deadline) {
        const r = room.rtm;
        if (r.stage === 'offer') rtmDecision(room, room.teams[r.former], 'decline');
        else if (r.stage === 'raise') rtmRaise(room, room.teams[r.winner], null);
        else rtmMatch(room, room.teams[r.former], false);
        changed = true;
      } else if (room.phase === 'auction' && room.lot && !room.rtm && now() >= room.lot.deadline) {
        closeLot(room); changed = true;
      }
      if (changed) touch(room);
    } catch (e) { console.error('[tick]', room.code, e.message); }
  }
}, 300);
setInterval(() => { for (const room of rooms.values()) { try { aiTick(room); } catch (e) { console.error('[ai]', e.message); } } }, 900);

// ---------- HTTP API ----------
const ipHits = new Map();
app.use('/api', (req, res, next) => {
  const key = req.ip; const t = now();
  const hits = (ipHits.get(key) || []).filter((x) => t - x < 60000);
  if (hits.length > 300) return res.status(429).json({ error: 'Too many requests — slow down' });
  hits.push(t); ipHits.set(key, hits); next();
});
app.get('/health', (req, res) => res.json({ ok: true, rooms: rooms.size, players: PLAYERS.length, db: pgPool ? 'postgres' : 'memory', uptimeSec: Math.round(process.uptime()) }));
app.get('/api/catalog', (req, res) => res.json({ teams: TEAMS, players: PLAYERS, timerOptions: TIMER_OPTIONS, purse: PURSE }));
function getRoom(code) { const room = rooms.get(String(code || '').toUpperCase()); if (!room) fail('Room not found — check the code', 404); return room; }
app.post('/api/rooms', (req, res, next) => {
  try {
    const { room, participant, secret: sec } = createRoom(req.body || {});
    res.status(201).json({ code: room.code, participantId: participant.id, secret: sec, state: publicState(room) });
  } catch (e) { next(e); }
});
app.post('/api/rooms/:code/join', (req, res, next) => {
  try {
    const room = getRoom(req.params.code);
    const { participant, secret: sec } = addParticipant(room, req.body || {});
    touch(room);
    res.status(201).json({ code: room.code, participantId: participant.id, secret: sec, state: publicState(room) });
  } catch (e) { next(e); }
});
app.get('/api/rooms/:code', (req, res, next) => { try { res.json({ state: publicState(getRoom(req.params.code)) }); } catch (e) { next(e); } });
app.post('/api/rooms/:code/action', (req, res, next) => {
  try {
    const room = getRoom(req.params.code);
    const p = auth(room, req.body.participantId, req.body.secret);
    throttle(p);
    dispatch(room, p, req.body.action);
    touch(room);
    res.json({ state: publicState(room) });
  } catch (e) { next(e); }
});
function throttle(p) {
  const t = now();
  if (t - p.lastActionAt < 25) fail('Too fast — wait a moment', 429);
  p.lastActionAt = t;
}
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: err.message || 'Server error' });
});

// ---------- Socket.IO ----------
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: false }, maxHttpBufferSize: 1e6 });
io.on('connection', (socket) => {
  let bound = null;
  const bind = (room, p) => { bound = { room, p }; socket.join(room.code); p.connected = true; };
  socket.on('createRoom', (payload, ack) => {
    try { const { room, participant, secret: sec } = createRoom(payload || {}); bind(room, participant); ack?.({ ok: true, code: room.code, participantId: participant.id, secret: sec, state: publicState(room) }); }
    catch (e) { ack?.({ ok: false, error: e.message }); }
  });
  socket.on('joinRoom', (payload, ack) => {
    try { const room = getRoom(payload?.code); const { participant, secret: sec } = addParticipant(room, payload || {}); bind(room, participant); touch(room); ack?.({ ok: true, code: room.code, participantId: participant.id, secret: sec, state: publicState(room) }); }
    catch (e) { ack?.({ ok: false, error: e.message }); }
  });
  socket.on('reconnectRoom', (payload, ack) => {
    try { const room = getRoom(payload?.code); const p = auth(room, payload.participantId, payload.secret); bind(room, p); touch(room); ack?.({ ok: true, state: publicState(room) }); }
    catch (e) { ack?.({ ok: false, error: e.message }); }
  });
  socket.on('action', (action, ack) => {
    try {
      if (!bound) fail('Join a room first', 401);
      throttle(bound.p);
      dispatch(bound.room, bound.p, action);
      touch(bound.room);
      ack?.({ ok: true, state: publicState(bound.room) });
    } catch (e) { ack?.({ ok: false, error: e.message }); }
  });
  socket.on('chat', (text, ack) => {
    try {
      if (!bound) fail('Join a room first', 401);
      throttle(bound.p);
      const msg = String(text || '').trim().slice(0, 200);
      if (!msg) fail('Empty message');
      io.to(bound.room.code).emit('chat', { name: bound.p.name, team: bound.p.teamCode, text: msg, at: now() });
      ack?.({ ok: true });
    } catch (e) { ack?.({ ok: false, error: e.message }); }
  });
  socket.on('react', (emoji, ack) => {
    try {
      if (!bound) fail('Join a room first', 401);
      const allowed = ['🔥', '💰', '🔨', '👏', '😮'];
      if (!allowed.includes(emoji)) fail('Invalid reaction');
      io.to(bound.room.code).emit('react', { name: bound.p.name, emoji });
      ack?.({ ok: true });
    } catch (e) { ack?.({ ok: false, error: e.message }); }
  });
  socket.on('disconnect', () => { if (bound) { bound.p.connected = false; touch(bound.room); } });
});

await initDb();
server.listen(PORT, () => console.log(`IPL Auction Simulator listening on :${PORT} (${PLAYERS.length} players)`));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 5000).unref(); });
