/* IPL Auction Simulator — public multiplayer client (original design) */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cr = (n) => '₹' + Number(n).toFixed(2).replace(/\.00$/, '') + ' Cr';
let catalog = { teams: [], players: [], timerOptions: [3,5,8,12,14,18,20,25,30] };
let P = {}; let T = {};
let state = null; let session = null; let socket = null;
let soundOn = localStorage.getItem('iplSound') !== 'off';
let lastSoldSeq = null; let shownPlayers = 72; let audioCtx = null;

function notice(msg, error) {
  const n = $('notice'); n.textContent = msg; n.className = 'notice' + (error ? ' error' : '');
  clearTimeout(notice.t); notice.t = setTimeout(() => n.classList.add('hidden'), 4200);
}
function beep(freq = 660, dur = 0.12, type = 'sine', gain = 0.08) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq; g.gain.value = gain;
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
  } catch {}
}
function playTheme(teamCode) {
  const notes = (T[teamCode]?.theme) || [523, 659, 784];
  notes.forEach((f, i) => setTimeout(() => beep(f, 0.34, 'triangle', 0.12), i * 170));
  setTimeout(() => beep(1568, 0.5, 'sine', 0.06), notes.length * 170);
}
$('soundBtn').textContent = soundOn ? '🔊' : '🔇';
$('soundBtn').onclick = () => { soundOn = !soundOn; localStorage.setItem('iplSound', soundOn ? 'on' : 'off'); $('soundBtn').textContent = soundOn ? '🔊' : '🔇'; if (soundOn) beep(880); };

document.querySelectorAll('.tab').forEach((b) => b.onclick = () => showTab(b.dataset.tab));
function showTab(name) {
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  for (const t of ['home', 'game', 'players', 'squad', 'results']) $('tab-' + t).classList.toggle('hidden', t !== name);
  if (name === 'players') renderPlayers();
  if (name === 'squad') renderSquad();
  if (name === 'results') renderResults();
}

async function loadCatalog() {
  catalog = await (await fetch('/api/catalog')).json();
  P = Object.fromEntries(catalog.players.map((p) => [p.id, p]));
  T = Object.fromEntries(catalog.teams.map((t) => [t.code, t]));
  const teamOpts = catalog.teams.map((t) => `<option value="${t.code}">${t.code} — ${esc(t.name)}</option>`).join('');
  $('hostTeam').innerHTML = teamOpts; $('joinTeam').innerHTML = teamOpts; $('squadTeam').innerHTML = teamOpts;
  $('cfgTimer').innerHTML = catalog.timerOptions.map((s) => `<option value="${s}" ${s === 14 ? 'selected' : ''}>${s} seconds</option>`).join('');
  $('playerCount').textContent = `(${catalog.players.length} players)`;
  const q = new URLSearchParams(location.search);
  if (q.get('room')) { $('joinCode').value = q.get('room').toUpperCase(); showTab('home'); notice('Invite link mila! Naam daalo aur join karo 🏏'); }
  if (q.get('spectate') === '1') { $('joinSpectate').checked = true; $('joinTeamWrap').classList.add('hidden'); }
}
$('joinSpectate').onchange = (e) => $('joinTeamWrap').classList.toggle('hidden', e.target.checked);

function connect() {
  socket = io({ transports: ['websocket', 'polling'] });
  socket.on('state', (s) => setState(s));
  socket.on('chat', (m) => {
    const box = document.getElementById('chatBox');
    if (!box) return;
    const div = document.createElement('div');
    div.innerHTML = `<b>${esc(m.name)}${m.team ? ' (' + esc(m.team) + ')' : ''}:</b> ${esc(m.text)}`;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  });
  socket.on('react', (r) => {
    notice(`${r.name} reacted ${r.emoji}`);
  });
  socket.on('connect', () => {
    if (session) socket.emit('reconnectRoom', session, (r) => { if (r.ok) setState(r.state); else { session = null; localStorage.removeItem('iplSession'); } });
  });
  socket.on('disconnect', () => notice('Connection gaya — reconnect try ho raha hai, auction safe hai…', true));
  const sendChat = () => {
    const inp = document.getElementById('chatInput');
    if (!inp || !inp.value.trim()) return;
    const txt = inp.value.trim();
    inp.value = '';
    socket.emit('chat', txt, (res) => { if (res && !res.ok) notice(res.error, true); });
  };
  document.getElementById('chatSendBtn')?.addEventListener('click', sendChat);
  document.getElementById('chatInput')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChat(); });
  document.getElementById('reactBar')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.react-btn');
    if (btn) socket.emit('react', btn.dataset.emoji);
  });
}
function emit(event, payload) {
  return new Promise((resolve) => {
    if (!socket?.connected) return resolve({ ok: false, error: 'Server se connect nahi ho raha — page refresh karo' });
    socket.emit(event, payload, resolve);
  });
}
async function act(action) {
  const r = await emit('action', action);
  if (!r.ok) notice(r.error || 'Kuch gadbad ho gayi', true);
  else if (r.state) setState(r.state);
  return r;
}
function saveSession(code, participantId, secret) {
  session = { code, participantId, secret };
  localStorage.setItem('iplSession', JSON.stringify(session));
}
$('createBtn').onclick = async () => {
  const r = await emit('createRoom', {
    name: $('hostName').value, teamCode: $('hostTeam').value,
    config: {
      mode: $('cfgMode').value, timerSec: Number($('cfgTimer').value),
      sitOut: $('cfgSitOut').checked, aiFill: $('cfgAiFill').checked,
      rtmEnabled: $('cfgRtm').checked, rtmCardsMode: $('cfgRtmMode').value,
      rtmFixedCards: Number($('cfgRtmFixed').value), rtmTimerSec: Number($('cfgRtmTimer').value),
      finalRaise: $('cfgFinalRaise').checked,
    },
  });
  if (!r.ok) return notice(r.error, true);
  saveSession(r.code, r.participantId, r.secret); setState(r.state); showTab('game');
  notice(`Room ban gaya! Code: ${r.code} — invite link doston ko bhej do 🔗`);
};
$('joinBtn').onclick = async () => {
  const r = await emit('joinRoom', {
    code: $('joinCode').value.trim().toUpperCase(), name: $('joinName').value,
    teamCode: $('joinTeam').value, spectator: $('joinSpectate').checked,
  });
  if (!r.ok) return notice(r.error, true);
  saveSession(r.code, r.participantId, r.secret); setState(r.state); showTab('game');
  notice('Room join ho gaya! 🎉');
};

function me() { return state?.participants.find((p) => p.id === session?.participantId); }
function myTeamCode() { return me()?.teamCode; }
function inviteUrl(spectate) {
  return `${location.origin}${location.pathname}?room=${state.code}${spectate ? '&spectate=1' : ''}`;
}
async function copyText(text, msg) {
  try { await navigator.clipboard.writeText(text); notice(msg); }
  catch { prompt('Copy kar lo:', text); }
}
$('copyLinkBtn').onclick = () => copyText(inviteUrl(false), 'Invite link copy ho gaya 🔗');
$('spectateLinkBtn').onclick = () => copyText(inviteUrl(true), 'Spectate link copy ho gaya 👀');
$('copyMsgBtn').onclick = () => copyText(inviteMessage(), 'Invite message copy ho gaya 📋');
$('shareBtn').onclick = async () => {
  const data = { title: 'IPL Auction Simulator', text: inviteMessage(), url: inviteUrl(false) };
  if (navigator.share) { try { await navigator.share(data); return; } catch {} }
  copyText(inviteMessage() + '\n' + inviteUrl(false), 'Share sheet nahi mila — invite copy kar diya 📋');
};
function inviteMessage() {
  return `Bhai log, IPL Auction Simulator ready hai 🏏🔥\n₹150 Cr purse, 5-min trading, 2 retentions, RTM cards, 354 players, unsold recall!\nRoom code: ${state.code}\nApni team claim karke time par aa jana!`;
}

function setState(s) {
  const prevLot = state?.lot;
  state = s;
  if (lastSoldSeq === null) lastSoldSeq = s.soldSeq;
  else if (s.lastSold && s.soldSeq > lastSoldSeq) { lastSoldSeq = s.soldSeq; celebrate(s.lastSold); }
  if (s.lot && prevLot && s.lot.playerId === prevLot.playerId && s.lot.currentBid > prevLot.currentBid) beep(740, 0.09, 'square', 0.05);
  renderRoom();
}
function phaseText() {
  return { lobby: 'Lobby — doston ka wait ho raha hai', trading: '⏱️ Trading window live hai', retention: 'Retention list bharo', auction: state.lot?.round === 'recall' ? 'Unsold recall round' : '🔨 Live auction', recall_nominate: 'Unsold recall — 5 naam nominate karo', finished: '🏆 Auction khatm!' }[state.phase] || state.phase;
}
function initials(name) { return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase(); }
function playerCard(p, extra = '') {
  const team = T[p.formerTeam] || { color: '#334155', color2: '#0f172a' };
  const st = state?.stats?.[p.id];
  const art = st?.photoUrl ? `<img class="art" src="${esc(st.photoUrl)}" alt="${esc(p.name)}" loading="lazy">` : `<div class="art">${initials(p.name)}</div>`;
  return `<div class="playerCard" style="--c1:${team.color};--c2:${team.color2}" onclick="openProfile('${p.id}')">${art}
    <h3>${esc(p.name)}</h3>
    <span class="badge">${p.flag} ${esc(st?.nationality || p.nationality)}</span><span class="badge">${p.role}</span>
    <span class="badge">⭐ ${p.rating}</span><span class="badge">Base ${cr(p.basePrice)}</span>${extra}</div>`;
}
window.openProfile = (id) => {
  const p = P[id]; const st = state?.stats?.[id];
  const val = (v) => v === undefined || v === null || v === '' ? '—' : esc(v);
  const statBox = (label, v) => `<div>${label}<b>${val(v)}</b></div>`;
  $('profileBox').innerHTML = `
    <button class="ghost" style="float:right" onclick="document.getElementById('profileModal').classList.add('hidden')">✖</button>
    ${playerCard(p)}
    <p class="muted">Age: ${val(st?.age)} • Batting: ${val(st?.battingStyle)} • Bowling: ${val(st?.bowlingStyle)} • Former team: ${p.formerTeam || '—'}</p>
    ${st ? `<p class="muted">Stats source: ${esc(st.source)} • Updated: ${esc(st.updatedAt)}</p>`
         : '<p class="muted">📊 Real stats abhi import nahi hue — host CSV/JSON import karega toh yahan dikhenge. Fake numbers nahi dikhaye jaate.</p>'}
    <h3>🏏 Batting</h3><div class="statGrid">
      ${statBox('Matches', st?.matches)}${statBox('Innings', st?.innings)}${statBox('Runs', st?.runs)}${statBox('Highest', st?.highScore)}${statBox('Average', st?.battingAvg)}${statBox('Strike rate', st?.strikeRate)}${statBox('100s', st?.centuries)}${statBox('50s', st?.halfCenturies)}${statBox('4s', st?.fours)}${statBox('6s', st?.sixes)}
    </div>
    <h3>🎯 Bowling</h3><div class="statGrid">
      ${statBox('Matches', st?.matches)}${statBox('Overs', st?.overs)}${statBox('Wickets', st?.wickets)}${statBox('Average', st?.bowlingAvg)}${statBox('Economy', st?.economy)}${statBox('Best', st?.bestBowling)}${statBox('5-wicket hauls', st?.fiveWickets)}
    </div>`;
  $('profileModal').classList.remove('hidden');
};
$('profileModal').onclick = (e) => { if (e.target.id === 'profileModal') e.target.classList.add('hidden'); };

function celebrate(sold) {
  const p = P[sold.playerId]; const t = T[sold.team];
  playTheme(sold.team);
  const confetti = Array.from({ length: 60 }, (_, i) => `<div class="confetti" style="left:${Math.random() * 100}%;background:${[t.color, '#fbbf24', '#38bdf8', '#f472b6'][i % 4]};animation-delay:${Math.random() * 0.8}s"></div>`).join('');
  $('celebration').innerHTML = `${confetti}<div class="box" style="--c1:${t.color}">
    <div style="font-size:44px">🎉</div><h2>SOLD!</h2>
    <h3>${esc(p.name)}</h3><p><b>${sold.team}</b> — ${esc(t.name)}</p>
    <div class="bidNow">${cr(sold.price)}</div>
    <div class="rowBtns" style="justify-content:center">
      <button onclick="toggleSoundFromCelebration()">${soundOn ? '🔇 Mute' : '🔊 Unmute'}</button>
      <button class="primary" onclick="hideCelebration()">Skip ⏭️</button>
    </div></div>`;
  $('celebration').classList.remove('hidden');
  clearTimeout(celebrate.t); celebrate.t = setTimeout(hideCelebration, 4500);
}
window.hideCelebration = () => $('celebration').classList.add('hidden');
window.toggleSoundFromCelebration = () => { $('soundBtn').click(); hideCelebration(); };

function renderRoom() {
  if (!state) return;
  $('noRoom').classList.add('hidden'); $('roomView').classList.remove('hidden');
  $('roomCodeBig').textContent = state.code;
  $('phaseLabel').textContent = phaseText();
  $('participants').innerHTML = state.participants.map((p) =>
    `<span class="chip ${p.connected ? '' : 'off'}">${p.isHost ? '👑 ' : ''}${esc(p.name)} ${p.spectator ? '👀' : '• ' + p.teamCode}${p.connected ? '' : ' (offline)'}</span>`).join('');
  $('teamsStrip').innerHTML = Object.values(state.teams).map((t) => `
    <div class="teamRow" style="opacity:${t.active || state.phase === 'lobby' ? 1 : 0.4}">
      <span><b style="color:${T[t.code].color}">${t.code}</b> ${esc(t.ownerName || 'khaali')}${t.active ? '' : state.phase === 'lobby' ? '' : ' (sit out)'}</span>
      <span>${cr(t.purse)} • Squad ${t.squad.length}/25 • 🎴 RTM ${t.rtmCards}</span>
    </div>`).join('');
  $('feed').innerHTML = [...state.log].reverse().slice(0, 60).map((l) => `<div>${esc(l.text)}</div>`).join('');
  renderPhase();
  if (!$('tab-squad').classList.contains('hidden')) renderSquad();
  if (!$('tab-results').classList.contains('hidden')) renderResults();
}
function teamGrid() {
  return `<div class="teamGrid">${Object.values(state.teams).map((t) => `
    <div class="teamCard ${!t.active && state.phase !== 'lobby' ? 'inactive' : ''}">
      <div class="crest" style="background:${T[t.code].color}">${t.code}</div>
      <b>${esc(T[t.code].name)}</b><br><span class="muted">${esc(t.ownerName || 'Khaali hai')}</span><br>
      <span>${cr(t.purse)} • Squad ${t.squad.length}</span>
    </div>`).join('')}</div>`;
}
function countdown(deadline) {
  const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  return left;
}
function renderPhase() {
  const el = $('phasePanel'); const m = me(); const host = m?.isHost; const my = myTeamCode();
  if (state.phase === 'lobby') {
    el.innerHTML = `<div class="card"><h2>Lobby</h2>${teamGrid()}
      <p class="muted">Timer: <b>${state.config.timerSec}s</b> • ${state.config.sitOut ? 'Empty teams sit out ON' : 'AI fill ' + (state.config.aiFill ? 'ON' : 'OFF')} • RTM ${state.config.rtmEnabled ? 'ON' : 'OFF'}</p>
      ${host ? `<label>Bid timer badlo <select id="lobbyTimer">${catalog.timerOptions.map((s) => `<option ${s === state.config.timerSec ? 'selected' : ''} value="${s}">${s} seconds</option>`).join('')}</select></label>
      <button class="primary big" onclick="act({type:'start'})">🚀 Trading window shuru karo</button>`
      : '<p class="muted">Host ke start karne ka wait karo…</p>'}</div>`;
    const lt = $('lobbyTimer'); if (lt) lt.onchange = () => act({ type: 'setTimer', timerSec: Number(lt.value) });
    return;
  }
  if (state.phase === 'trading') {
    const mySquad = my ? state.teams[my].squad : [];
    const others = Object.values(state.teams).filter((t) => t.active && t.code !== my);
    el.innerHTML = `<div class="card"><h2>⏱️ Trading window — <span id="tradeClock"></span></h2>
      <p class="muted">Retention se pehle players + cash trade karo. Jo player retain karna hai, use ₹5 Cr mein rakh sakte ho!</p>
      ${my ? `<div class="grid2"><div>
        <label>Kis team se trade? <select id="tradeTo">${others.map((t) => `<option value="${t.code}">${t.code} — ${esc(t.ownerName || '')}</option>`).join('')}</select></label>
        <label>Tum kya doge? <select id="tradeGive">${mySquad.map((s) => `<option value="${s.playerId}">${esc(P[s.playerId].name)} (⭐${P[s.playerId].rating})</option>`).join('')}</select></label>
        <label>Badle mein kya chahiye? <select id="tradeGet"></select></label>
        <label>Saath mein cash (₹ Cr) <input id="tradeCash" type="number" min="0" step="0.5" value="0"></label>
        <button class="primary big" id="tradeBtn">Trade propose karo</button></div>
        <div><h3>Tumhari squad (${my})</h3>${mySquad.map((s) => `<div class="teamRow"><span>${esc(P[s.playerId].name)}</span><span>⭐${P[s.playerId].rating} • ${P[s.playerId].role}</span></div>`).join('')}</div></div>`
      : '<p class="muted">Spectator mode — trades live dikhenge.</p>'}
      <h3>Proposals</h3><div id="proposals">${state.proposals.length ? state.proposals.map((pr) => `
        <div class="teamRow"><span>${pr.from} → ${pr.to}: ${esc(P[pr.givePlayerId].name)}${pr.cash ? ' + ' + cr(pr.cash) : ''} ⇄ ${esc(P[pr.getPlayerId].name)}</span>
        <span>${pr.status === 'pending' && pr.to === my ? `<button onclick="act({type:'respondTrade',proposalId:'${pr.id}',accept:true})">✅ Accept</button> <button onclick="act({type:'respondTrade',proposalId:'${pr.id}',accept:false})">❌ Reject</button>` : '<b>' + pr.status + '</b>'}</span></div>`).join('') : '<p class="muted">Abhi koi proposal nahi.</p>'}</div>
      ${host ? `<button class="primary big" onclick="act({type:'closeTrading'})">Trading band karke retention par jao →</button>` : ''}
    </div>`;
    const fillGet = () => { const to = $('tradeTo')?.value; if (to) $('tradeGet').innerHTML = state.teams[to].squad.map((s) => `<option value="${s.playerId}">${esc(P[s.playerId].name)} (⭐${P[s.playerId].rating})</option>`).join(''); };
    if ($('tradeTo')) { $('tradeTo').onchange = fillGet; fillGet(); }
    if ($('tradeBtn')) $('tradeBtn').onclick = () => act({ type: 'proposeTrade', toTeam: $('tradeTo').value, givePlayerId: $('tradeGive').value, getPlayerId: $('tradeGet').value, cash: Number($('tradeCash').value) });
    return;
  }
  if (state.phase === 'retention') {
    const done = state.retentionConfirmed.includes(my);
    el.innerHTML = `<div class="card"><h2>Retention — max 2 players @ ₹5 Cr each</h2>
      <p class="muted">Confirm hue: ${state.retentionConfirmed.join(', ') || 'koi nahi'}</p>
      ${my && !done ? `<div class="checkList">${state.teams[my].squad.map((s) => `<label class="check"><input type="checkbox" class="retainBox" value="${s.playerId}"> ${esc(P[s.playerId].name)} (⭐${P[s.playerId].rating})</label>`).join('')}</div>
        <button class="primary big" id="retainBtn">Retention confirm karo</button>`
      : my ? '<p>✅ Tumhari retention confirm ho gayi. Baaki owners ka wait karo…</p>' : '<p class="muted">Spectator mode.</p>'}
      ${host ? `<button class="ghost" onclick="act({type:'forceStartAuction'})">Host: auction zabardasti shuru karo (pending = 0 retention)</button>` : ''}
    </div>`;
    if ($('retainBtn')) $('retainBtn').onclick = () => {
      const ids = [...document.querySelectorAll('.retainBox:checked')].map((x) => x.value);
      if (ids.length > 2) return notice('Maximum 2 players retain kar sakte ho', true);
      act({ type: 'confirmRetention', playerIds: ids });
    };
    return;
  }
  if (state.phase === 'recall_nominate') {
    const submitted = state.recallSubmitted.includes(my);
    el.innerHTML = `<div class="card"><h2>Unsold recall — 5 naam nominate karo</h2>
      <p class="muted">${state.unsold.length} unsold players hain. Submit hue: ${state.recallSubmitted.join(', ') || 'koi nahi'}</p>
      ${my && !submitted ? `<div class="checkList">${state.unsold.map((id) => `<label class="check"><input type="checkbox" class="recallBox" value="${id}"> ${esc(P[id].name)} (⭐${P[id].rating}, ${P[id].role})</label>`).join('')}</div>
        <button class="primary big" id="recallBtn">Nominations submit karo</button>`
      : '<p class="muted">Baaki owners ke nominations ka wait ho raha hai…</p>'}
    </div>`;
    if ($('recallBtn')) $('recallBtn').onclick = () => {
      const ids = [...document.querySelectorAll('.recallBox:checked')].map((x) => x.value);
      if (ids.length > 5) return notice('Maximum 5 naam nominate kar sakte ho', true);
      act({ type: 'nominateRecall', playerIds: ids });
    };
    return;
  }
  if (state.phase === 'finished') {
    el.innerHTML = `<div class="card"><h2>🏆 Auction khatm!</h2><p>Final squads aur results Results tab mein hain.</p>
      <button class="primary big" onclick="showTab('results')">Results dekho →</button></div>`;
    return;
  }
  // auction
  const lot = state.lot; if (!lot) { el.innerHTML = ''; return; }
  const p = P[lot.playerId];
  const next = lot.leader ? Math.round((lot.currentBid + (lot.currentBid < 0.5 ? 0.05 : lot.currentBid < 2 ? 0.1 : lot.currentBid < 5 ? 0.25 : lot.currentBid < 10 ? 0.5 : 1)) * 100) / 100 : p.basePrice;
  el.innerHTML = `
    <div class="bigTimer" id="bigTimer"><div>BIG BID TIMER • ${state.config.timerSec}S • LOT ${lot.seq}/${lot.total}${lot.round === 'recall' ? ' • RECALL' : ''}</div>
      <div class="secs" id="timerSecs">--</div><div>SECONDS LEFT</div>
      <div class="bar"><div class="fill" id="timerFill"></div></div></div>
    ${state.rtm ? rtmPanel() : ''}
    <div class="card"><div class="lot">
      <div>${playerCard(p)}</div>
      <div>
        <div class="muted">Current bid</div>
        <div class="bidNow">${lot.leader ? cr(lot.currentBid) : 'Koi bid nahi'}</div>
        <p>${lot.leader ? `Highest bidder: <b style="color:${T[lot.leader].color}">${lot.leader}</b>` : `Base price ${cr(p.basePrice)} — pehli bid lagao!`}
        ${state.releasedBy[p.id] ? `<br><span class="badge">RTM eligible: ${state.releasedBy[p.id]}</span>` : ''}</p>
        ${my && !state.rtm ? `<div class="bidBtns">
          <button class="primary" onclick="act({type:'bid'})">🔨 Bid ${cr(next)}</button>
          <input id="customBid" type="number" step="0.25" min="${next}" placeholder="Jump bid ₹Cr">
          <button onclick="act({type:'bid',amount:Number(document.getElementById('customBid').value)})">Jump bid</button>
          <button onclick="act({type:'pass'})">Pass</button></div>
          <p class="muted">Tumhari purse: ${cr(state.teams[my].purse)} • Squad ${state.teams[my].squad.length}/25 • RTM cards ${state.teams[my].rtmCards}</p>`
        : '<p class="muted">Spectator mode — bid nahi kar sakte, live dekho 👀</p>'}
        ${host ? `<div class="rowBtns"><button onclick="act({type:'closeLot'})">Host: lot band karo</button>
          <button onclick="act({type:'simulateLot'})">⏩ Lot simulate</button>
          <button onclick="if(confirm('Poora auction simulate kar dein? Tumhari team pass karegi.'))act({type:'simulateToEnd'})">⏩⏩ Auction simulate to end</button></div>` : ''}
        <h3>Bid history</h3>
        ${lot.history.length ? [...lot.history].reverse().map((h) => `<div class="teamRow"><span>${h.team}</span><span>${cr(h.amount)}</span></div>`).join('') : '<p class="muted">Abhi koi bid nahi.</p>'}
        <p class="muted">Pass kiye: ${lot.passes.join(', ') || 'koi nahi'}</p>
      </div>
    </div></div>`;
}
function rtmPanel() {
  const r = state.rtm; const p = P[r.playerId]; const my = myTeamCode();
  let controls = '<p class="muted">RTM decision ka wait ho raha hai…</p>';
  if (r.stage === 'offer' && my === r.former) controls = `<div class="bidBtns"><button class="primary" onclick="act({type:'rtmDecision',decision:'use'})">🎴 USE RTM</button><button onclick="act({type:'rtmDecision',decision:'decline'})">DECLINE RTM</button></div>`;
  if (r.stage === 'raise' && my === r.winner) controls = `<div class="bidBtns"><input id="rtmRaiseAmt" type="number" step="0.25" placeholder="Final raise ₹Cr (>${r.bid})"><button class="primary" onclick="act({type:'rtmRaise',amount:Number(document.getElementById('rtmRaiseAmt').value)})">Final raise karo</button><button onclick="act({type:'rtmRaise',amount:null})">Raise nahi karna</button></div>`;
  if (r.stage === 'match' && my === r.former) controls = `<div class="bidBtns"><button class="primary" onclick="act({type:'rtmMatch',match:true})">✅ MATCH FINAL BID ${cr(r.finalBid)}</button><button onclick="act({type:'rtmMatch',match:false})">DECLINE</button></div>`;
  return `<div class="rtm"><div>🎴 RIGHT TO MATCH</div><h2>${esc(p.name)}</h2>
    <p>Purani team <b>${r.former}</b> (RTM cards: ${state.teams[r.former].rtmCards}, purse ${cr(state.teams[r.former].purse)}) •
    Winning team <b>${r.winner}</b> • Bid ${cr(r.bid)}${r.finalBid ? ' • Final raise ' + cr(r.finalBid) : ''}</p>
    <p class="phase" id="rtmClock"></p>${controls}</div>`;
}
setInterval(() => {
  if (!state) return;
  const tc = $('tradeClock');
  if (tc && state.tradingDeadline) { const s = countdown(state.tradingDeadline); tc.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} bacha hai`; }
  const rc = $('rtmClock');
  if (rc && state.rtm) rc.textContent = `Decision ke liye ${countdown(state.rtm.deadline)}s bache hain`;
  const secs = $('timerSecs');
  if (secs && state.lot && !state.rtm) {
    const leftMs = Math.max(0, state.lot.deadline - Date.now());
    const s = Math.ceil(leftMs / 1000);
    secs.textContent = s;
    $('timerFill').style.width = Math.min(100, (leftMs / (state.config.timerSec * 1000)) * 100) + '%';
    $('bigTimer').classList.toggle('urgent', s <= 3);
    if (s <= 3 && s > 0 && secs.dataset.last !== String(s)) { secs.dataset.last = String(s); beep(980, 0.07, 'square', 0.04); }
  } else if (secs && state.rtm) { secs.textContent = 'RTM'; $('timerFill').style.width = '100%'; }
}, 200);

// players tab
function filteredPlayers() {
  const q = $('pSearch').value.toLowerCase(); const role = $('pRole').value; const origin = $('pOrigin').value;
  let list = catalog.players.filter((p) => (!q || p.name.toLowerCase().includes(q)) && (!role || p.role === role)
    && (!origin || (origin === 'os') === p.overseas));
  const sort = $('pSort').value;
  list.sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'base' ? b.basePrice - a.basePrice : b.rating - a.rating);
  return list;
}
function renderPlayers() {
  const list = filteredPlayers();
  $('playerGrid').innerHTML = list.slice(0, shownPlayers).map((p) => playerCard(p)).join('') || '<p class="muted">Koi player nahi mila.</p>';
  $('morePlayers').classList.toggle('hidden', list.length <= shownPlayers);
}
['pSearch', 'pRole', 'pOrigin', 'pSort'].forEach((id) => $(id).addEventListener('input', () => { shownPlayers = 72; renderPlayers(); }));
$('morePlayers').onclick = () => { shownPlayers += 72; renderPlayers(); };

function parseCsv(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const keys = head.split(',').map((k) => k.trim());
  return lines.filter(Boolean).map((line) => {
    const vals = line.split(',').map((v) => v.trim());
    const row = {}; keys.forEach((k, i) => { const v = vals[i]; row[k] = v !== '' && !isNaN(Number(v)) ? Number(v) : v; });
    return row;
  });
}
$('importBtn').onclick = async () => {
  if (!state) return notice('Pehle room banao/join karo — stats room mein import hote hain', true);
  const file = $('statsFile').files[0];
  if (!file) return notice('CSV ya JSON file chuno', true);
  const text = await file.text();
  let rows;
  try { rows = file.name.endsWith('.json') ? JSON.parse(text) : parseCsv(text); }
  catch { return notice('File parse nahi hui — format check karo', true); }
  const r = await act({ type: 'importStats', rows: Array.isArray(rows) ? rows : rows.rows });
  if (r.ok) notice('Stats import ho gaye 📊');
};

// squad + results
function renderSquad() {
  const code = $('squadTeam').value || myTeamCode() || 'CSK';
  if (!state) { $('squadSummary').innerHTML = '<p class="muted">Pehle room join karo.</p>'; $('squadGrid').innerHTML = ''; return; }
  const t = state.teams[code]; const role = $('squadRole').value;
  const counts = {};
  t.squad.forEach((s) => { const r = P[s.playerId].role; counts[r] = (counts[r] || 0) + 1; });
  $('squadSummary').innerHTML = `<p><b style="color:${T[code].color}">${code}</b> ${esc(t.ownerName || '')} • Purse bacha ${cr(t.purse)} • Kharcha ${cr(t.spent)} • Squad ${t.squad.length}/25 • Overseas ${t.squad.filter((s) => P[s.playerId].overseas).length}/8 • RTM cards ${t.rtmCards} (used ${t.rtmUsed})<br>
    <span class="muted">${Object.entries(counts).map(([r, n]) => `${r}: ${n}`).join(' • ')}</span></p>`;
  $('squadGrid').innerHTML = t.squad.filter((s) => !role || P[s.playerId].role === role)
    .map((s) => playerCard(P[s.playerId], `<span class="badge">${s.how} • ${cr(s.price)}</span>`)).join('') || '<p class="muted">Squad khaali hai.</p>';
}
$('squadTeam').onchange = renderSquad; $('squadRole').onchange = renderSquad;
function summaryText() {
  if (!state) return '';
  const lines = [`IPL Auction Simulator — Room ${state.code}`, ''];
  for (const t of Object.values(state.teams).filter((x) => x.active)) {
    lines.push(`${t.code} (${t.ownerName || ''}) — purse bacha ${cr(t.purse)}, kharcha ${cr(t.spent)}, squad ${t.squad.length}`);
    t.squad.forEach((s) => lines.push(`  • ${P[s.playerId].name} — ${cr(s.price)} (${s.how})`));
    lines.push('');
  }
  return lines.join('\n');
}
function renderResults() {
  if (!state) return;
  const sold = [...state.sold].sort((a, b) => b.price - a.price);
  const bestValue = [...state.sold].filter((s) => s.price > 0).sort((a, b) => (P[b.playerId].rating / b.price) - (P[a.playerId].rating / a.price)).slice(0, 5);
  $('resultsBody').innerHTML = `
    <h3>Team spending</h3><table><tr><th>Team</th><th>Owner</th><th>Kharcha</th><th>Purse bacha</th><th>Squad</th><th>RTM used</th></tr>
    ${Object.values(state.teams).filter((t) => t.active).map((t) => `<tr><td><b style="color:${T[t.code].color}">${t.code}</b></td><td>${esc(t.ownerName || '')}</td><td>${cr(t.spent)}</td><td>${cr(t.purse)}</td><td>${t.squad.length}</td><td>${t.rtmUsed}</td></tr>`).join('')}</table>
    <h3>Sabse mehange players</h3>${sold.slice(0, 10).map((s) => `<div class="teamRow"><span>${esc(P[s.playerId].name)} → ${s.team}${s.how === 'rtm' ? ' (RTM)' : ''}</span><span>${cr(s.price)}</span></div>`).join('') || '<p class="muted">Abhi koi sold nahi.</p>'}
    <h3>Best value purchases</h3>${bestValue.map((s) => `<div class="teamRow"><span>${esc(P[s.playerId].name)} → ${s.team} (⭐${P[s.playerId].rating})</span><span>${cr(s.price)}</span></div>`).join('') || '<p class="muted">—</p>'}
    <h3>RTM history</h3>${state.rtmHistory.length ? state.rtmHistory.map((r) => `<div class="teamRow"><span>${esc(P[r.playerId].name)}: ${r.former} vs ${r.winner} — ${r.decision}</span><span>${r.finalTeam} ${cr(r.finalPrice)}</span></div>`).join('') : '<p class="muted">Koi RTM decision nahi hua.</p>'}
    <h3>Sold (${state.sold.length})</h3>${sold.map((s) => `<div class="teamRow"><span>${esc(P[s.playerId].name)} → ${s.team}</span><span>${cr(s.price)}</span></div>`).join('')}
    <h3>Unsold (${state.unsold.length})</h3><p class="muted">${state.unsold.map((id) => esc(P[id].name)).join(', ') || 'koi nahi'}</p>`;
}
$('downloadSummary').onclick = () => {
  const blob = new Blob([summaryText()], { type: 'text/plain' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ipl-auction-squad-summary.txt'; a.click();
};
$('copySummary').onclick = () => copyText(summaryText(), 'Summary copy ho gayi 📋');

(async () => {
  await loadCatalog();
  try { session = JSON.parse(localStorage.getItem('iplSession')); } catch {}
  connect();
  renderPlayers();
})();
