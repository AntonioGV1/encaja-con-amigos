// Salas de hasta 3 jugadores. Quien crea la sala manda: los demás le envían
// sus movimientos y él devuelve cómo quedó la mesa.
import { Peer } from 'peerjs';
import { hooks, api } from './juego.js';

const MAX = 3;
const COLORS = ['#ffc857', '#8ce9ff', '#7dff9a'];
const $ = id => document.getElementById(id);
const room = new URLSearchParams(location.search).get('sala');
// Solo para pruebas locales; en producción se usa el servidor público de PeerJS.
const server = import.meta.env.PUBLIC_PEER_HOST
  ? { host: import.meta.env.PUBLIC_PEER_HOST, port: Number(import.meta.env.PUBLIC_PEER_PORT), path: '/' }
  : {};

let me = 0;            // 0 = quien creó la sala
let hands = {};        // jugador -> pieza que está sujetando
let guests = new Map(); // jugador -> conexión (solo en el anfitrión)
let host = null;       // conexión al anfitrión (solo en invitados)
let game = 0, peer = null, link = '', lastSent = 0;

const broadcast = (msg, except) => guests.forEach((c, who) => { if (who !== except && c.open) c.send(msg); });
const sendHands = () => broadcast({ t: 'manos', hands });
const sendState = () => broadcast({ t: 'piezas', game, ...api.state() });
const showPlayers = n => {
  $('players').hidden = false;
  $('players').textContent = `${n}/${MAX} · eres el jugador ${me + 1}`;
};

const holder = g => Object.keys(hands).map(Number).find(who => who !== me && api.group(hands[who]) === g);
hooks.canGrab = i => holder(api.group(i)) === undefined;
hooks.busy = g => Object.values(hands).some(i => api.group(i) === g);
hooks.color = i => {
  const who = holder(api.group(i));
  return who === undefined ? null : COLORS[who];
};
hooks.grab = i => {
  if (host) { hands[me] = i; host.send({ t: 'agarrar', game, i }); }
  else if (peer) { hands[0] = i; sendHands(); }
};
hooks.moving = (i, x, y) => {
  if (performance.now() - lastSent < 40) return;
  lastSent = performance.now();
  if (host) host.send({ t: 'mover', game, i, x, y });
  else broadcast({ t: 'mover', game, i, x, y });
};
hooks.release = i => {
  delete hands[me];
  if (!host) { if (peer) sendHands(); return false; }
  const [x, y] = api.pos(i);
  host.send({ t: 'soltar', game, i, x, y });
  return true;
};
hooks.changed = () => { if (peer && !host && api.ready()) sendState(); };
hooks.newGame = () => {
  if (!peer || host) return;
  game++; hands = {};
  broadcast({ t: 'juego', game, snap: api.snapshot() });
  sendHands();
};

// ---- Anfitrión ----
function onGuest(conn) {
  conn.on('open', () => {
    const who = [1, 2].find(n => !guests.has(n));
    if (!who) { conn.send({ t: 'lleno' }); return; }
    guests.set(who, conn);
    conn.send({ t: 'hola', who });
    if (api.ready()) conn.send({ t: 'juego', game, snap: api.snapshot() });
    broadcast({ t: 'jugadores', n: guests.size + 1 });
    sendHands(); showPlayers(guests.size + 1);
    api.say(`Entró el jugador ${who + 1}.`);

    conn.on('data', m => {
      if (m.game !== game || !(m.i >= 0 && m.i < api.count())) return;
      const taken = Object.entries(hands).some(([w, i]) => Number(w) !== who && api.group(i) === api.group(m.i));
      if (taken) { conn.send({ t: 'no' }); conn.send({ t: 'piezas', game, ...api.state() }); return; }
      if (m.t === 'agarrar') { hands[who] = m.i; sendHands(); sendState(); }
      if (m.t === 'mover') { api.moveTo(m.i, m.x, m.y); broadcast(m, who); }
      if (m.t === 'soltar') {
        delete hands[who];
        api.moveTo(m.i, m.x, m.y);
        api.settle(m.i); // une las piezas y avisa a todos
        sendHands();
      }
    });
    const leave = () => {
      if (guests.get(who) !== conn) return;
      guests.delete(who); delete hands[who];
      broadcast({ t: 'jugadores', n: guests.size + 1 });
      sendHands(); showPlayers(guests.size + 1);
      api.say(`Salió el jugador ${who + 1}.`);
    };
    conn.on('close', leave);
    conn.on('error', leave);
  });
}

async function copyLink() {
  try { await navigator.clipboard.writeText(link); api.say('Enlace copiado. Pásaselo a tus amigos.'); }
  catch { api.say('Copia este enlace y pásaselo a tus amigos: ' + link); }
}

function createRoom() {
  const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('');
  $('online').disabled = true;
  api.say('Creando la sala…');
  peer = new Peer('encaja-' + code, server);
  peer.on('open', () => {
    link = `${location.origin}${location.pathname}?sala=${code}`;
    $('online').disabled = false;
    $('online').textContent = 'Copiar enlace';
    showPlayers(1); copyLink();
  });
  peer.on('connection', onGuest);
  peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
  peer.on('error', () => {
    if (link) return;
    peer.destroy(); peer = null;
    $('online').disabled = false;
    api.say('No se pudo crear la sala. Revisa tu internet e inténtalo otra vez.');
  });
}

// ---- Invitado ----
function joinRoom() {
  hooks.guest = true;
  // Solo quien creó la sala cambia la foto, las piezas o reinicia.
  document.querySelectorAll('[data-n], #imgs button, #order, #again, #file').forEach(el => (el.disabled = true));
  $('file').closest('label').classList.add('off');
  $('replay').hidden = true;
  $('online').textContent = 'Salir de la sala';
  $('online').onclick = () => (location.href = location.pathname);

  const fail = text => api.say(text);
  let queue = Promise.resolve(), full = false;
  async function handle(m) {
    if (m.t === 'hola') { me = m.who; showPlayers(me + 1); }
    if (m.t === 'jugadores') showPlayers(m.n);
    if (m.t === 'lleno') { full = true; fail('La sala ya tiene 3 jugadores.'); }
    if (m.t === 'juego') { game = m.game; hands = {}; await api.load(m.snap); api.say('¡Ya estás en la sala! Armen juntos.'); }
    if (m.t === 'manos') hands = m.hands;
    if (m.t === 'no') { delete hands[me]; api.cancelDrag(); }
    if (m.game !== game || !api.ready()) return;
    if (m.t === 'mover' && api.group(m.i) !== api.group(api.dragging())) api.moveTo(m.i, m.x, m.y);
    if (m.t === 'piezas') api.apply(m);
  }

  peer = new Peer(server);
  peer.on('open', () => {
    host = peer.connect('encaja-' + room, { reliable: true });
    host.on('data', m => { queue = queue.then(() => handle(m)).catch(() => fail('Algo falló. Recarga la página.')); });
    host.on('close', () => { if (!full) fail('Se cerró la sala. Pide un enlace nuevo.'); });
  });
  peer.on('error', () => fail('No se pudo entrar. Revisa que quien creó la sala tenga la página abierta.'));
}

if (room) joinRoom();
else $('online').onclick = () => (peer ? copyLink() : createRoom());
