// End-to-end smoke test: boots the real server, drives HTTP + Socket.IO clients.
import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';

const PORT = 3107;
const BASE = `http://localhost:${PORT}`;
const server = spawn('node', ['src/server.js'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe'] });
let failures = 0;
const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`); if (!cond) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(path, body) {
  const res = await fetch(BASE + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  return { status: res.status, json: await res.json().catch(() => ({})) };
}
function sock() { return io(BASE, { transports: ['websocket'] }); }
async function emit(s, ev, payload) { await sleep(45); return new Promise((res) => s.emit(ev, payload, res)); }

try {
  for (let i = 0; i < 50; i++) { try { const h = await api('/health'); if (h.json.ok) break; } catch {} await sleep(200); }
  const health = await api('/health');
  check('health endpoint', health.json.ok && health.json.players >= 300, `${health.json.players} players, db=${health.json.db}`);
  const home = await (await fetch(BASE + '/')).text();
  check('homepage loads', home.includes('IPL Auction'));
  const catalog = (await api('/api/catalog')).json;
  check('catalog 354 players / 10 teams', catalog.players.length === 354 && catalog.teams.length === 10);
  const P = Object.fromEntries(catalog.players.map((p) => [p.id, p]));

  const badTimer = await api('/api/rooms', { name: 'Tester', teamCode: 'CSK', config: { timerSec: 7 } });
  check('invalid bid timer rejected', badTimer.status === 400, badTimer.json.error);

  // --- room 1: full flow ---
  const host = sock(); await sleep(300);
  const created = await emit(host, 'createRoom', { name: 'Shivam', teamCode: 'CSK', config: { timerSec: 30, sitOut: true } });
  check('create room (host CSK)', created.ok && created.code.length === 6, 'code ' + created.code);
  const code = created.code;
  const invite = `${BASE}/?room=${code}`; const spectate = `${BASE}/?room=${code}&spectate=1`;
  check('invite + spectate link format', invite.includes('?room=') && spectate.includes('spectate=1'));
  const invitePage = await (await fetch(invite)).text();
  check('invite link page loads', invitePage.includes('IPL Auction'));

  const guest = sock(); await sleep(200);
  const joined = await emit(guest, 'joinRoom', { code, name: 'Rahul', teamCode: 'MI', spectator: false });
  check('second participant joins (MI)', joined.ok);
  const spec = sock(); await sleep(200);
  const specJoined = await emit(spec, 'joinRoom', { code, name: 'Spectator', spectator: true });
  check('spectator joins', specJoined.ok);
  const dup = await api(`/api/rooms/${code}/join`, { name: 'Copy', teamCode: 'MI' });
  check('duplicate team claim rejected', dup.status === 409);

  let r = await emit(host, 'action', { type: 'setTimer', timerSec: 7 });
  check('setTimer invalid value rejected', !r.ok);
  r = await emit(host, 'action', { type: 'setTimer', timerSec: 14 });
  check('setTimer 14s accepted', r.ok && r.state.config.timerSec === 14);
  await emit(host, 'action', { type: 'setTimer', timerSec: 30 });

  r = await emit(host, 'action', { type: 'start' });
  check('start → trading, sit-out (only CSK+MI active)', r.ok && r.state.phase === 'trading'
    && Object.values(r.state.teams).filter((t) => t.active).length === 2);
  const cskCore = r.state.teams.CSK.squad.map((s) => s.playerId);
  const miCore = r.state.teams.MI.squad.map((s) => s.playerId);
  r = await emit(host, 'action', { type: 'proposeTrade', toTeam: 'MI', givePlayerId: cskCore[5], getPlayerId: miCore[5], cash: 2 });
  check('trade proposed (player + ₹2 Cr cash)', r.ok);
  const proposalId = r.state.proposals.at(-1).id;
  r = await emit(guest, 'action', { type: 'respondTrade', proposalId, accept: true });
  check('trade accepted, purse moved', r.ok && r.state.teams.CSK.purse === 148 && r.state.teams.MI.purse === 152
    && r.state.teams.CSK.squad.some((s) => s.playerId === miCore[5]));

  r = await emit(host, 'action', { type: 'closeTrading' });
  check('close trading → retention', r.ok && r.state.phase === 'retention');
  const cskSquad = r.state.teams.CSK.squad.map((s) => s.playerId);
  const miSquad = r.state.teams.MI.squad.map((s) => s.playerId);
  r = await emit(host, 'action', { type: 'confirmRetention', playerIds: [cskSquad[0]] });
  check('CSK retains 1 → 2 RTM cards', r.ok && r.state.teams.CSK.rtmCards === 2 && r.state.teams.CSK.purse === 143);
  r = await emit(guest, 'action', { type: 'confirmRetention', playerIds: [miSquad[0], miSquad[1]] });
  check('MI retains 2 → 1 RTM card, auction starts', r.ok && r.state.teams.MI.rtmCards === 1 && r.state.phase === 'auction',
    `pool ${r.state.pool.length}`);
  check('pool = 354 - 3 retained, no accelerated round', r.state.pool.length === 351);

  // stats import (host) + placeholder honesty
  const somePlayer = catalog.players[0];
  r = await emit(host, 'action', { type: 'importStats', rows: [{ name: somePlayer.name, matches: 100, runs: 3000, source: 'smoke-test', updatedAt: '2026-12-19' }] });
  check('host stats import stored with source', r.ok && r.state.stats[somePlayer.id].source === 'smoke-test');

  // bidding on first lot
  let st = r.state; const lotPlayer = P[st.lot.playerId];
  r = await emit(spec, 'action', { type: 'bid' });
  check('spectator bid rejected', !r.ok);
  r = await emit(host, 'action', { type: 'bid' });
  check('CSK opening bid at base price', r.ok && r.state.lot.leader === 'CSK' && r.state.lot.currentBid === lotPlayer.basePrice);
  r = await emit(guest, 'action', { type: 'bid', amount: lotPlayer.basePrice });
  check('low/duplicate bid rejected', !r.ok);
  r = await emit(guest, 'action', { type: 'bid', amount: lotPlayer.basePrice + 1 });
  check('MI jump bid accepted, timer reset', r.ok && r.state.lot.leader === 'MI' && r.state.lot.deadline > Date.now() + 25000);
  const miPurseBefore = r.state.teams.MI.purse;
  r = await emit(host, 'action', { type: 'pass' });
  // pass may trigger RTM if former team is CSK; handle either path
  if (r.state.rtm) {
    check('RTM offer triggered for former team', r.state.rtm.former === 'CSK');
    r = await emit(host, 'action', { type: 'rtmDecision', decision: 'decline' });
  }
  check('lot sold to MI, purse deducted', r.ok && r.state.sold.length >= 1 && r.state.teams.MI.purse < miPurseBefore,
    `sold ${r.state.sold.length}`);

  // reconnect with secret
  const host2 = sock(); await sleep(200);
  const rec = await emit(host2, 'reconnectRoom', { code, participantId: created.participantId, secret: created.secret });
  check('reconnect with participant secret', rec.ok && rec.state.code === code);
  const badRec = await emit(host2, 'reconnectRoom', { code, participantId: created.participantId, secret: 'wrong' });
  check('wrong secret rejected', !badRec.ok);
  check('secret hash not exposed in state', !JSON.stringify(rec.state).includes('secretHash'));

  // simulate to end (includes recall nominations if needed)
  r = await emit(host, 'action', { type: 'simulateToEnd' });
  if (r.state.phase === 'recall_nominate') {
    const unsold = r.state.unsold.slice(0, 5);
    await emit(host, 'action', { type: 'nominateRecall', playerIds: unsold });
    r = await emit(guest, 'action', { type: 'nominateRecall', playerIds: r.state.unsold.slice(0, 5) });
    if (r.state.phase === 'auction') r = await emit(host, 'action', { type: 'simulateToEnd' });
  }
  st = r.state;
  const accounted = st.sold.length + st.unsold.length + 3;
  check('auction finishes, all 354 accounted', st.phase === 'finished' && accounted === 354,
    `sold ${st.sold.length}, unsold ${st.unsold.length}, retained 3`);
  check('no negative purses', Object.values(st.teams).every((t) => t.purse >= 0));
  check('squad/overseas limits respected', Object.values(st.teams).filter((t) => t.active)
    .every((t) => t.squad.length <= 25 && t.squad.filter((s) => P[s.playerId].overseas).length <= 8));

  // --- room 2: deterministic RTM match path ---
  const h2 = sock(); await sleep(200);
  const c2 = await emit(h2, 'createRoom', { name: 'Host2', teamCode: 'CSK', config: { timerSec: 30 } });
  const g2 = sock(); await sleep(200);
  await emit(g2, 'joinRoom', { code: c2.code, name: 'Guest2', teamCode: 'MI' });
  await emit(h2, 'action', { type: 'start' });
  await emit(h2, 'action', { type: 'closeTrading' });
  let rr = await emit(h2, 'action', { type: 'confirmRetention', playerIds: [] }); // CSK retain 0 -> 3 RTM, all core released
  const mi2 = rr.state.teams.MI.squad.map((s) => s.playerId);
  rr = await emit(g2, 'action', { type: 'confirmRetention', playerIds: [mi2[0], mi2[1]] });
  let rtmDone = false;
  for (let i = 0; i < 400 && rr.state.phase === 'auction' && !rtmDone; i++) {
    const lot = rr.state.lot;
    if (rr.state.releasedBy[lot.playerId] === 'CSK' && !rr.state.rtm) {
      await emit(g2, 'action', { type: 'bid' });              // MI bids base
      rr = await emit(h2, 'action', { type: 'pass' });        // CSK passes -> close -> RTM offer
      if (rr.state.rtm?.stage === 'offer') {
        const cardsBefore = rr.state.teams.CSK.rtmCards;
        const purseBefore = rr.state.teams.CSK.purse;
        rr = await emit(h2, 'action', { type: 'rtmDecision', decision: 'use' });
        check('RTM USE → final raise stage', rr.ok && rr.state.rtm.stage === 'raise');
        const bid = rr.state.rtm.bid;
        rr = await emit(g2, 'action', { type: 'rtmRaise', amount: Math.round((bid + 0.5) * 100) / 100 });
        check('highest bidder final raise', rr.ok && rr.state.rtm.stage === 'match');
        rr = await emit(h2, 'action', { type: 'rtmMatch', match: true });
        check('RTM MATCH: card deducted, purse deducted, player to former team',
          rr.ok && rr.state.teams.CSK.rtmCards === cardsBefore - 1
          && rr.state.teams.CSK.purse === Math.round((purseBefore - bid - 0.5) * 100) / 100
          && rr.state.teams.CSK.squad.some((s) => s.playerId === lot.playerId && s.how === 'rtm'));
        rtmDone = true;
      }
    } else {
      rr = await emit(h2, 'action', { type: 'simulateLot' });
    }
  }
  check('RTM match path exercised', rtmDone);

  // --- room 3: timer expiry ---
  const h3 = sock(); await sleep(200);
  const c3 = await emit(h3, 'createRoom', { name: 'Host3', teamCode: 'RCB', config: { timerSec: 3, mode: 'solo' } });
  await emit(h3, 'action', { type: 'start' });
  await emit(h3, 'action', { type: 'closeTrading' });
  let r3 = await emit(h3, 'action', { type: 'confirmRetention', playerIds: [] });
  check('solo mode: 10 active teams (AI fill)', Object.values(r3.state.teams).filter((t) => t.active).length === 10);
  const firstLot = r3.state.lot.playerId;
  await sleep(4200);
  const after = await api(`/api/rooms/${c3.code}`);
  check('3s timer: lot progressed (AI bids reset timer / sold / unsold / RTM)', after.json.state.lot?.playerId !== firstLot || after.json.state.rtm || after.json.state.sold.length + after.json.state.unsold.length > 0 || (after.json.state.lot?.history.length || 0) > 0, `history ${after.json.state.lot?.history.length}, sold ${after.json.state.sold.length}, unsold ${after.json.state.unsold.length}`);

  const sim = await emit(h3, 'action', { type: 'simulateToEnd' });
  check('solo simulate-to-end finishes with AI purchases + recall', sim.ok && sim.state.phase === 'finished' && sim.state.sold.length > 100,
    `sold ${sim.state?.sold.length}, unsold ${sim.state?.unsold.length}, rtm decisions ${sim.state?.rtmHistory.length}`);
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASSED');
} catch (e) {
  console.error('TEST ERROR', e); failures++;
} finally {
  server.kill('SIGTERM');
  process.exit(failures ? 1 : 0);
}
