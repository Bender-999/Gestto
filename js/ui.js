/* Interfaz de La Hoja.
   Todo se pinta con render() a partir del estado S y se maneja con delegación de eventos:
   - data-set / data-id / data-val: cambia un valor (ver applySet).
   - data-act, data-view, data-scope, etc.: acciones concretas (ver el manejador de click). */
import * as L from './logic.js';
import {SAMPLE} from './sample.js';
import {PROMPT, PROMPT_CAL, PROMPT_FICHA, PROMPT_TAREAS, PROMPT_PROYECTO, PROMPT_TRABAJO} from './prompt.js';
import {openStore} from './storage.js';
import {esc, stepper, seg, chips, blocks, toggle, check, datePick, menu, slotsTrack, axis, bindSlots, parseHM, hm, slotWithHours, longDate, info as ayuda, bindInfo} from './controls.js';

const {LV, fmt, dec, toTime, toMin, allocate, objectives, subState, buildItems, dayBlocks, makeDay, slotsHours, studyHours} = L;

const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const dn = new Date(), TODAY = dn.getFullYear() + '-' + pad(dn.getMonth() + 1) + '-' + pad(dn.getDate());
const dayLabel = (d, o) => new Date(d + 'T00:00:00Z').toLocaleDateString('es-ES', {timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', ...o});
const chip = l => `<span class="chip c${l}">${LV[l]}</span>`;
const colorOf = sid => `var(--s${(S.app.order.indexOf(sid) % 6 + 6) % 6 + 1})`;
const sw = sid => `<span class="sw" style="background:${colorOf(sid)}"></span>`;
const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const PRIO = [{v: 1, label: 'Alta', dot: 'var(--accent)'}, {v: 2, label: 'Media', dot: 'var(--exam)'}, {v: 3, label: 'Baja', dot: 'var(--low)'}];
const PRIO4 = [{v: 1, label: 'A', title: 'Alta', dot: 'var(--accent)'}, {v: 2, label: 'M', title: 'Media', dot: 'var(--exam)'}, {v: 3, label: 'B', title: 'Baja', dot: 'var(--low)'}, {v: 0, label: 'F', title: 'Fuera del plan', dot: 'var(--muted)'}];
/* Horas en el mismo formato que el resto de tiempos: «4 h 45». */
const hTxt = x => x ? fmt(x * 60) : '0 h';
const hhT = x => hTxt(x);

let S = L.newState(), view = 'config', scope = 'general', expanded = new Set(), undo = null, month = TODAY.slice(0, 7);
let draft = {text: '', res: null, diffs: null}, confirmDel = false, props = null, parar = false, showExtra = false, planAdd = false, formErr = '', showArch = false, pEdit = null;
let pick = null, pickMonth = null, menuOpen = null, swF = {sid: '', k: '', p: '', b: ''}, slotEdit = null, dayPop = null;
/* Gráfico de días: preferencias de este dispositivo (cuántos días se ven). */
const UIK = 'la-hoja-ui';
const uiPref = (() => {try {return JSON.parse(localStorage.getItem(UIK) || '{}')} catch (e) {return {}}})();
const saveUi = () => {try {localStorage.setItem(UIK, JSON.stringify(uiPref))} catch (e) {}};
if (!uiPref.dev) {uiPref.dev = Math.random().toString(36).slice(2, 10); saveUi()} /* Identifica este dispositivo para los avisos. */
/* Sesión a pantalla completa: el recuadro de la sesión con sus botones, sin lo de debajo.
   Se entra y se sale tocando el cronómetro, o con Esc. */
let fsOn = false;
let sesNav = null, navNow = null;
function fsEnter() {
  fsOn = true; document.body.classList.add('fs-on'); render();
  const el = document.documentElement;
  try {if (el.requestFullscreen) el.requestFullscreen({navigationUI: 'hide'}).catch(() => {}); else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen()} catch (e) {}
}
function fsExit() {
  fsOn = false; document.body.classList.remove('fs-on'); render();
  try {if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (document.webkitFullscreenElement) document.webkitExitFullscreen()} catch (e) {}
}
document.addEventListener('fullscreenchange', () => {if (fsOn && !document.fullscreenElement) fsExit()});
let alertList = [], alertShown = new Set(), toastT = null, undoSnap = null;
let runItC = null, pKind = 'ficha', pSub = '', pjH = 4;
/* Añadir: pestaña, tipo de clase nueva y sus datos; panel de añadir tareas de una clase. */
let updOpen = false, uDraft = {text: '', res: null, prev: null}, uKeep = true;
let addTab = 'clase', nType = 'materia', nPend = '', nName = '', nMat = '', nFecha = '', tTgt = '', tMode = 'ia', tDraft = {text: '', res: null, diffs: null}, showDoneT = false;
const hOpen = new Set(); /* Días con la sección «Hechas» abierta. */
const LOADED = Date.now();
let chartN = [3, 7, 10, 14].includes(uiPref.n) ? uiPref.n : (innerWidth < 640 ? 7 : 14), chartStart = TODAY, chartAnim = '';
let dayView = null, doneAsk = null, moveAsk = null, selMode = false, selAsk = null;
const sel = new Set();
/* Filas de «Más ajustes» abiertas: siguen abiertas al volver a pintar. */
const moreOpen = new Set();
document.addEventListener('toggle', e => {const t = e.target; if (t.dataset && t.dataset.more) t.open ? moreOpen.add(t.dataset.more) : moreOpen.delete(t.dataset.more)}, true);
const exitSel = () => {selMode = false; selAsk = null; sel.clear()};
let ma = {sid: '', nom: '', min: 30, pri: 1, tipo: 'una'}, ex = {sid: '', nom: '', tipo: 'hoy', min: 30}, dvAdd = false;
const TIPO = [{v: 'una', label: 'Una vez'}, {v: 'dia', label: 'Cada día hasta acabarla'}];
let store = {kind: 'local'};

/* ---------- Pintado ---------- */
function render() {
  const a = document.activeElement && document.activeElement.id, al = allocate(S, TODAY);
  runItC = null;
  document.body.classList.toggle('simple', !!uiPref.simple);
  leaveScreen(uiPref.simple ? 's|' + sp : view + '|' + scope);
  /* Pie solo en la versión simplificada (para volver). En la completa, estos ajustes están en Configuración (moreCard). */
  $('modeSwitch').innerHTML = uiPref.simple ? '<button type="button" class="btn ghost sm" data-simple="off">Versión completa</button>' : '';
  $('modeSwitch').hidden = !uiPref.simple;
  if (uiPref.simple) {
    ['chart', 'scopes', 'tabs'].forEach(id => {$(id).hidden = true});
    $('overlay').innerHTML = '';
    renderSimple(al); renderAccount(); renderRunbar(); tick();
    enterScreen('s|' + sp);
    if (a && $(a) && $(a) !== document.activeElement) $(a).focus();
    return;
  }
  const ob = objectives(S, al), none = !S.app.order.length;
  if (view === 'plan') view = 'config';
  if (scope !== 'general' && scope !== 'nueva' && !S.subs[scope]) scope = 'general';
  const add = scope === 'nueva', foc = view === 'sesion' && !add;
  renderScopes();
  document.body.classList.toggle('foc', foc);
  $('scopes').hidden = false; $('chart').hidden = foc || none || add || scope !== 'general'; $('tabs').hidden = add || none;
  ['config', 'sesion', 'datos'].forEach(v => $('v-' + v).setAttribute('aria-selected', v === view));
  if (!foc) renderHead(al, ob);
  if (none && !add && !(view === 'config' && scope === 'general')) renderWelcome();
  else if (add) renderAdd();
  else if (view === 'sesion') renderSession(al);
  else if (view === 'datos') renderData();
  else if (scope === 'general') renderGeneral(al, ob);
  else renderSubject(al, ob);
  $('overlay').innerHTML = view === 'sesion' || scope === 'nueva' ? '' : dayViewModal(al);
  renderAccount(); renderRunbar();
  tick();
  placePill();
  enterScreen(view + '|' + scope);
  if (a && $(a) && $(a) !== document.activeElement) $(a).focus();
  if (slotEdit && slotEdit.focus) {const i = $('slotEditTxt'); if (i) {i.focus(); i.setSelectionRange(i.value.length, i.value.length)} slotEdit.focus = false}
}
/* Cambio de pantalla. placePill lleva la píldora a la pestaña elegida (se desliza si ya estaba a la
   vista). enterScreen hace subir una tras otra las tarjetas de la pantalla nueva, solo cuando cambia
   la pantalla (no al repintar la misma). */
let pillOn = false, lastScreen = null;
function placePill(anim = true) {
  const t = $('tabs'), p = $('tabPill'), b = t.querySelector('.tab[aria-selected=true]');
  if (t.hidden || !b || !b.offsetWidth) {pillOn = false; return}
  if (!anim || !pillOn) p.style.transition = 'none';
  p.style.width = b.offsetWidth + 'px'; p.style.height = b.offsetHeight + 'px';
  p.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop}px)`;
  t.classList.add('glide');
  if (!anim || !pillOn) {p.offsetWidth; p.style.transition = ''}
  pillOn = true;
}
/* La pantalla que se va: una copia quieta de lo que había se apaga encima mientras llega la nueva. */
function leaveScreen(key) {
  if (lastScreen === null || key === lastScreen || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  document.querySelectorAll('.sale').forEach(g => g.remove());
  [$('chart'), $('main')].forEach(e => {
    if (!e || e.hidden || !e.offsetParent || !e.childElementCount) return;
    const r = e.getBoundingClientRect(), g = e.cloneNode(true);
    g.removeAttribute('id'); g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
    g.className += ' sale'; g.inert = true; g.setAttribute('aria-hidden', 'true');
    Object.assign(g.style, {top: r.top + scrollY + 'px', left: r.left + scrollX + 'px', width: r.width + 'px'});
    g.addEventListener('animationend', () => g.remove(), {once: true});
    document.body.appendChild(g);
  });
}
function enterScreen(key) {
  if (key === lastScreen) return;
  const first = lastScreen === null; lastScreen = key;
  if (first) return;
  const els = [$('chart'), ...$('main').children].filter(e => e && !e.hidden && e.offsetParent !== null);
  els.forEach((e, i) => {
    e.classList.remove('entra'); e.style.animationDelay = Math.min(i, 3) * 70 + 'ms';
    e.offsetWidth; e.classList.add('entra');
    const end = ev => {if (ev.target !== e) return; e.removeEventListener('animationend', end); e.classList.remove('entra'); e.style.animationDelay = ''};
    e.addEventListener('animationend', end);
  });
}
addEventListener('resize', () => placePill(false));
if (document.fonts) document.fonts.ready.then(() => placePill(false));
/* Columna de la izquierda: General, asignaturas, proyectos y + Añadir. Se ordenan arrastrando. */
function renderScopes() {
  const today = new Date(TODAY + 'T00:00:00Z').toLocaleDateString('es-ES', {timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'short'});
  const item = id => {
    const s = S.subs[id], w = subState(S, s, TODAY), nx = s.tipo === 'proyecto' && !(s.pruebas || []).some(p => p.fecha) ? null : nextTest(s);
    const det = w === 'terminada' ? (s.tipo === 'trabajo' ? 'Entregado' : 'Terminada') : w === 'pausa' ? 'En pausa' : nx ? nx.p.nombre + ' · ' + dayLabel(nx.d, {weekday: undefined}) : s.tipo === 'proyecto' ? 'Proyecto' : w === 'sin-tareas' ? 'Sin tareas' : '';
    return `<button class="sn-i ${w === 'terminada' || w === 'pausa' ? 'wait' : ''} ${s.tipo === 'proyecto' ? 'proj' : s.tipo === 'trabajo' ? 'trab' : ''}" data-scope="${esc(id)}" aria-pressed="${scope === id}" draggable="true" data-sdrag="${esc(id)}">${sw(id)}<span class="sn-t"><span>${esc(s.nombre)}</span>${det ? `<small>${esc(det)}</small>` : ''}</span><i class="sn-grip" aria-hidden="true"></i></button>`;
  };
  const subs = S.app.order.filter(id => L.isMateria(S.subs[id])), prj = S.app.order.filter(id => S.subs[id].tipo === 'proyecto');
  /* La ayuda de ordenar va solo en el primer grupo que se ve. */
  const ordTip = k => S.app.order.length > 1 && k === (subs.length ? 'm' : prj.length ? 'p' : 't') ? ayuda('Arrastra para ordenarlas: el orden decide quién va antes si dos empatan.') : '';
  const trbAll = S.app.order.filter(id => S.subs[id].tipo === 'trabajo'), trbDone = trbAll.filter(id => L.finished(S, S.subs[id], TODAY) && id !== scope), trb = showDoneT ? trbAll : trbAll.filter(id => !trbDone.includes(id));
  $('scopes').innerHTML = `<div class="sn-brand"><b>La Hoja</b><small class="num">${today}</small></div>
   <button class="sn-i gen" data-scope="general" aria-pressed="${scope === 'general'}"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8" cy="8" r="2.4"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/></svg><span class="sn-t"><span>General</span></span></button>
   ${subs.length ? `<div class="sn-g"><span class="sn-l">Materias${ordTip('m')}</span>${subs.map(item).join('')}</div>` : ''}
   ${prj.length ? `<div class="sn-g"><span class="sn-l">Proyectos${ordTip('p')}</span>${prj.map(item).join('')}</div>` : ''}
   ${trbAll.length ? `<div class="sn-g"><span class="sn-l">Trabajos${ordTip('t')}</span>${trb.map(item).join('')}${trbDone.length ? `<button class="sn-more" data-showdonet="1">${showDoneT ? 'Ocultar entregados' : 'Entregados (' + trbDone.length + ')'}</button>` : ''}</div>` : ''}
   <button class="sn-add" data-scope="nueva" aria-pressed="${scope === 'nueva'}">+ Añadir</button>`;
}
/* Avisos de la sesión. Salen mientras La Hoja está abierta: dentro de la app si la estás
   mirando y, si has dado permiso, como notificación del sistema cuando está detrás o minimizada
   (útil en Windows; el iPhone para la app en segundo plano y no puede avisar). */
const canNotify = () => 'Notification' in window && !/iPhone|iPad|iPod/.test(navigator.userAgent);
function notifBlock() {
  if (!canNotify()) return '';
  const p = Notification.permission;
  let x;
  if (p === 'granted' && uiPref.notif !== false) x = '<span>Avisos del sistema activados con La Hoja abierta</span><button type="button" class="btn ghost sm" data-notif="test">Probar</button><button type="button" class="btn ghost sm" data-notif="off">Desactivar</button>';
  else if (p === 'denied') x = '<span>Los avisos del sistema están bloqueados para La Hoja en el navegador.</span>';
  else x = '<button type="button" class="btn ghost sm" data-notif="on">Avisar también con La Hoja minimizada</button>';
  return `<div class="push-opt">${x}</div>`;
}
/* Ajustes de este dispositivo (Configuración › General): versión simplificada y avisos. */
function deviceBlock() {
  return `<div class="dev-opt"><button type="button" class="btn ghost sm" data-simple="on">Usar la versión simplificada en este dispositivo</button>${notifBlock()}</div>`;
}
const deviceSub = () => {
  if (!canNotify()) return 'Versión completa';
  const p = Notification.permission;
  return 'Versión completa · ' + (p === 'granted' && uiPref.notif !== false ? 'Avisos del sistema activados' : p === 'denied' ? 'Avisos bloqueados' : 'Avisos solo dentro de la app');
};
function planAlerts() {alertList = L.alerts(S)}
function checkAlerts(now) {
  for (const x of alertList) if (x.at <= now && x.at > LOADED && x.at > now - 10 * 60000 && !alertShown.has(x.id)) {alertShown.add(x.id); fireAlert(x)}
}
function fireAlert(x) {
  const sys = canNotify() && Notification.permission === 'granted' && uiPref.notif !== false;
  if (sys && (document.hidden || !document.hasFocus())) {
    const o = {body: x.body, tag: x.kind, icon: 'icons/icon-192.png'};
    (navigator.serviceWorker ? navigator.serviceWorker.getRegistration() : Promise.resolve(null))
      .then(r => r ? r.showNotification(x.title, o) : new Notification(x.title, o)).catch(() => {});
  }
  showToast(x);
}
function showToast(x) {
  const el = $('toast'); clearTimeout(toastT);
  el.innerHTML = `<div class="toast" role="status"><div><b>${esc(x.title)}</b><span>${esc(x.body)}</span></div>${x.undo ? '<button type="button" class="btn ghost sm" data-undo="1">Deshacer</button>' : '<button type="button" class="btn ghost sm" data-toast="0" aria-label="Cerrar">Vale</button>'}</div>`;
  el.hidden = false; toastT = setTimeout(() => {el.hidden = true; el.innerHTML = ''; if (x.undo) undoSnap = null}, x.undo ? 7000 : 15000);
  if (!x.undo) try {navigator.vibrate && navigator.vibrate([180, 80, 180])} catch (e) {}
}
/* Marcar hechas a mano: la tarea sale de las listas y del gráfico, y unos segundos se puede deshacer.
   También se desmarca desde «Hechas», al final de cada día. */
function markWithUndo(list) {
  const snap = [];
  for (const [it, day, end] of list) {
    const s = S.subs[it.sid], ks = it.unit ? [...it.children, it.key] : [it.key];
    if (it.open) ks.push(it.taskKey);
    ks.forEach(k => snap.push({sid: it.sid, k, done: s.done[k], real: s.real[k]}));
    if (end) L.closeOpen(S, it, day, +s.real[it.key] || 0); else L.markDone(S, it, day, +s.real[it.key] || 0);
  }
  if (!list.length) return;
  undoSnap = snap;
  const one = list.length === 1 ? list[0][0] : null;
  showToast({title: one ? (one.open ? (list[0][2] ? 'Tarea acabada' : 'Hecha por hoy') : 'Tarea hecha') : list.length + ' tareas hechas', body: one ? one.subName + ' · ' + one.name : 'Están en «Hechas», al final de cada día.', undo: true});
}
function undoDone() {
  if (!undoSnap) return;
  if (undoSnap.ses) {
    const u = undoSnap, s = S.subs[u.sid];
    S.app.run = u.run; if (s && u.prog) Object.assign(s, u.prog);
    if (S.log[u.mk] && S.log[u.mk].length > u.n) S.log[u.mk].length = u.n;
    undoSnap = null; clearTimeout(toastT); $('toast').hidden = true; $('toast').innerHTML = ''; commit(); return;
  }
  for (const x of undoSnap) {const s = S.subs[x.sid]; if (!s) continue; if (x.done === undefined) delete s.done[x.k]; else s.done[x.k] = x.done; if (x.real === undefined) delete s.real[x.k]; else s.real[x.k] = x.real}
  undoSnap = null; clearTimeout(toastT); $('toast').hidden = true; $('toast').innerHTML = ''; commit();
}
/* Barra de la sesión: se ve en las demás pantallas mientras hay una sesión abierta. */
function renderRunbar() {
  const r = S.app.run, el = $('runbar'), onSes = uiPref.simple ? sp === 'sesion' : view === 'sesion';
  const show = !!r && !onSes && scope !== 'nueva';
  const enter = show && !document.body.classList.contains('has-runbar');
  document.body.classList.toggle('has-runbar', show);
  planAlerts();
  if (!show) {el.innerHTML = ''; el.hidden = true; return}
  const it = runItem(), ph = r.phase;
  const lbl = it && it.open ? 'Por hoy' : 'Hecha';
  const B = (act, t, cls = '') => `<button type="button" class="btn ${cls}" data-act="${act}">${t}</button>`;
  let b = '';
  if (ph === 'pause') b = B('unpause', 'Reanudar');
  else if (ph === 'break') b = B('resume', 'Reanudar') + B('next', lbl, 'alt');
  else if (ph === 'do') b = B('break', 'Descanso', 'alt') + B('next', lbl);
  el.hidden = false;
  el.innerHTML = `<div class="rb${enter ? ' rb-in' : ''}" data-phase="${ph}"><button type="button" class="rb-info" data-runbar="1" aria-label="Abrir la sesión">
    <span class="rb-st"><i></i>${STATE[ph]}</span><span class="rb-name">${it ? sw(it.sid) + '<span>' + esc(it.name) + '</span>' : '<span>Sin tareas</span>'}</span><b class="rb-t" id="rbT"></b></button>
    ${b ? `<div class="rb-btns">${b}</div>` : ''}</div>`;
}
/* Configuración › General › Cuenta. Arriba solo se avisa si falta entrar. */
function accountBlock() {
  let x;
  if (store.kind === 'firebase' && store.user) x = `<p class="sub">Sincronizado como <b>${esc(store.user.email || store.user.name)}</b>. Lo que cambies aquí se ve en el PC y en el móvil.</p><div class="row-btns"><button type="button" class="btn ghost" data-logout="1">Salir</button></div>`;
  else if (store.kind === 'firebase' && store.needLogin) x = `<p class="sub">Sin entrar: se guarda solo en este navegador.</p><div class="row-btns"><button type="button" class="btn" data-login="1">Entrar con Google</button></div>`;
  else if (store.kind === 'claude') x = '<p class="sub">Guardado en Claude.</p>';
  else x = '<p class="sub">Se guarda solo en este navegador.</p>';
  return `<section class="card"><h2>Cuenta</h2>${x}</section>`;
}
function renderAccount() {
  const el = $('account');
  if (store.kind === 'firebase' && store.needLogin) el.innerHTML = `<span>Entra con tu cuenta de Google para sincronizar el PC y el móvil.</span><button class="btn sm" data-login="1">Entrar con Google</button>`;
  else el.innerHTML = '';
  el.hidden = !el.innerHTML;
}
function renderHead(al, ob) {
  const n = dayNums(al, TODAY), t = $('todayTxt');
  if (t) t.textContent = S.app.order.length && n.cap ? 'Hoy ' + dayLine(n, false) : '';
  if (!S.app.order.length || scope !== 'general') {$('chart').innerHTML = ''; return}
  renderChart(al, ob);
}
/* ---------- Gráfico de días ---------- */
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const WD = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
function groupRows(rows) {
  const out = [];
  for (const r of rows) {
    const l = out[out.length - 1];
    if (l && l.sid === r.it.sid && l.done === !!r.done) l.m += r.m;
    else out.push({sid: r.it.sid, done: !!r.done, m: r.m});
  }
  return out;
}
/* Lo de un día: estudiado (temporizador; si no hay, las tareas marcadas hechas ese día), lo que
   queda por hacer y las horas del día. st y tot se pueden limitar a una asignatura (only). */
function dayNums(al, d, only) {
  const x = al.days.find(y => y.d === d), cap = x ? x.h * 60 : 0, ok = id => !only || id === only;
  let stBy = {};
  if (al.study[d] > 0) stBy = {...(al.studyBy[d] || {})};
  else (al.plan[d] || []).filter(r => r.done).forEach(r => {stBy[r.it.sid] = (stBy[r.it.sid] || 0) + r.m});
  const rows = (al.plan[d] || []).filter(r => !r.done);
  const st = Object.keys(stBy).filter(ok).reduce((a, k) => a + stBy[k], 0), tot = rows.filter(r => ok(r.it.sid)).reduce((a, r) => a + r.m, 0);
  return {x, cap, stBy, st: Math.round(st), rows, tot};
}
/* «2 h 27 estudiadas · queda 1 h 30 de 5 h». */
function dayLine(n, past) {
  const of = n.cap ? ' de ' + fmt(n.cap) : '';
  if (n.st && n.tot) return `${fmt(n.st)} estudiadas · queda ${fmt(n.tot)}${of}`;
  if (n.st || past) return `${fmt(n.st)} estudiadas${of}`;
  return `${fmt(n.tot)} previstas${of}`;
}
/* Stress-O'meter, a la izquierda del gráfico de días: tres tramos (relajado, moderado, alto) y
   una marca a la altura de la puntuación de L.stress (de 1 a 10). */
const STRESS_LV = {relajado: 'Relajado', moderado: 'Moderado', alto: 'Alto'};
function stressData(al) {
  const r = L.stress(S, TODAY, al.items);
  if (!r) return {r, tip: 'Mide cuánto aprietan los exámenes que vienen. Ahora no tienes ninguno con fecha por delante.'};
  const w = r.worst, dh = fmt(r.dayM), days = Math.abs(r.bal), dd = dec(days, 1).replace(/,0$/, '');
  const names = r.exams.map(e => `${e.name} de ${e.subName} (${dayLabel(e.date, {weekday: undefined})})`);
  const ex = names.length > 1 ? names.slice(0, -1).join(', ') + ' y ' + names[names.length - 1] : names[0];
  const how = w.bal >= 0 ? `sobran ${fmt(w.bal)}` : `faltan ${fmt(-w.bal)}`;
  const tip = `Lo que aprietan los exámenes hasta dos semanas después del más cercano: ${ex}. ` +
    `Compara lo que queda de sus tareas con tus días marcados hasta ${L.MARGEN} días antes de cada uno. ` +
    `El más justo, ${w.name} de ${w.subName}: ${how} (${dd} ${days === 1 ? 'día' : 'días'} de ${dh}). ` +
    `1 = sobran 7 días; 10 = faltan 7.`;
  return {r, tip};
}
function stressMeter(al) {
  const {r, tip} = stressData(al);
  if (!r) return `<div class="stm none"><div class="stm-h">Estrés${ayuda(tip)}</div>
    <div class="stm-bar" role="img" aria-label="Stress-O'meter: sin exámenes por delante"><i class="hi"></i><i class="mid"></i><i class="lo"></i></div><div class="stm-l"><span>Sin exámenes</span></div></div>`;
  const sc = dec(r.score, 1), pos = (r.score - 1) / 9 * 100;
  return `<div class="stm lv-${r.level}"><div class="stm-h">Estrés${ayuda(tip)}</div>
    <div class="stm-bar" role="meter" aria-valuemin="1" aria-valuemax="10" aria-valuenow="${r.score.toFixed(1)}" aria-label="Stress-O'meter: ${STRESS_LV[r.level]}, ${sc} de 10"><i class="hi"></i><i class="mid"></i><i class="lo"></i><span class="stm-mk" style="bottom:${pos.toFixed(1)}%"></span></div>
    <div class="stm-l"><b class="num">${sc}</b><span>${STRESS_LV[r.level]}</span></div></div>`;
}
/* Versión simplificada: el mismo medidor en horizontal (relajado a la izquierda, alto a la derecha). */
function stressMeterH(al) {
  const {r, tip} = stressData(al);
  const head = `<div class="stmh-h"><b>Estrés</b>${ayuda(tip)}`;
  if (!r) return `<div class="stmh none">${head}<span class="stmh-v">Sin exámenes</span></div>
    <div class="stmh-bar" role="img" aria-label="Stress-O'meter: sin exámenes por delante"><i class="lo"></i><i class="mid"></i><i class="hi"></i></div></div>`;
  const sc = dec(r.score, 1), pos = (r.score - 1) / 9 * 100;
  return `<div class="stmh lv-${r.level}">${head}<span class="stmh-v"><b class="num">${sc}</b> ${STRESS_LV[r.level]}</span></div>
    <div class="stmh-bar" role="meter" aria-valuemin="1" aria-valuemax="10" aria-valuenow="${r.score.toFixed(1)}" aria-label="Stress-O'meter: ${STRESS_LV[r.level]}, ${sc} de 10"><i class="lo"></i><i class="mid"></i><i class="hi"></i><span class="stmh-mk" style="left:${pos.toFixed(1)}%"></span></div></div>`;
}
function renderChart(al, ob) {
  const n = chartN, dates = [...Array(n)].map((_, i) => L.addDays(chartStart, i)), byDay = {};
  al.days.forEach(x => {byDay[x.d] = x});
  const H = 170, seen = new Set();
  const info = dates.map(d => {
    const x = byDay[d], n = dayNums(al, d), free = x && !x.closed ? Math.max(0, al.rem[d] || 0) : 0;
    return {d, x, rows: n.rows, tot: n.tot, cap: n.cap, free, st: n.st, stBy: n.stBy};
  });
  const maxM = Math.max(60, ...info.map(o => Math.max(o.cap, o.tot + o.st)));
  const col = o => {
    const dt = new Date(o.d + 'T00:00:00Z'), wd = dt.getUTCDay(), we = wd === 0 || wd === 6, today = o.d === TODAY;
    const mine = id => scope === 'general' || id === scope;
    /* De arriba abajo: libre, lo que queda (color claro) y lo estudiado (color lleno). */
    const nm = id => S.subs[id] ? S.subs[id].nombre : id;
    const seg1 = (sid, m, cls, what) => {
      seen.add(sid);
      const h = m / maxM * H;
      return h < .5 ? '' : `<i class="sg ${cls}" style="height:${h.toFixed(1)}px;--c:${mine(sid) ? colorOf(sid) : 'var(--line)'}" title="${esc(nm(sid))}: ${fmt(m)} ${what}">${h >= 20 && mine(sid) ? `<em>${esc(nm(sid))}</em>` : ''}</i>`;
    };
    const segs = groupRows(o.rows).map(g => seg1(g.sid, g.m, 'q', 'por hacer')).join('') +
      Object.keys(o.stBy).sort((a, b) => S.app.order.indexOf(a) - S.app.order.indexOf(b)).map(id => seg1(id, o.stBy[id], 'st', 'estudiadas')).join('');
    const freeH = o.free / maxM * H;
    const own = scope === 'general' ? o.tot : o.rows.filter(r => r.it.sid === scope).reduce((a, r) => a + r.m, 0);
    const ownSt = scope === 'general' ? o.st : Math.round(o.stBy[scope] || 0);
    const hm2 = m => Math.floor(m / 60) + ':' + String(Math.round(m % 60)).padStart(2, '0');
    const top = ownSt && own ? `<span class="f">${fmt(ownSt)}<small>+ ${fmt(own)}</small></span><span class="s">${hm2(ownSt + own)}</span>`
      : ownSt || own ? `<span class="f">${fmt(ownSt || own)}</span><span class="s">${hm2(ownSt || own)}</span>` : o.tot || o.st ? '—' : o.x ? (o.x.closed ? '' : 'libre') : '';
    const lbl = `${dayLabel(o.d, {weekday: 'long', month: 'long'})}: ${o.x || o.st ? dayLine(dayNums(al, o.d), o.d < TODAY) : 'sin estudio'}`;
    return `<button type="button" class="dch-col ${today ? 'today' : ''} ${we ? 'we' : ''} ${o.x ? '' : 'off'} ${o.x && o.x.closed ? 'past' : ''}" data-dayview="${o.d}" aria-label="${esc(lbl)}" title="${esc(lbl)}">
      <span class="dch-top">${top}</span>
      <span class="dch-bar" style="height:${Math.max(o.x ? 8 : 4, (Math.max(o.cap, o.tot + o.st) / maxM * H)).toFixed(1)}px">${freeH >= 1 ? `<i class="sg free" style="height:${freeH.toFixed(1)}px">${freeH >= 18 && n <= 10 ? '<em>libre</em>' : ''}</i>` : ''}${segs}</span>
      <span class="dch-d"><b>${today ? 'Hoy' : WD[wd]}</b>${dt.getUTCDate()}</span></button>`;
  };
  const groups = [];
  info.forEach(o => {const m = o.d.slice(0, 7), l = groups[groups.length - 1]; if (l && l.m === m) l.list.push(o); else groups.push({m, list: [o]})});
  const body = groups.map(g => {const [y, m] = g.m.split('-').map(Number); return `<div class="dch-m" style="flex:${g.list.length}"><div class="dch-mh">${MES[m - 1]}${y !== +TODAY.slice(0, 4) ? ' ' + y : ''}</div><div class="dch-cols">${g.list.map(col).join('')}</div></div>`}).join('');
  const last = dates[dates.length - 1], rng = `${dayLabel(dates[0], {weekday: undefined})} – ${dayLabel(last, {weekday: undefined})}`;
  const legend = [...seen].filter(id => scope === 'general' || id === scope).sort((a, b) => S.app.order.indexOf(a) - S.app.order.indexOf(b)).map(id => `<span>${sw(id)}${esc(S.subs[id] ? S.subs[id].nombre : id)}</span>`).join('') +
    (scope === 'general' ? '' : '<span><span class="sw" style="background:var(--line)"></span>Otras</span>') +
    '<span><span class="sw free"></span>Libre</span><span><span class="sw qsw"></span>Por hacer</span><span><span class="sw stsw"></span>Estudiado</span>';
  const miss = ob.list.filter(o => o.miss > 0 && (scope === 'general' || o.sid === scope)).map(o => `${esc(o.s.nombre)} ${fmt(o.miss)}`).join(' · ');
  $('chart').innerHTML = `<div class="dch-nav"><div class="dch-btns"><button type="button" class="icon round" data-chnav="-1" aria-label="Días anteriores">‹</button><button type="button" class="btn ghost sm" data-chnav="0" ${chartStart === TODAY ? 'disabled' : ''}>Hoy</button><button type="button" class="icon round" data-chnav="1" aria-label="Días siguientes">›</button><span class="dch-rng">${rng}</span></div>
    ${seg({key: 'chartN', value: n, size: 'sm', label: 'Días que se ven', options: [3, 7, 10, 14].map(v => ({v, label: v + ' días'}))})}</div>
    <div class="dch-wrap">${stressMeter(al)}<div class="dch-win ${chartAnim} n${n}">${body}</div></div>
    <div class="legend">${legend}${miss ? `<span class="neg"><span class="sw hatch"></span>Sin sitio: ${miss}</span>` : ''}${ayuda('Toca un día para ver y mover sus tareas.')}</div>`;
  chartAnim = '';
}

/* ---------- Ventana de un día ---------- */
const CHECK = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5l4 4 8-9"/></svg>';
const DOTS = '<svg width="12" height="18" viewBox="0 0 12 18" fill="currentColor"><circle cx="3" cy="3" r="1.6"/><circle cx="9" cy="3" r="1.6"/><circle cx="3" cy="9" r="1.6"/><circle cx="9" cy="9" r="1.6"/><circle cx="3" cy="15" r="1.6"/><circle cx="9" cy="15" r="1.6"/></svg>';
function doneDayOptions(d) {
  const opts = [{v: TODAY, label: 'Hoy'}];
  if (d !== TODAY && d < TODAY) opts.push({v: d, label: dayLabel(d, {weekday: 'short', month: undefined})});
  const ay = L.addDays(TODAY, -1); if (ay !== d || d >= TODAY) if (!opts.some(o => o.v === ay)) opts.push({v: ay, label: 'Ayer'});
  return opts;
}
/* Casilla de selección: estado 'on', 'part' (algunas) u ''. */
const selBox = (st, attrs, label) => `<button type="button" class="dv-sel ${st}" role="checkbox" aria-checked="${st === 'on' ? 'true' : st === 'part' ? 'mixed' : 'false'}" aria-label="${esc(label)}" ${attrs}>${st === 'part' ? '<i></i>' : CHECK}</button>`;
function dayViewModal(al, page) {
  const d = dayView; if (!d) return '';
  const x = S.app.days.find(y => y.d === d), rows = al.plan[d] || [], past = d < TODAY, closed = !!S.app.closed[d];
  const act = rows.filter(r => !r.done), dn = rows.filter(r => r.done);
  const tot = act.reduce((a, r) => a + r.m, 0), free = x && !past && !closed ? Math.max(0, al.rem[d] || 0) : 0;
  const slots = x && x.slots && x.slots.length ? x.slots.map(y => y.ini + '–' + y.fin).join(' · ') : '';
  const study = new Set(S.app.days.filter(y => y.d >= TODAY && !S.app.closed[y.d]).map(y => y.d));
  const open = rows.filter(r => !r.done && !past).map(r => r.it.key);
  [...sel].forEach(k => {if (!open.includes(k)) sel.delete(k)});
  const keysOf = (sid, gid) => rows.filter(r => !r.done && !past && r.it.sid === sid && (!gid || r.it.gid === gid)).map(r => r.it.key);
  const stOf = ks => !ks.length ? '' : ks.every(k => sel.has(k)) ? 'on' : ks.some(k => sel.has(k)) ? 'part' : '';
  const calMarks = Object.fromEntries([...study].map(v => [v, 1]));
  const item = r => {
    const it = r.it, k = it.key, on = sel.has(k), part = r.part ? ` · parte ${r.part}/${r.parts}` : '';
    const short = it.name.startsWith(it.gName + ' · ') ? it.name.slice(it.gName.length + 3) : it.name;
    const nm = short + (it.extra ? ' · fuera del plan' : '');
    let ask = '';
    if (!selMode && doneAsk === k && it.open) {
      ask = `<li class="dv-ask"><span class="lbl">Tarea de cada día</span><div class="row-btns"><button type="button" class="btn sm" data-dvopen="hoy" data-key="${esc(k)}">Hecha por hoy</button><button type="button" class="btn sm alt" data-dvopen="fin" data-key="${esc(k)}">Acabada del todo</button><button type="button" class="btn ghost sm" data-dvcancel="1">Cancelar</button></div></li>`;
    } else if (!selMode && doneAsk === k) {
      ask = `<li class="dv-ask"><span class="lbl">¿Qué día la hiciste?</span>${chips({key: 'doneOn', id: k, value: '', options: doneDayOptions(d), label: 'Día en que la hiciste'})}
        ${datePick({key: 'doneOn', id: k, value: '', open: pick === 'doneOn|' + k, month: pickMonth, today: TODAY, label: 'Otro día', empty: 'Otro día…', allowed: v => v <= TODAY, foot: ''})}
        <button type="button" class="btn ghost sm" data-dvcancel="1">Cancelar</button></li>`;
    } else if (!selMode && moveAsk === k) {
      ask = `<li class="dv-ask"><span class="lbl">Mover a otro día de estudio${it.pinned ? ` · ahora fijada el ${dayLabel(it.pinned)}` : ''}</span>
        ${datePick({key: 'moveTo', id: k, value: it.pinned || '', inline: true, month: pickMonth, today: TODAY, label: 'Mover a', allowed: v => study.has(v), marks: calMarks, foot: ''})}
        <div class="row-btns">${it.pinned ? `<button type="button" class="btn ghost sm" data-dvunpin="${esc(k)}">Soltar: que la coloque el plan</button>` : ''}<button type="button" class="btn ghost sm" data-dvcancel="1">Cancelar</button></div></li>`;
    }
    const canSel = selMode && !r.done && !past;
    return `<li class="dv-r ${r.done ? 'done' : ''} ${on ? 'sel' : ''}" data-key="${esc(k)}">
      ${selMode ? (canSel ? selBox(on ? 'on' : '', `data-dvselk="${esc(k)}"`, 'Seleccionar ' + it.name) : '<span class="dv-sel off"></span>') : ''}
      <button type="button" class="dv-chk" data-dvdone="${esc(k)}" aria-pressed="${!!r.done}" aria-label="${r.done ? 'Desmarcar ' : 'Marcar hecha '}${esc(it.name)}">${CHECK}</button>
      ${!past && !r.done ? `<span class="dv-h" data-dvdrag="1" title="Arrastra para cambiar el orden" aria-hidden="true">${DOTS}</span>` : '<span class="dv-h off"></span>'}
      <span class="dv-t"><b>${esc(nm)}</b><small>${fmt(r.m)}${it.open ? ' al día · hasta que la acabes' : ''}${part}${it.pinned === d ? ' · <span class="pin">Fija</span>' : ''}${r.done ? ' · hecha' : ''}</small></span>
      ${!r.done && !past && !selMode && !it.open ? `<button type="button" class="btn ghost sm" data-dvmove="${esc(k)}" aria-expanded="${moveAsk === k}">Mover</button>` : '<span></span>'}</li>${ask}`;
  };
  /* Lista en el orden del día, con una cabecera cada vez que empieza otra asignatura o grupo. */
  let list = '', ls = null, lg = null;
  act.forEach((r, i) => {
    const it = r.it;
    if (it.sid !== ls) {
      let m = 0; for (let j = i; j < act.length && act[j].it.sid === it.sid; j++) m += act[j].m;
      const ks = keysOf(it.sid);
      list += `<li class="dv-hd sub">${selMode && ks.length ? selBox(stOf(ks), `data-dvsel="${esc(it.sid)}"`, 'Seleccionar todo ' + it.subName) : ''}${sw(it.sid)}<b>${esc(it.subName)}</b><span class="num">${fmt(m)}</span></li>`;
      ls = it.sid; lg = null;
    }
    if (it.gid !== lg) {
      const ks = keysOf(it.sid, it.gid);
      list += `<li class="dv-hd grp">${selMode && ks.length ? selBox(stOf(ks), `data-dvsel="${esc(it.sid + '|' + it.gid)}"`, 'Seleccionar todo ' + it.gName) : ''}<span>${esc(it.gName)}</span></li>`;
      lg = it.gid;
    }
    list += item(r);
  });
  if (!act.length && dn.length) list += `<li class="dv-empty">${past ? 'Nada pendiente de este día.' : 'No quedan tareas este día.'}</li>`;
  /* Hechas: plegadas al final, solo para desmarcar una por error. */
  const hechas = dn.length ? `<div class="dv-hechas"><button type="button" class="dv-hbtn" data-hechas="${d}" aria-expanded="${hOpen.has(d)}"><span>Hechas</span><b class="num">${dn.length}</b><i aria-hidden="true">›</i></button>${hOpen.has(d) ? `<ul class="dv-done">${dn.map(r => `<li class="dv-r done" data-key="${esc(r.it.key)}"><button type="button" class="dv-chk" data-dvdone="${esc(r.it.key)}" aria-pressed="true" aria-label="Desmarcar ${esc(r.it.name)}">${CHECK}</button><span class="dv-h off"></span><span class="dv-t"><b>${esc(r.it.name)}</b><small>${sw(r.it.sid)}${esc(r.it.subName)} · ${fmt(r.m)}</small></span><span></span></li>`).join('')}</ul>` : ''}</div>` : '';
  let bar = '';
  if (selMode) {
    const n = sel.size, anyPin = [...sel].some(k => {const s = S.subs[k.split('/')[0]]; return s && s.pin && s.pin[k]});
    let ask = '';
    if (n && selAsk === 'done') ask = `<div class="dv-bar-ask"><span class="lbl">¿Qué día las hiciste?</span>${chips({key: 'doneOnSel', value: '', options: doneDayOptions(d), label: 'Día en que las hiciste'})}${datePick({key: 'doneOnSel', value: '', open: pick === 'doneOnSel|', month: pickMonth, today: TODAY, label: 'Otro día', empty: 'Otro día…', allowed: v => v <= TODAY, foot: ''})}</div>`;
    if (n && selAsk === 'move') ask = `<div class="dv-bar-ask"><span class="lbl">Mover ${n === 1 ? 'la tarea' : 'las ' + n + ' tareas'} a otro día de estudio</span>${datePick({key: 'moveToSel', value: '', inline: true, month: pickMonth, today: TODAY, label: 'Mover a', allowed: v => study.has(v), marks: calMarks, foot: ''})}</div>`;
    bar = `<div class="dv-bar">${ask}<div class="dv-bar-r"><b>${n ? n + (n === 1 ? ' seleccionada' : ' seleccionadas') : 'Toca tareas o cabeceras para seleccionarlas'}</b>
      <div class="row-btns">${n ? `<button type="button" class="btn sm" data-dvbulk="done" aria-expanded="${selAsk === 'done'}">Marcar hechas</button><button type="button" class="btn sm alt" data-dvbulk="move" aria-expanded="${selAsk === 'move'}">Mover</button>${anyPin ? '<button type="button" class="btn ghost sm" data-dvbulk="unpin">Soltar</button>' : ''}` : `<button type="button" class="btn ghost sm" data-dvbulk="all">Todas</button>`}<button type="button" class="btn ghost sm" data-dvbulk="exit">Cancelar</button></div></div></div>`;
  }
  const addF = !past && !selMode ? (dvAdd ? `<div class="dv-add">${manualForm('', d)}</div>` : `<button type="button" class="btn ghost sm dv-addbtn" data-dvaddtask="1">+ Añadir tarea a este día</button>`) : '';
  if (page) return {list, hechas, addF, bar, rows, x, past, closed, tot, free, slots, open};
  const prev = L.addDays(d, -1), next = L.addDays(d, 1);
  return `<div class="modal-bg" data-modalbg="dv"><div class="modal dv ${selMode ? 'selecting' : ''}" role="dialog" aria-modal="true" aria-label="${esc(dayLabel(d, {weekday: 'long', month: 'long'}))}">
    <div class="modal-h"><button type="button" class="icon round" data-dvgo="${prev}" aria-label="Día anterior">‹</button><h3>${dayLabel(d, {weekday: 'long', month: 'long'})}${d === TODAY ? ' · hoy' : ''}</h3><button type="button" class="icon round" data-dvgo="${next}" aria-label="Día siguiente">›</button><button type="button" class="icon round" data-dvclose="1" aria-label="Cerrar">×</button></div>
    <div class="dv-sub"><p class="sub">${x ? `${dayLine(dayNums(al, d), past)}${slots ? ' · ' + slots : ''}${closed ? ' · terminado' : ''}` : 'No es uno de tus días de estudio.'}${rows.length && !selMode ? ayuda('Toca el círculo para marcarla hecha. Arrastra los puntos para cambiar el orden. «Mover» la fija en otro día. Mantén pulsada una tarea o usa «Seleccionar» para elegir varias.') : ''}</p>${open.length && !selMode ? '<button type="button" class="btn ghost sm" data-dvbulk="enter">Seleccionar</button>' : ''}</div>
    ${classesBlock(d, false)}${rows.length ? `<ul class="dv-list" data-dvday="${d}">${list}</ul>${hechas}${addF}` : `<div class="empty">${x ? 'No hay tareas este día.' : past ? 'Día pasado sin estudio.' : 'Añádelo para que el plan le reparta tareas.'}</div>${x ? addF : ''}`}
    ${bar || `<div class="modal-f">${free ? `<span class="sub">Libre: ${fmt(free)}</span>` : '<span></span>'}<div class="row-btns">${x && !past ? `<button type="button" class="btn ghost sm" data-dvslots="${d}">Editar franjas</button>` : ''}${!x && !past ? `<button type="button" class="btn sm" data-dvadd="${d}">Añadir este día</button>` : ''}<button type="button" class="btn sm" data-dvclose="1">Listo</button></div></div>`}
  </div></div>`;
}

/* ---------- Versión simplificada (móvil) ----------
   Se activa por dispositivo (uiPref.simple). Tres pantallas: el día (sp = 'dia'), la sesión ('sesion')
   y el resumen de un día ('resumen'). El día usa dayView y reutiliza la lista de la ventana del día. */
let sp = 'dia', spSum = TODAY, spMore = false, spAnim = '';
function spGo(d, dir) {dayView = d; spAnim = dir > 0 ? 'from-r' : 'from-l'; exitSel(); doneAsk = moveAsk = null; pick = null; render()}
function renderSimple(al) {
  if (S.app.run && sp === 'dia' && !dayView) sp = 'sesion';
  if (!dayView) dayView = TODAY;
  if (sp === 'sesion' && S.app.run) return renderSimpleSession(al);
  if (sp === 'sesion' && !S.app.run) {sp = S.app.closed[TODAY] && S.app.lastDay === TODAY ? 'resumen' : 'dia'; spSum = TODAY}
  if (sp === 'resumen') return renderSimpleSummary();
  renderSimpleDay(al);
}
function renderSimpleDay(al) {
  const d = dayView, p = dayViewModal(al, true), isToday = d === TODAY, r = S.app.run;
  const done = p.rows.filter(x => x.done);
  /* Hoy y los días pasados: estudio real (como el resumen). Días futuros o hoy sin empezar: lo previsto.
     La barra es de tareas hechas sobre las del día. */
  const planM = p.x ? Math.round((+p.x.h || 0) * 60) : 0, real = d <= TODAY ? L.dayStats(S, d, Date.now()).study : 0, showReal = d < TODAY || real > 0;
  const pct = p.rows.length ? Math.round(100 * done.length / p.rows.length) : 0, dt = new Date(d + 'T00:00:00Z');
  const wd = dt.toLocaleDateString('es-ES', {timeZone: 'UTC', weekday: 'long'});
  let cta = '';
  if (r) cta = '';
  else if (isToday && !p.closed && p.x) cta = `<button type="button" class="sp-cta" data-act="go">Empezar sesión</button>`;
  else if (isToday && !p.x) cta = `<button type="button" class="sp-cta" data-act="go">Empezar sesión</button><p class="sub sp-note">Hoy no está entre tus días. Al empezar se añade con tu horario.</p>`;
  else if (isToday && p.closed) cta = `<button type="button" class="sp-cta alt" data-sp="resumen" data-day="${d}">Ver el resumen de hoy</button><button type="button" class="btn ghost sp-wide" data-act="go">Seguir estudiando hoy</button>`;
  else if (d < TODAY) cta = `<button type="button" class="sp-cta alt" data-sp="resumen" data-day="${d}">Ver el resumen del día</button>`;
  const list = p.rows.length ? `<div class="sp-listh"><b>Tareas${selMode ? '' : ayuda('Toca el círculo para marcarla hecha. Arrastra los puntos para ordenarlas. Mantén pulsada una tarea para elegir varias.')}</b>${p.open.length && !selMode ? '<button type="button" class="btn ghost sm" data-dvbulk="enter">Seleccionar</button>' : ''}</div><ul class="dv-list" data-dvday="${d}">${p.list}</ul>${p.hechas}${p.addF}`
    : `<div class="empty">${p.x ? 'No hay tareas este día.' : d < TODAY ? 'Día pasado sin estudio.' : 'No es uno de tus días de estudio.'}</div>${p.x ? p.addF : ''}${!p.x && d >= TODAY ? `<button type="button" class="btn ghost sp-wide" data-dvadd="${d}">Añadir este día</button>` : ''}`;
  $('main').innerHTML = `<div class="sp ${spAnim}" data-swipe="1">${isToday ? gradesCard() : ''}
    <div class="sp-head"><button type="button" class="icon round" data-spgo="-1" aria-label="Día anterior">‹</button>
      <div class="sp-date"><b>${isToday ? 'Hoy' : wd[0].toUpperCase() + wd.slice(1)}</b><span>${dayLabel(d, {weekday: isToday ? 'long' : undefined, month: 'long'})}</span></div>
      <button type="button" class="icon round" data-spgo="1" aria-label="Día siguiente">›</button></div>
    ${isToday ? stressMeterH(al) : ''}
    ${isToday ? '' : '<div class="sp-back"><button type="button" class="btn ghost sm" data-spgo="0">Volver a hoy</button></div>'}
    ${p.x ? `<div class="sp-sum"><div><b>${fmt(showReal ? real : planM)}</b><span>${showReal ? 'de estudio' + (planM ? ' de ' + fmt(planM) + ' previstas' : '') : 'previstas'}${p.slots ? ' · ' + p.slots : ''}</span></div><div class="sp-prog" role="img" aria-label="${pct} % de las tareas hechas"><i style="width:${pct}%"></i></div><small>${done.length} de ${p.rows.length} ${p.rows.length === 1 ? 'tarea hecha' : 'tareas hechas'}${p.free ? ' · libre ' + fmt(p.free) : ''}</small></div>` : ''}
    ${cta}${classesBlock(d, isToday && p.closed && L.askAsis(S, d))}${list}${p.bar}</div>`;
  spAnim = '';
}
/* Cambiar de tarea: desplegable con filtros por clase y, dentro de una clase, por examen
   (o hito o entrega) y por bloque. Los filtros se recuerdan mientras la app está abierta. */
function taskPicker(pend) {
  const open = menuOpen === 'switchTask|', all = pend.map(p => p.it), fs = L.switchFilters(S, all);
  if (swF.sid && !fs.some(c => c.sid === swF.sid)) swF = {sid: '', k: '', p: '', b: ''};
  const c = fs.find(x => x.sid === swF.sid);
  if (c && swF.k && !c.kinds.some(x => x.id === swF.k && x.n)) swF.k = '';
  if (c && swF.p && !c.pruebas.some(x => x.id === swF.p)) swF.p = '';
  if (c && swF.b && !c.bloques.some(x => x.id === swF.b && x.n)) swF.b = '';
  const btn = `<button type="button" class="mn-btn" data-mn="switchTask|" aria-expanded="${open}" aria-haspopup="listbox" aria-label="Cambiar de tarea">${c ? `<i class="dot" style="background:${colorOf(c.sid)}"></i>` : ''}<span>${c ? esc(c.name) : 'Elige otra tarea'}</span><svg aria-hidden="true" width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8l5 5 5-5"/></svg></button>`;
  if (!open) return `<div class="mn">${btn}</div>`;
  const chip = (k, v, label, on, sw, off) => `<button type="button" class="chipb" data-swf="${k}|${esc(v)}" aria-pressed="${on}"${off ? ' disabled' : ''}>${sw ? `<i class="dot" style="background:${sw}"></i>` : ''}${esc(label)}</button>`;
  const row = (lbl, html) => `<div class="tp-r"><span>${lbl}</span><div class="chips">${html}</div></div>`;
  let f = '';
  if (fs.length > 1) f += row('Clase', chip('sid', '', 'Todas', !c) + fs.map(x => chip('sid', x.sid, x.name, c === x, colorOf(x.sid))).join(''));
  if (c && c.kinds.length > 1) f += row('Tipo', chip('k', '', 'Todos', !swF.k) + c.kinds.map(x => chip('k', x.id, x.name, swF.k === x.id, '', !x.n)).join(''));
  const ps = c ? c.pruebas.filter(x => !swF.k || x.kind === swF.k) : [];
  if (ps.length > 1) f += row(c.tipo === 'proyecto' ? 'Hito' : 'Prueba', chip('p', '', 'Todas', !swF.p) + ps.map(x => chip('p', x.id, x.name, swF.p === x.id)).join(''));
  if (c && c.bloques.length > 1) f += row(c.bLabel, chip('b', '', 'Todos', !swF.b) + c.bloques.map(x => chip('b', x.id, x.name, swF.b === x.id, '', !x.n)).join(''));
  const list = L.filterSwitch(S, all, swF), shown = list.slice(0, 80);
  let last = null;
  const opts = shown.map(t => {
    const g = !c && t.subName !== last ? `<div class="mn-g">${esc(t.subName)}</div>` : '';
    last = t.subName;
    return g + `<button type="button" role="option" aria-selected="false" data-set="switchTask" data-val="${esc(t.key)}"><i class="dot" style="background:${colorOf(t.sid)}"></i><span>${esc(t.name)}${t.det ? `<small>${esc(t.det)}</small>` : ''}</span></button>`;
  }).join('');
  const more = list.length > shown.length ? `<div class="tp-n">Y ${list.length - shown.length} más. Filtra para verlas.</div>` : '';
  return `<div class="mn">${btn}<div class="mn-pop tp">${f ? `<div class="tp-f">${f}</div>` : ''}<div class="tp-l" role="listbox" aria-label="Tareas">${opts || '<div class="tp-n">No hay tareas con estos filtros.</div>'}${more}</div></div></div>`;
}
function renderSimpleSession(al) {
  const r = S.app.run, it = runItem(), ph = r.phase, brk = ph === 'break', pa = ph === 'pause', op = it && it.open;
  /* Botones con signos: el principal arriba, a lo ancho; los demás en una fila debajo. */
  const B = (act, ic, label, cls = '') => `<button type="button" class="sp-btn sp-ic ${cls}" data-act="${act}" aria-label="${label}" title="${label}">${ICON(ic)}</button>`;
  const row = (main, ...rest) => main + `<div class="sp-icr">${rest.join('')}</div>`;
  let acts;
  if (pa) acts = row(B('unpause', 'play', 'Reanudar', 'main'), B('end', 'flag', 'Acabar día', 'ghost'));
  else if (parar) acts = row(B('pause', 'pause', 'Pausa', 'main'), B('end', 'flag', 'Acabar día', 'alt'), B('noparar', 'x', 'Cancelar', 'ghost'));
  else if (ph === 'free') acts = `<button type="button" class="sp-btn main" data-showextra="1">Tarea fuera del plan</button>` + row('', B('parar', 'stop', 'Parar', 'ghost'));
  else if (brk) acts = row(B('resume', 'play', 'Reanudar', 'main'), B('next', 'check', op ? 'Hecha por hoy' : 'Tarea hecha', 'alt'), B('parar', 'stop', 'Parar', 'ghost'));
  else if (op) acts = row(B('next', 'check', 'Hecha por hoy', 'main'), B('finopen', 'check2', 'Acabada del todo', 'alt'), B('break', 'cup', 'Descanso', 'alt'), B('parar', 'stop', 'Parar', 'ghost'));
  else acts = row(B('next', 'check', 'Tarea hecha', 'main'), B('break', 'cup', 'Descanso', 'alt'), B('parar', 'stop', 'Parar', 'ghost'));
  const fx = pa || parar ? '' : flexActs(it, ph, 'sp-flex sp-ic').replace(/data-act="(\w+)">([^<]+)</g, (m, a, l) => `data-act="${a}" aria-label="${l}" title="${l}">${ICON({medias: 'half', dada: 'checkc', saltar: 'skip'}[a])}<`);
  const pend = al.pend.filter(p => p.it.key !== r.key), nxt = L.nextKey(S, r.day, r.sid, r.key), n = navState(al), nb = n && n.browsing ? navBody(n, true) : null;
  const stale = r.day < TODAY ? `<div class="banner"><span>Esta sesión sigue abierta desde el ${dayLabel(r.day)}.</span><div class="row-btns"><button class="btn alt sm" data-act="carry">Seguir hoy</button><button class="btn alt sm" data-act="discard">Cerrarla sin contar el último tramo</button></div></div>` : '';
  const more = spMore ? `<div class="sp-more">
      ${it ? `<button type="button" class="btn ghost" data-showextra="1">Tarea fuera del plan</button><button type="button" class="btn ghost" data-act="minus5">Quitar 5 min a este tramo</button>` : ''}
      ${it && pend.length ? `<div class="field wide"><span class="lbl">Cambiar de tarea</span>${taskPicker(pend)}</div>` : ''}</div>` : '';
  $('main').innerHTML = stale + `<div class="sp-ses" data-phase="${ph === 'free' ? '' : ph}">
    <div class="sp-ses-top"><button type="button" class="btn ghost sm" data-sp="dia">‹ Día</button><span class="state"><i></i>${STATE[ph]}</span><button type="button" class="btn ghost sm" data-spmore="1" aria-expanded="${spMore}">Más</button></div>
    ${more}
    <div class="sp-navw" data-sesswipe="1"><div class="sp-ses-main">${nb ? nb.main : `<div class="sp-ses-sub">${it ? sw(it.sid) + esc(it.subName) : ''}</div><h2>${it ? esc(it.name) : 'Has acabado lo previsto'}</h2>
    <button type="button" class="big" id="bigT" data-fs="1" aria-label="Pantalla completa: activar o quitar"></button><div class="bigsub" id="bigS"></div>`}</div></div>
    ${navDots(n)}
    <div class="sp-acts">${nb ? nb.acts : acts + fx}</div>
    <div class="sp-today"><span>Hoy <b id="miStudy"></b></span><span>Descanso <b id="miBreak"></b></span></div>
    ${nxt ? `<p class="sub sp-next">Después: ${esc(nxt.subName)} · ${esc(nxt.name)}</p>` : ''}
    ${showExtra || !it ? extraForm() : ''}</div>`;
}
function renderSimpleSummary() {
  const d = spSum || TODAY, o = L.dayStats(S, d, Date.now()), pct = o.plan ? Math.round(100 * o.study / o.plan) : 0;
  $('main').innerHTML = `<div class="sp sp-res">
    <div class="sp-head"><button type="button" class="btn ghost sm" data-sp="dia">‹ Día</button><div class="sp-date"><b>Resumen</b><span>${dayLabel(d, {weekday: 'long', month: 'long'})}</span></div><span></span></div>
    ${L.askAsis(S, d) && d <= TODAY ? classesBlock(d, true) : ''}
    <div class="sp-hero"><b>${fmt(o.study)}</b><span>de estudio${o.plan ? ` de ${fmt(o.plan)} previstas` : ''}</span>${o.plan ? `<div class="sp-prog big"><i style="width:${Math.min(100, pct)}%"></i></div><small>${pct} % de lo previsto</small>` : ''}</div>
    ${stChart(d, true, {from: d, to: d}, L.stats(S, TODAY, Date.now(), null, {from: d, to: d}), null, false)}
    <div class="sp-tiles three"><div><b>${fmt(o.brk)}</b><small>de descanso${o.nBreaks ? ` en ${o.nBreaks} ${o.nBreaks === 1 ? 'parada' : 'paradas'}` : ''}</small></div><div><b>${fmt(o.maxStint)}</b><small>bloque más largo sin parar</small></div><div><b>${fmt(o.paus)}</b><small>en pausa, no cuenta</small></div></div>
    ${!o.study && !o.tasks.length ? '<div class="empty">Ese día no hay estudio registrado.</div>' : ''}
    ${d === TODAY ? '<button type="button" class="btn ghost sp-wide" data-act="go">Seguir estudiando hoy</button>' : ''}</div>`;
}

function renderWelcome() {
  $('main').innerHTML = `<section><div class="empty"><p>Aún no tienes asignaturas. Pulsa <b>+ Añadir</b>, copia el prompt, pásalo a tu IA con tus materiales y pega el resultado. Luego lo ajustas en Configuración y aparece en Sesión y Mis datos.</p></div>
   <div class="row-btns"><button class="btn" data-goadd="1">Añadir la primera</button><button class="btn ghost" data-sample="1">Probar con Estructuras de ejemplo</button></div></section>`;
}

/* ---------- Clases y asistencia ---------- */
/* Clases de un día con su asistencia (los días que ya llegaron). ask: forma de preguntar al
   acabar el día, con el botón «Listo». */
function classesBlock(d, ask) {
  const cs = L.classesOn(S, d), sp = L.specialDays(S, d).filter(x => x.nombre || x.tipo === 'festivo');
  if (!cs.length && !sp.length) return '';
  const can = d <= TODAY, nm = id => S.subs[id] ? S.subs[id].nombre : id;
  const rows = cs.map(c => `<div class="cl-r"><span class="num">${c.ini}–${c.fin}</span><span class="w">${S.subs[c.sid] ? sw(c.sid) : ''}${esc(nm(c.sid))}${c.aula ? ` <small>${esc(c.aula)}</small>` : ''}</span>${can ? check({key: 'asis', id: d + '|' + c.key, value: L.attended(S, d, c), label: 'Fui a ' + nm(c.sid) + ' de ' + c.ini}) : ''}</div>`).join('');
  const note = sp.map(x => esc(x.nombre || x.tipo.replace(/_/g, ' '))).join(' · ');
  return `<div class="classes ${ask ? 'ask' : ''}"><div class="cl-h"><b>${ask ? '¿A qué clases fuiste?' : 'Clases'}</b>${note ? `<small>${note}</small>` : ''}</div>${rows || '<p class="sub">Sin clases este día.</p>'}${ask && cs.length ? `<div class="row-btns"><button class="btn sm" data-asisok="${d}">Listo</button></div>` : ''}</div>`;
}

/* Créditos frente a horas dedicadas: clases a las que fuiste + estudio registrado. */
function creditsCard(sc) {
  const rows = L.creditHours(S, TODAY).filter(r => !sc || r.sid === sc); if (!rows.length) return '';
  const k = +S.app.hCred || 27, h = m => fmt(m);
  return `<section><h2>Créditos y horas${ayuda(`Desde el inicio del cuatrimestre: clases a las que fuiste + estudio con el temporizador, frente a créditos × ${k} h.`)}</h2>
   <div class="fields"><div class="field"><span class="lbl">Horas por crédito</span>${stepper({key: 'hCred', value: k, step: 1, min: 20, max: 35, fmt: v => v + ' h', label: 'Horas por crédito ECTS', size: 'sm'})}</div></div>
   <div class="tw"><table><thead><tr><th>Asignatura</th><th class="r">ECTS</th><th class="r">Clases</th><th class="r">Estudio</th><th class="r">Dedicadas</th><th class="r">Teóricas</th><th class="r">%</th></tr></thead><tbody>
   ${rows.map(r => `<tr><td>${sw(r.sid)}${esc(r.nombre)}</td><td class="r">${r.cred ? dec(r.cred, 1) : '—'}</td><td class="r">${h(r.clase)}</td><td class="r">${h(r.estudio)}</td><td class="r"><b>${h(r.total)}</b></td><td class="r">${r.teo ? h(r.teo) : '—'}</td><td class="r">${r.teo ? Math.round(100 * r.pct) + ' %' : '—'}</td></tr>`).join('')}</tbody></table></div></section>`;
}
/* ---------- Pruebas (modelo nuevo) ---------- */
/* Fechas de las pruebas de las asignaturas activas: [{sid, p, d, aprox}]. */
function testDates() {
  const out = [];
  for (const id of S.app.order) {const s = S.subs[id]; if (!s || s.activa === false) continue; for (const p of s.pruebas || []) {const r = L.pDate(S, s, p); if (r.d) out.push({sid: id, p, d: r.d, aprox: r.aprox})}}
  return out;
}
/* Siguiente prueba de tu camino que aún no ha pasado. */
function nextTest(s) {
  for (const id of L.pathOf(s)) {const p = (s.pruebas || []).find(x => x.id === id); if (!p || L.passes(s, p) === true) continue; const r = L.pDate(S, s, p); if (r.d && r.d >= TODAY) return {p, d: r.d, aprox: r.aprox}}
  const h = (s.pruebas || []).filter(p => p.tipo === 'hito').map(p => ({p, ...L.pDate(S, s, p)})).filter(x => x.d && x.d >= TODAY).sort((a, b) => a.d < b.d ? -1 : 1)[0];
  return h ? {p: h.p, d: h.d, aprox: h.aprox} : null;
}
function nextTestTxt(s) {const n = nextTest(s); return n ? `Siguiente: ${n.p.nombre}, ${dayLabel(n.d)}${n.aprox ? ' (fecha aproximada)' : ''}.` : ''}
function notaIn(sid, p) {
  const v = (S.subs[sid].notasP || {})[p.id];
  return `<input id="${esc('nota-' + sid + '-' + p.id)}" class="nota-in" type="text" inputmode="decimal" placeholder="Nota" value="${v === 'x' ? '' : v ?? ''}" aria-label="Nota de ${esc(p.nombre)}"><button class="btn sm ghost" data-nota="${esc(p.id)}" data-sid="${esc(sid)}">Guardar</button>${v === undefined ? `<button class="btn sm ghost" data-nonota="${esc(p.id)}" data-sid="${esc(sid)}">No lleva nota</button>` : ''}`;
}
/* Al pasar una prueba sin nota, la app la pide (en el plan y en el día del móvil). */
function gradesCard() {
  const g = L.pendingGrades(S, TODAY); if (!g.length) return '';
  return `<section class="card grades"><h2>¿Qué nota sacaste?${ayuda('Con la nota, la app sabe qué bloques liberas y qué tareas siguen para la siguiente prueba.')}</h2>${g.map(x => `<div class="nota-row"><div class="w"><b>${sw(x.sid)}${esc(S.subs[x.sid].nombre)} · ${esc(x.p.nombre)}</b><small>${x.d ? dayLabel(x.d) : ''}</small></div><div class="pr-ctl">${notaIn(x.sid, x.p)}</div></div>`).join('')}</section>`;
}
function pruebaRow(s, p) {
  const r = L.pDate(S, s, p), inPath = L.pathOf(s).includes(p.id), past = r.d && r.d < TODAY, n = (s.notasP || {})[p.id], hito = p.tipo === 'hito';
  const bl = [...(p.bloques || []), ...(p.partes || []).flatMap(x => x.bloques)].map(b => ((s.bloques || []).find(x => x.id === b) || {nombre: b}).nombre);
  const ed = pEdit === p.id;
  const xp = p.voluntario ? L.extraPts(s, p) : null;
  const info = [p.voluntario ? (xp !== null ? '+' + dec(xp, 2) + ' de ' + dec(p.puntos || 0, 1) + ' puntos' : '+' + dec(p.puntos || 0, 1) + ' puntos') : hito || ed || s.tipo === 'trabajo' ? '' : (p.peso ?? 100) + ' % de la nota', bl.join(', '), r.aprox && r.d ? 'fecha aproximada: pon la real' : '', !r.d ? 'sin fecha' : ''].filter(Boolean).join(' · ');
  return `<div class="pr prueba ${inPath || hito || p.voluntario ? '' : 'off'}"><div class="w"><span class="pn">${ed ? `<input type="text" class="pn-in" data-pname="${esc(p.id)}" value="${esc(p.nombre)}" aria-label="Nombre de la prueba">` : `<button type="button" class="pn-b" data-pedit="${esc(p.id)}" aria-label="Editar ${esc(p.nombre)}">${esc(p.nombre)}</button>`}${n !== undefined ? `<span class="tagst">${p.voluntario ? 'Entregado' + (n === 'x' ? '' : ' · ' + dec(+n, 2)) : n === 'x' ? 'Sin nota' : dec(+n, 2)}</span>` : ''}</span>${info ? `<small>${esc(info)}</small>` : ''}</div>
   <div class="pr-ctl">${ed && !p.voluntario && !hito && s.tipo !== 'trabajo' ? `<div class="pw"><span class="lbl">Cuenta</span>${stepper({key: 'pPeso', id: p.id, value: p.peso ?? 100, step: 5, min: 0, max: 100, fmt: v => v + ' %', label: 'Porcentaje de la nota de ' + p.nombre, size: 'sm'})}</div>` : ''}${datePick({key: 'pFecha', id: p.id, value: r.d, open: pick === 'pFecha|' + p.id, month: pickMonth, today: TODAY, label: 'Fecha de ' + p.nombre, foot: ''})}${p.voluntario ? volCtl(s, p, n) : ''}${(past || n !== undefined) && !p.voluntario && !hito ? notaIn(scope, p) : ''}${ed ? `<button class="btn sm" data-pedit="">Listo</button>` : `<button class="icon round" data-pedit="${esc(p.id)}" aria-label="Editar nombre y porcentaje de ${esc(p.nombre)}"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.8 2.7l2.5 2.5L5.6 12.9 2.5 13.5l.6-3.1z"/></svg></button>`}${s.tipo === 'trabajo' ? '' : `<button class="icon round" data-pdel="${esc(p.id)}" aria-label="Quitar ${esc(p.nombre)}">×</button>`}</div></div>`;
}
/* Trabajo voluntario: «Lo hago», luego «Entregado» y, ya entregado, su nota (o deshacerlo). */
function volCtl(s, p, n) {
  if (n !== undefined) return `<input id="${esc('nota-' + scope + '-' + p.id)}" class="nota-in" type="text" inputmode="decimal" placeholder="Nota" value="${n === 'x' ? '' : n}" aria-label="Nota de ${esc(p.nombre)}"><button class="btn sm ghost" data-nota="${esc(p.id)}" data-sid="${esc(scope)}" data-keep="1">Guardar</button><button class="btn sm ghost" data-noentrega="${esc(p.id)}">Deshacer</button>`;
  const hago = !!(s.hago || {})[p.id];
  return toggle({key: 'hago', id: p.id, value: hago, label: 'Lo hago'}) + (hago ? `<button class="btn sm" data-nonota="${esc(p.id)}" data-sid="${esc(scope)}">Entregado</button>` : '');
}
function addPrueba(tipo) {return `<div class="addp"><input id="p-nom" type="text" placeholder="${tipo === 'hito' ? 'Nuevo hito' : 'Nueva prueba, p. ej. Parcial 2'}" aria-label="${tipo === 'hito' ? 'Nombre del hito' : 'Nombre de la prueba'}"><button class="btn sm" data-padd="${tipo}">Añadir</button></div>`}
/* Línea de tiempo de los hitos del proyecto: hechos, el siguiente y los que no tienen fecha. */
function hitosLine(s) {
  const hs = [...(s.pruebas || [])].map(p => ({p, d: L.pDate(S, s, p).d})).sort((a, b) => (a.d || 'z').localeCompare(b.d || 'z'));
  if (!hs.length) return '';
  let cur = false;
  return `<div class="tl">${hs.map(({p, d}) => {
    const done = (s.notasP || {})[p.id] !== undefined || (d && d < TODAY), now = !done && !cur && !!d; if (now) cur = true;
    const n = d ? Math.round((Date.parse(d) - Date.parse(TODAY)) / 864e5) : null;
    return `<div class="tl-i ${done ? 'done' : now ? 'now' : !d ? 'none' : ''}"><i></i><small class="num">${p.final ? 'Hito final' : 'Hito'}</small><b>${esc(p.nombre)}</b><span class="num">${done ? 'hecho' + (d ? ' · ' + dayLabel(d, {weekday: undefined}) : '') : d ? dayLabel(d) + (n > 0 ? ' · faltan ' + n + ' días' : '') : 'sin fecha todavía'}</span></div>`;
  }).join('')}</div>`;
}
/* Ficha, camino, pruebas y temario de la asignatura; horas e hitos del proyecto; entrega del trabajo. */
function fichaCards(s) {
  if (s.tipo === 'trabajo') {
    const p = s.pruebas[0] || {id: 'entrega', nombre: 'Entrega'}, d = L.pDate(S, s, p).d, n = d ? Math.round((Date.parse(d) - Date.parse(TODAY)) / 864e5) : null;
    const mats = S.app.order.filter(id => L.isMateria(S.subs[id]));
    return `<section class="card"><h2>Entrega${ayuda('Sus tareas van todas a la entrega, sin margen. Cuando pase la fecha, se archiva solo.')}</h2><div class="ent"><span class="ent-d">${d ? `<small class="num">${MES[+d.slice(5, 7) - 1].slice(0, 3).toUpperCase()}</small><b>${+d.slice(8)}</b>` : '<b>?</b>'}</span><span class="ent-t"><small class="sn-l">Entrega</small><b>${esc(p.nombre)}</b><span>${d ? dayLabel(d, {weekday: 'long', month: 'long'}) + ' · ' + (n > 0 ? 'faltan ' + n + (n === 1 ? ' día' : ' días') : n === 0 ? 'es hoy' : 'ya pasó') : 'Sin fecha: ponla abajo'}</span>${p.det ? `<small>${esc(p.det)}</small>` : ''}</span></div>
     <div class="ptable">${pruebaRow(s, p)}</div>
     <div class="fields"><div class="field wide"><span class="lbl">De la materia</span>${chips({key: 'tMat', value: s.materia || '', options: [{v: '', label: 'Ninguna'}, ...mats.map(id => ({v: id, label: S.subs[id].nombre, sw: colorOf(id)}))], label: 'Materia del trabajo'})}</div></div></section>`;
  }
  if (s.tipo === 'proyecto') return `<section class="card"><h2>Hitos${ayuda('Sus tareas se reparten hasta la fecha de cada hito. Si quieres asegurar un rato diario, ponle un mínimo al día en Ajustes.')}</h2>${hitosLine(s)}<div class="ptable">${(s.pruebas || []).map(p => pruebaRow(s, p)).join('') || '<p class="sub">Sin hitos.</p>'}</div>${addPrueba('hito')}</section>`;
  const cuats = S.app.cuats || [], cam = L.caminoOf(s), c = L.cuatOf(S, s);
  const ord = [...(s.pruebas || [])].sort((a, b) => (L.pDate(S, s, a).d || 'z').localeCompare(L.pDate(S, s, b).d || 'z'));
  const wk = c && c.semana1 ? Math.floor((Date.parse(TODAY) - Date.parse(L.monday(c.semana1))) / 6048e5) + 1 : 0;
  const tem = (s.bloques || []).map(b => `<div class="tm-b"><b>${esc(b.nombre)}</b>${(b.temas || []).map(t => {const sm = t.semanas || [], now = sm.includes(wk); return `<div class="tm-t ${now ? 'now' : ''}"><span>${esc(t.id)} · ${esc(t.nombre)}</span><small>${sm.length ? (sm.length > 1 ? 'semanas ' + sm[0] + '–' + sm[sm.length - 1] : 'semana ' + sm[0]) : ''}${now ? ' · esta semana' : ''}</small></div>`}).join('')}</div>`).join('');
  const prof = (s.profesores || []).map(x => esc(x.nombre) + (x.correo ? ` (<a href="mailto:${esc(x.correo)}">${esc(x.correo)}</a>)` : '')).join(', ');
  return `<section class="card"><h2>Ficha y pruebas</h2><div class="fields">
    <div class="field"><span class="lbl">Créditos</span>${stepper({key: 'creditos', value: +s.creditos || 0, step: .5, min: 0, max: 30, fmt: v => v ? dec(v, 1) + ' ECTS' : 'Sin créditos', label: 'Créditos ECTS'})}</div>
    <div class="field wide"><span class="lbl">Cuatrimestre</span>${chips({key: 'cuat', value: s.cuat || '', label: 'Cuatrimestre', options: [{v: '', label: 'Sin cuatrimestre'}, ...cuats.map(x => ({v: x.id, label: x.nombre + ' · ' + x.id.split('-').slice(0, 2).join('-')})), {v: 'anual', label: 'Anual'}]})}</div>
    ${(s.caminos || []).length > 1 ? `<div class="field wide"><span class="lbl">Tu camino</span>${seg({key: 'camino', value: cam ? cam.id : '', options: s.caminos.map(x => ({v: x.id, label: x.nombre})), label: 'Forma de aprobar'})}</div>` : ''}</div>
    ${!+s.creditos ? '<p class="sub">Sin créditos, el plan la cuenta como de 6 ECTS.</p>' : ''}
    ${cam && cam.nota ? `<p class="sub">Nota: ${esc(cam.nota)}</p>` : ''}${prof ? `<p class="sub">Profesores: ${prof}</p>` : ''}
    <h3 class="h3">Pruebas${ayuda(`Las tareas de cada tema van a la siguiente prueba de tu camino que lo evalúa, y deben estar hechas ${L.MARGEN} días antes de un examen. Al pasar la fecha, pon tu nota. Un trabajo voluntario se marca «Entregado» y, cuando sepas la nota (de 0 a 10), la app calcula los puntos que suma.`)}</h3>
    <div class="ptable">${ord.map(p => pruebaRow(s, p)).join('') || '<p class="sub">Sin pruebas. Añádelas aquí o con la ficha de la IA.</p>'}</div>${addPrueba('final')}
    ${tem ? `<h3 class="h3">Temario</h3><div class="tm">${tem}</div>` : ''}</section>`;
}
/* Unir asignaturas que parecen la misma (p. ej. «Diseño Gráfico Parcial 1» y «… Final»). */
function mergeCard() {
  const pr = L.mergeProposal(S); if (!pr.length) return '';
  return `<section class="card"><h2>Unir asignaturas</h2>${pr.map((x, i) => `<div class="prev"><b>${esc(x.nombre)}</b><span>${x.ids.map(id => esc(S.subs[id].nombre)).join(' + ')} → ${esc(x.nombre)}, con ${x.ids.length} pruebas.</span><div class="row-btns"><button class="btn" data-merge="${i}">Unir</button></div></div>`).join('')}</section>`;
}
/* Cuatrimestres que vienen del calendario (texto de la IA). */
function cuatsCard() {
  const cs = S.app.cuats || [];
  return `<section class="card"><h2>Cuatrimestres</h2>${cs.length ? `<div class="ptable">${cs.map(c => {const n = S.app.order.filter(id => S.subs[id] && S.subs[id].cuat === c.id).length; return `<div class="pr"><div class="w"><b>${esc(c.nombre)} · ${esc(c.id.split('-').slice(0, 2).join('-'))}</b><small>${c.semana1 ? 'Clases del ' + dayLabel(c.semana1) + ' al ' + dayLabel(c.finClases) : ''}${c.examenes && c.examenes.desde ? ' · exámenes del ' + dayLabel(c.examenes.desde) + ' al ' + dayLabel(c.examenes.hasta) : ''} · ${n} ${n === 1 ? 'asignatura' : 'asignaturas'}</small></div></div>`}).join('')}</div>` : '<p class="sub">Todavía no hay. Vienen con el texto del calendario: + Añadir › Calendario.</p>'}</section>`;
}
/* Copia de todos los datos: se descarga y queda también en este navegador. */
function backupNow(tag) {
  const t = JSON.stringify(S); try {localStorage.setItem('hoja-carga-copia', t)} catch (e) {}
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], {type: 'application/json'})); a.download = `la-hoja-copia-${tag}-${TODAY}.json`; document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- Añadir ---------- */
/* ---------- Añadir: preparar el curso (clases nuevas y calendario) ---------- */
const TYPES = [
  {v: 'materia', n: 'Materia', d: 'Tiene exámenes, prácticas y entregas. Le pones tareas para cada uno.', ej: 'p. ej. Mecánica de Fluidos, Estructuras'},
  {v: 'proyecto', n: 'Proyecto', d: 'Trabajo largo y continuado, con varios hitos. El hito final puede no tener fecha todavía.', ej: 'p. ej. TFG, un proyecto de equipo'},
  {v: 'trabajo', n: 'Trabajo', d: 'Encargo corto con una entrega. Tareas hasta esa fecha y listo.', ej: 'p. ej. un informe, un póster, una práctica suelta'}];
const WDL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const clasesTxt = cl => cl.map(c => WDL[c.dia] + ' ' + c.ini + '–' + c.fin + (c.aula ? ' (' + c.aula + ')' : '')).join(', ');
/* Lo que la app ya sabe de la clase nueva: va al texto de la IA para que todo quede unificado. */
function known() {
  const pend = L.pendingFromCal(S), pd = nType === 'materia' ? pend.find(x => x.sid === nPend) : null;
  const nombre = pd ? pd.nombre : nName.trim(), id = pd ? pd.sid : L.slug(nombre || '');
  const rows = [['Nombre', nombre || '—']], said = [`- id: ${id || '(el nombre en minúsculas y con guiones)'}`, `- nombre: ${nombre || '(el de la guía)'}`];
  if (nType === 'materia') {
    const c = pd && (S.app.cuats || []).find(x => x.id === pd.cuat);
    if (c) {rows.push(['Cuatrimestre', c.nombre + (c.semana1 ? ' · ' + dayLabel(c.semana1, {weekday: undefined}) + ' – ' + dayLabel(c.finClases, {weekday: undefined}) : '')]); said.push(`- cuatrimestre: ${String(c.id).split('-').pop()} (${c.nombre})`)}
    if (pd) {rows.push(['Clases', clasesTxt(pd.clases)]); said.push(`- clases: ${clasesTxt(pd.clases)}`)}
    rows.push(['Créditos, pruebas y temario', 'de la guía docente']);
  } else if (nType === 'proyecto') {rows.push(['Hitos', 'de lo que adjuntes'], ['Hito final', 'puede quedar sin fecha'], ['Tareas', 'por hito, en orden'])}
  else {
    const m = S.subs[nMat]; rows.push(['Materia', m ? m.nombre : 'Ninguna'], ['Entrega', nFecha ? dayLabel(nFecha, {weekday: 'long', month: 'long'}) : 'la fecha la saca la IA']);
    said.push(`- materia: ${m ? m.id + ' (' + m.nombre + ')' : 'ninguna'}`); if (nFecha) said.push(`- fecha de entrega: ${nFecha}`);
  }
  return {id, nombre, pd, rows, said: 'Ya sé esto; úsalo tal cual:\n' + said.join('\n')};
}
function reviewBlock() {
  const r = draft.res, ds = draft.diffs || [];
  const subs = r && r.ok && r.subs ? r.subs : [], anyNew = subs.some(x => !S.subs[L.matchSub(S, x.id)] && !S.subs[x.id]);
  let res = '';
  if (r && r.ok && r.kind === 'cal') {const c = r.cal, n = c.horarios.reduce((a, h) => a + h.clases.length, 0), miss = [...new Set(c.horarios.flatMap(h => h.clases.map(x => x.sid)))].filter(id => !L.matchSub(S, id));
    res = `<div class="prev"><b>Calendario ${esc(c.curso)}</b><span>${c.cuats.map(x => esc(x.nombre)).join(', ')}. ${c.dias.length} días especiales, ${c.horarios.length} ${c.horarios.length === 1 ? 'horario' : 'horarios'} con ${n} clases a la semana.</span>${miss.length ? `<ul><li>Materias de tu horario sin crear: ${miss.length}. Te saldrán en «Nueva clase» para crearlas con lo que ya se sabe.</li></ul>` : ''}</div>`}
  else if (r && r.ok && r.kind === 'tareas') res = '<ul class="errs"><li>Esto son tareas: añádelas desde la página de su clase, con «+ Añadir tareas».</li></ul>';
  else if (subs.length) res = subs.map((x, i) => {const id = L.matchSub(S, x.id) || x.id, ex = S.subs[id], d = ds[i];
    if (r.kind === 'ficha') return `<div class="prev"><b>${esc(x.nombre)}: ${ex ? 'nueva ficha, conservando tareas y progreso' : x.tipo === 'proyecto' ? 'proyecto nuevo' : x.tipo === 'trabajo' ? 'trabajo nuevo' : 'materia nueva'}</b><span>${x.tipo === 'proyecto' ? x.pruebas.length + ' hitos y ' + (x.grupos || []).reduce((a, g) => a + (g.tareas || []).length, 0) + ' tareas.' : x.tipo === 'trabajo' ? `Entrega ${x.pruebas[0].fecha ? 'el ' + dayLabel(x.pruebas[0].fecha) : 'sin fecha'}; ${(x.grupos[0] || {tareas: []}).tareas.length} tareas.` : `${dec(x.creditos, 1)} ECTS, ${x.bloques.length} bloques, ${x.bloques.reduce((a, b) => a + b.temas.length, 0)} temas, ${x.pruebas.length} pruebas y ${x.caminos.length} ${x.caminos.length === 1 ? 'camino' : 'caminos'}${x.caminos.length ? ' (' + x.caminos.map(c => esc(c.nombre)).join(', ') + ')' : ''}.`}</span></div>`;
    return `<div class="prev"><b>${esc(x.nombre)}: ${ex ? 'actualización conservando tu progreso' : 'nueva'}</b>
     <span>${x.grupos.length} grupos, ${x.grupos.reduce((a, g) => a + (g.tareas || []).length, 0)} tareas y ${fmt(x.grupos.reduce((a, g) => a + (g.tareas || []).reduce((b, t) => b + t.min, 0), 0))} estimadas.</span>
     ${ex && d ? `<ul>${d.added.length ? `<li>Tareas nuevas: ${d.added.map(esc).join(', ')}</li>` : ''}${d.changed.length ? `<li>Cambian: ${d.changed.map(esc).join(', ')}</li>` : ''}${d.removed.length ? `<li>Desaparecen: ${d.removed.map(y => esc(y.nombre) + (y.done ? ' (estaba hecha)' : '')).join(', ')}</li>` : ''}<li>${d.keep} tareas siguen igual, con su progreso.</li></ul>` : ''}</div>`}).join('');
  const canApply = r && r.ok && r.kind !== 'tareas';
  return `<label class="lbl" for="pasted">Resultado de la IA</label><textarea id="pasted" placeholder='Pega aquí el bloque que empieza por { "formato": "hoja-carga/2" …'>${esc(draft.text)}</textarea>
   <div class="row-btns"><button class="btn ghost" data-check="1">Comprobar</button></div>
   ${r && !r.ok ? `<ul class="errs">${r.errors.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${res}${canApply ? `<div class="row-btns"><button class="btn" data-apply-sub="1">${anyNew ? 'Crear' : 'Aplicar'}</button></div>` : ''}`;
}
const stepH = (n, t, tip) => `<div class="steph"><span class="steph-n num">${n}</span><h2>${t}${tip ? ayuda(tip) : ''}</h2></div>`;
function renderAdd() {
  const head = `<div class="add-h"><div><h1>Añadir${ayuda('Aquí se prepara el curso. Las tareas se añaden dentro de cada clase.')}</h1></div>${seg({key: 'addTab', value: addTab, options: [{v: 'clase', label: 'Nueva clase'}, {v: 'cal', label: 'Calendario y horario'}], label: 'Qué vas a preparar'})}</div>`;
  if (addTab === 'cal') {pKind = 'cal';
    $('main').innerHTML = head + `<section class="card">${stepH(1, 'Pásale tu calendario a la IA')}
     <div class="promptbox" id="promptbox" tabindex="0">${esc(promptText())}</div><div class="row-btns"><button class="btn" data-copy="1">Copiar texto para la IA</button>${ayuda('Adjunta el calendario escolar y los horarios de clase en PDF. Saca cuatrimestres, festivos, días con horario cambiado y tus clases. Las materias de tu horario te saldrán después para crearlas.')}<span class="status" id="copied"></span></div></section>
     <section class="card">${stepH(2, 'Pega lo que te dé')}${reviewBlock()}</section>
     <section class="card"><h2>Tu semana${ayuda('Las franjas en las que estudias están en General › Tu horario habitual.')}</h2><div class="row-btns"><button class="btn ghost" data-scope="general">Ir a General</button></div></section>`;
    return;
  }
  pKind = 'new';
  const k = known(), pend = L.pendingFromCal(S), mats = S.app.order.filter(id => L.isMateria(S.subs[id]));
  const types = TYPES.map(t => `<button class="tcard t-${t.v}" data-set="nType" data-val="${t.v}" aria-pressed="${nType === t.v}"><span class="tc-h"><i class="tc-sh"></i><b>${t.n}</b></span><span class="tc-d">${t.d}</span><small class="num">${t.ej}</small></button>`).join('');
  let which = '';
  if (nType === 'materia') which = `<p class="sub">${pend.length ? 'Están en tu horario y aún no las has creado. Elige una y usará su horario.' : S.app.cal ? 'Ya tienes creadas todas las de tu horario. Escribe el nombre de otra.' : 'Cuando añadas el calendario (pestaña de arriba), aquí saldrán las materias de tu horario.'}</p>
    <div class="pchips">${pend.map(x => `<button class="pchip" data-set="nPend" data-val="${esc(nPend === x.sid ? '' : x.sid)}" aria-pressed="${nPend === x.sid}"><b>${esc(x.nombre)}</b><small class="num">${esc(clasesTxt(x.clases))}</small></button>`).join('')}
    <span class="pother"><label for="n-nom" class="lbl">${pend.length ? 'u otra' : 'Nombre'}</label><input id="n-nom" type="text" value="${esc(nPend ? '' : nName)}" placeholder="Nombre de la materia"></span></div>`;
  else which = `<div class="fields"><div class="field wide"><label class="lbl" for="n-nom">Nombre</label><input id="n-nom" type="text" value="${esc(nName)}" placeholder="${nType === 'proyecto' ? 'TFG' : 'Informe de…'}"></div>
    ${nType === 'proyecto' ? '' : `<div class="field"><span class="lbl">Entrega</span>${datePick({key: 'nFecha', value: nFecha, open: pick === 'nFecha|', month: pickMonth, today: TODAY, label: 'Fecha de entrega', foot: ''})}</div>
    <div class="field wide"><span class="lbl">De la materia (opcional)</span>${chips({key: 'nMat', value: nMat, options: [{v: '', label: 'Ninguna'}, ...mats.map(id => ({v: id, label: S.subs[id].nombre, sw: colorOf(id)}))], label: 'Materia del trabajo'})}</div>`}</div>`;
  const attach = nType === 'materia' ? 'la guía de aprendizaje en PDF (no el texto copiado: las tablas solo se ven en la imagen).' : nType === 'proyecto' ? 'el enunciado, la rúbrica o el calendario del proyecto.' : 'el enunciado del trabajo.';
  $('main').innerHTML = head + `<section class="card">${stepH(1, '¿Qué vas a crear?')}<div class="tcards">${types}</div></section>
   <section class="card">${stepH(2, '¿Cuál?')}${which}</section>
   <section class="card">${stepH(3, 'Lo que ya sabe La Hoja', 'Va dentro del texto para la IA, así todo queda con los mismos datos. Lo que falte lo saca la IA de lo que le adjuntes.')}
    <div class="known">${k.rows.map(([l, v]) => `<div><span>${esc(l)}</span><b class="num">${esc(v)}</b></div>`).join('')}</div></section>
   <section class="card">${stepH(4, 'Pásalo a la IA y pega lo que te dé')}<div class="ia2"><div>
    <div class="promptbox" id="promptbox" tabindex="0">${esc(promptText())}</div>
    <div class="row-btns"><button class="btn" data-copy="1" ${k.nombre ? '' : 'disabled'}>Copiar texto para la IA</button>${ayuda('Adjunta ' + attach)}<button class="btn ghost" data-newclass="1" ${k.nombre ? '' : 'disabled'}>Crear sin IA</button><span class="status" id="copied"></span><span class="status neg">${esc(formErr)}</span></div></div>
    <div>${reviewBlock()}</div></div></section>`;
}
/* Texto para la IA según lo elegido, con lo que ya se sabe dentro. */
function promptText() {
  if (pKind === 'cal') {const l = S.app.order.filter(id => L.isMateria(S.subs[id])).map(id => S.subs[id].nombre).join('; '); return l ? PROMPT_CAL.replace(/\{\{LISTA[^}]*\}\}/, l) : PROMPT_CAL}
  const k = known();
  if (nType === 'materia') return PROMPT_FICHA.replace('\n\nGenera un único', '\n\n' + k.said + '\n\nGenera un único').replace('"id": "id-corto"', `"id": "${k.id || 'id-corto'}"`).replace('"nombre": "Nombre de la asignatura"', `"nombre": "${k.nombre || 'Nombre de la asignatura'}"`);
  const m = S.subs[nMat], base = nType === 'proyecto' ? PROMPT_PROYECTO : PROMPT_TRABAJO;
  return base.replace('{{SABIDO}}', k.said).replace(/\{\{ID\}\}/g, k.id).replace(/\{\{NOMBRE\}\}/g, k.nombre).replace(/\{\{MATERIA\}\}/g, m ? m.id : '');
}
/* Actualizar una clase con un texto nuevo de la IA, sin perder lo hecho. */
function fichaPrompt(s) {
  const cl = [];
  for (const h of (S.app.cal && S.app.cal.horarios) || []) for (const c of h.clases || []) if ((L.matchSub(S, c.sid) || c.sid) === s.id && !cl.some(x => x.dia === c.dia && x.ini === c.ini)) cl.push(c);
  const c = L.cuatOf(S, s), said = ['Ya sé esto; úsalo tal cual:', `- id: ${s.id}`, `- nombre: ${s.nombre}`];
  if (c) said.push(`- cuatrimestre: ${String(c.id).split('-').pop()} (${c.nombre})`);
  if (cl.length) said.push(`- clases: ${clasesTxt(cl)}`);
  if (s.tipo === 'proyecto' || s.tipo === 'trabajo') {const m = S.subs[s.materia]; return (s.tipo === 'proyecto' ? PROMPT_PROYECTO : PROMPT_TRABAJO).replace('{{SABIDO}}', said.join('\n')).replace(/\{\{ID\}\}/g, s.id).replace(/\{\{NOMBRE\}\}/g, s.nombre).replace(/\{\{MATERIA\}\}/g, m ? m.id : '')}
  return PROMPT_FICHA.replace('\n\nGenera un único', '\n\n' + said.join('\n') + '\n\nGenera un único').replace('"id": "id-corto"', `"id": "${s.id}"`).replace('"nombre": "Nombre de la asignatura"', `"nombre": "${s.nombre}"`);
}
function uApply(T, r, keep) {
  if (r.kind === 'tareas') L.applyTareas(T, scope, r.grupos, keep);
  else if (r.kind === 'ficha') {const f = r.subs[0], gs = f.grupos || []; L.applyFicha(T, {...f, id: scope, grupos: []}); if (gs.length) L.applyTareas(T, scope, gs, keep)}
  else L.applySub(T, {...r.subs[0], id: scope}, keep);
}
/* Texto para pedir las tareas otra vez: lleva las que tienes, para que la IA las reorganice
   conservando sus id o las deje como están. */
/* Texto para actualizar toda la clase: la ficha (pruebas, fechas, temario…) y las tareas, con lo
   que ya hay dentro para que la IA lo corrija y lo complete conservando los id. */
function updAllPrompt(s) {
  const pr = (s.pruebas || []).map(p => {const d = L.pDate(S, s, p); return `- ${p.id} · ${p.nombre} (${p.tipo}${d.d ? ', ' + d.d + (d.aprox ? ' aprox.' : '') : ', sin fecha'}${p.peso && s.tipo !== 'proyecto' ? ', ' + p.peso + ' %' : ''})`}).join('\n');
  const tem = (s.bloques || []).map(b => `- ${b.id} · ${b.nombre}: ` + (b.temas || []).map(t => t.id + ' ' + t.nombre).join('; ')).join('\n');
  const pend = [], hechas = [];
  for (const g of s.grupos || []) {if (g.manual) continue; for (const t of g.tareas || []) ((s.done || {})[s.id + '/' + t.id] ? hechas : pend).push(`- ${t.id} · ${t.nombre} (grupo ${g.id} «${g.nombre}»${g.tema ? ', tema ' + g.tema : g.bloque ? ', bloque ' + g.bloque : g.prueba ? ', prueba ' + g.prueba : ''}${t.min ? ', ' + t.min + ' min' : ''})`)}
  const tr = s.tipo === 'trabajo', key = s.tipo === 'proyecto' ? 'proyecto' : tr ? 'trabajo' : 'asignatura';
  const now = `Esto es lo que tengo ahora. Corrígelo y complétalo con lo que te adjunto: añade las pruebas, exámenes o entregas que falten, corrige fechas, pesos y temario, y conserva el id de todo lo que siga.\n${pr ? (s.tipo === 'proyecto' ? 'Hitos:\n' : tr ? 'Entrega:\n' : 'Pruebas:\n') + pr : ''}${tem ? '\nTemario:\n' + tem : ''}`;
  const tasks = `\n\nTareas: ${tr ? 'en "tareas"' : `dentro de "${key}" añade también "grupos" con las tareas, con esta forma: [{"id": "torsion", "nombre": "Torsión", "tema": "1.2", "tipo": "ejercicios", "tareas": [{"id": "tor1", "nombre": "Ej 1", "detalle": "En una línea", "minutos": 30}]}]. Cada grupo o tarea dice su "tema", "bloque" o "prueba" con los id de la ficha. tipo de grupo: ejercicios, examen o bloque. minutos realistas en múltiplos de 5`}. Si no se sabe cuánto llevará una tarea, usa "minutos_por_dia" (rato diario hasta acabarla) en vez de "minutos": de cada clase solo sale una de esas a la vez y la siguiente cuando se acaba la anterior, también entre grupos, así que ordena grupos y tareas como se harán. Estas son las tareas que ya tengo: reorganízalas con la información nueva, conserva el id de las que sigan (aunque cambies su grupo, nombre o minutos), añade las que falten y deja como están las que no haga falta tocar. No quites ninguna pendiente salvo que ya no tenga sentido.\nPendientes:\n${pend.join('\n') || '- (ninguna)'}${hechas.length ? `\nYa hechas (inclúyelas igual, con su mismo id):\n${hechas.join('\n')}` : ''}`;
  return fichaPrompt(s).replace('\n\nGenera un único', '\n\n' + now + tasks + '\n\nGenera un único');
}
function updTasksPrompt(s) {
  const pend = [], hechas = [];
  for (const g of s.grupos || []) {if (g.manual) continue; for (const t of g.tareas || []) ((s.done || {})[s.id + '/' + t.id] ? hechas : pend).push(`- ${t.id} · ${t.nombre} (grupo ${g.id}${t.min ? ', ' + t.min + ' min' : ''})`)}
  const extra = `\n\nEstas son las tareas que ya tengo. Con la información nueva, reorganízalas: conserva el id de las que sigan (aunque cambies su grupo, nombre o minutos), añade las que falten y deja como están las que no haga falta tocar. No quites ninguna pendiente salvo que ya no tenga sentido.\nPendientes:\n${pend.join('\n') || '- (ninguna)'}${hechas.length ? `\nYa hechas (no las repitas ni cambies su id):\n${hechas.join('\n')}` : ''}`;
  const keep = tTgt; tTgt = 'all'; const base = taskPrompt(s); tTgt = keep;
  return base.replace('\n\nGenera un único', extra + '\n\nGenera un único');
}
function uCheck() {
  const r = L.parseText(uDraft.text); uDraft.prev = null;
  if (r.ok && (r.kind === 'cal' || (r.subs && r.subs.length !== 1))) {uDraft.res = {ok: false, errors: [r.kind === 'cal' ? 'Esto es el calendario: pégalo en + Añadir › Calendario y horario.' : 'Trae varias clases: pega solo la de esta.']}; return}
  uDraft.res = r; if (!r.ok) return;
  const T = JSON.parse(JSON.stringify(S)), old = L.taskList(S, scope), done = old.filter(t => t.done).length;
  uApply(T, r, false);
  const nm = X => {const m = {}; for (const g of (X.subs[scope] || {grupos: []}).grupos) for (const t of g.tareas || []) m[scope + '/' + t.id] = t.nombre; return m}, n0 = nm(S), n1 = nm(T);
  const nw = L.taskList(T, scope), nk = new Set(nw.map(t => t.key)), ok = new Set(old.map(t => t.key));
  const ps0 = S.subs[scope].pruebas || [], ps1 = (T.subs[scope] || {}).pruebas || [], dOf = (X, sb, p) => L.pDate(X, sb, p).d;
  const cfg = r.kind === 'tareas' ? [] : [
    ...ps1.filter(p => !ps0.some(q => q.id === p.id)).map(p => 'nueva: ' + p.nombre + (dOf(T, T.subs[scope], p) ? ' (' + dayLabel(dOf(T, T.subs[scope], p)) + ')' : '')),
    ...ps0.filter(p => !ps1.some(q => q.id === p.id)).map(p => 'quitada: ' + p.nombre),
    ...ps1.filter(p => {const q = ps0.find(x => x.id === p.id); return q && dOf(S, S.subs[scope], q) !== dOf(T, T.subs[scope], p)}).map(p => p.nombre + (dOf(T, T.subs[scope], p) ? ' pasa al ' + dayLabel(dOf(T, T.subs[scope], p)) : ' se queda sin fecha'))];
  uDraft.prev = {cfg, done, gone: old.filter(t => !t.done && !nk.has(t.key)).map(t => n0[t.key]), added: nw.filter(t => !ok.has(t.key)).map(t => n1[t.key]), kind: r.kind};
}
function updPanel(s) {
  const r = uDraft.res, p = uDraft.prev, ls = a => a.slice(0, 8).map(esc).join(', ') + (a.length > 8 ? ' y ' + (a.length - 8) + ' más' : '');
  return `<section class="card upd"><div class="addt-h"><h2>Actualizar con texto nuevo${ayuda('Lo que ya has hecho, el tiempo estudiado, tus notas y tus fechas se quedan siempre.')}</h2><button class="icon round" data-update="0" aria-label="Cerrar">×</button></div>
   <div class="upd-main"><p><b>1.</b> Copia este texto y pásaselo a la IA con ${s.tipo === 'proyecto' ? 'lo nuevo del proyecto' : s.tipo === 'trabajo' ? 'el enunciado' : 'la guía docente y lo que tengas nuevo (exámenes, hojas, apuntes)'}. Lleva toda la información de la ${s.tipo === 'proyecto' ? 'clase' : s.tipo === 'trabajo' ? 'clase' : 'materia'} y tus tareas, para que corrija la configuración y reorganice las tareas sin perderlas.</p>
   <div class="promptbox" id="upromptbox" tabindex="0">${esc(updAllPrompt(s))}</div><div class="row-btns"><button class="btn" data-copy="u">Copiar texto para la IA</button></div>
   <details class="upd-p"><summary>Solo las tareas (sin tocar la configuración)</summary><div class="promptbox" id="u2promptbox" tabindex="0">${esc(updTasksPrompt(s))}</div><div class="row-btns"><button class="btn ghost" data-copy="u2">Copiar este texto</button></div></details></div>
   <p><b>2.</b> Pega aquí lo que te dé.</p>
   <label class="lbl" for="upasted">Texto nuevo</label><textarea id="upasted" placeholder='{ "formato": "hoja-carga/2", … }'>${esc(uDraft.text)}</textarea>
   <div class="row-btns"><button class="btn ghost" data-ucheck="1">Comprobar</button><span class="status" id="copied"></span></div>
   ${r && !r.ok ? `<ul class="errs">${r.errors.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
   ${p ? `<div class="prev"><b>${p.kind === 'tareas' ? 'Tareas nuevas para ' + esc(s.nombre) : p.kind === 'ficha' ? 'Información nueva de ' + esc(s.nombre) + (uDraft.res.subs[0].grupos && uDraft.res.subs[0].grupos.length ? ', con sus tareas' : ': las tareas no se tocan') : 'Texto completo de ' + esc(s.nombre)}</b><ul>
     <li>${p.done === 1 ? 'Se conserva tu tarea hecha' : p.done ? 'Se conservan tus ' + p.done + ' tareas hechas' : 'Se conserva'}, el tiempo estudiado, tus notas y tus fechas.</li>
     ${p.cfg && p.cfg.length ? `<li>${s.tipo === 'proyecto' ? 'Hitos' : s.tipo === 'trabajo' ? 'Entrega' : 'Pruebas'}: ${ls(p.cfg)}</li>` : ''}
     ${p.added.length ? `<li>Tareas nuevas: ${ls(p.added)}</li>` : ''}${p.gone.length ? `<li>No vienen en el texto nuevo (sin hacer): ${ls(p.gone)}</li>` : ''}</ul>
     ${p.gone.length ? `<div class="upd-k">${seg({key: 'uKeep', value: uKeep ? '1' : '0', options: [{v: '1', label: 'Mantenerlas'}, {v: '0', label: 'Quitarlas'}], label: 'Qué hacer con las pendientes que no vienen'})}<small>${uKeep ? 'Se quedan como están, en su grupo.' : 'Se quitan: el texto nuevo las ha reorganizado.'}</small></div>` : ''}</div>
     <div class="row-btns"><button class="btn" data-uapply="1">Aplicar</button></div>` : ''}</section>`;
}
/* Texto para añadir tareas a una clase, con a qué van. */
function tgtInfo(s) {
  if (s.tipo === 'trabajo') return {kind: 'p', id: 'entrega', p: s.pruebas[0]};
  const [k, ...r] = (tTgt || 'all').split(':'), id = r.join(':');
  if (k === 'p') {const p = (s.pruebas || []).find(x => x.id === id); if (p) return {kind: 'p', id, p}}
  if (k === 't') {for (const b of s.bloques || []) {const t = (b.temas || []).find(x => x.id === id); if (t) return {kind: 't', id, t}}}
  return {kind: 'all'};
}
function taskPrompt(s) {
  const tem = (s.bloques || []).map(b => `- Bloque ${b.id}: ${b.nombre}\n` + (b.temas || []).map(t => `  - Tema ${t.id}: ${t.nombre}`).join('\n')).join('\n') || (s.tipo === 'asignatura' || !s.tipo ? '(Sin temario en la app: agrupa por temas con id que tú elijas.)' : '(No tiene temas: no pongas "tema" ni "bloque".)');
  const g = tgtInfo(s), name = s.tipo === 'proyecto' ? 'el proyecto ' + s.nombre : s.tipo === 'trabajo' ? 'el trabajo ' + s.nombre : s.nombre;
  const line = g.kind === 'p' ? `\n\nTodas las tareas van a «${g.p.nombre}»: pon "prueba": "${g.p.id}" en cada grupo y no las pongas en otra.` : g.kind === 't' ? `\n\nTodas las tareas son del tema ${g.t.id} (${g.t.nombre}): pon "tema": "${g.t.id}" en cada grupo.` : s.tipo === 'proyecto' ? `\n\nHitos del proyecto (pon "prueba" con el id del hito al que va cada grupo):\n${(s.pruebas || []).map(p => `- ${p.id}: ${p.nombre}${p.fecha ? ' (' + p.fecha + ')' : ' (sin fecha)'}`).join('\n')}` : '';
  return PROMPT_TAREAS.replace(/\{\{ASIGNATURA[^}]*\}\}/g, name).replace(/\{\{TEMAS[^}]*\}\}/g, tem).replace(/\{\{ID[^}]*\}\}/g, s.id).replace('\n\nGenera un único', line + '\n\nGenera un único');
}
function tCheck(s) {
  const r = L.parseText(tDraft.text);
  if (r.ok && r.kind !== 'tareas') {tDraft.res = {ok: false, errors: ['Esto no son tareas: créalo desde + Añadir.']}; return}
  if (r.ok) {
    const g = tgtInfo(s), has = x => x.prueba || x.tema || x.bloque;
    if (g.kind !== 'all') r.grupos.forEach(x => {if (!has(x) && !(x.tareas || []).some(has)) x[g.kind === 'p' ? 'prueba' : 'tema'] = g.id});
    tDraft.diffs = [L.diffSub(s, {...s, grupos: [...s.grupos.filter(x => !r.grupos.some(y => y.id === x.id)), ...r.grupos]})];
  }
  tDraft.res = r;
}
/* Panel «Añadir tareas» dentro de la clase: a qué van y cómo (IA o a mano). */
function addTasksPanel(s) {
  const mk = (v, n, sub, done) => `<button class="pchip ${done ? 'dim' : ''}" data-set="tTgt" data-val="${esc(v)}" aria-pressed="${(tTgt || 'all') === v}"><b>${esc(n)}</b><small class="num">${esc(sub)}</small></button>`;
  const pd = p => {const d = L.pDate(S, s, p).d; return d ? dayLabel(d) : 'sin fecha'};
  let tg = '';
  if (s.tipo !== 'trabajo') {
    const pr = (s.pruebas || []).map(p => {const n = (s.notasP || {})[p.id]; return mk('p:' + p.id, p.nombre, n !== undefined ? 'hecho' + (n !== 'x' ? ' · ' + dec(+n, 1) : '') : pd(p) + (p.peso && s.tipo !== 'proyecto' ? ' · ' + p.peso + ' %' : ''), n !== undefined)}).join('');
    const tm = (s.bloques || []).flatMap(b => (b.temas || []).map(t => mk('t:' + t.id, 'Tema ' + t.id + ' · ' + t.nombre, b.nombre))).join('');
    tg = `<div class="tgt"><h3>¿A qué van?</h3>${pr ? `<span class="sn-l">${s.tipo === 'proyecto' ? 'Hitos' : 'Pruebas y entregas'}</span><div class="pchips">${pr}</div>` : ''}${tm ? `<span class="sn-l">Temas</span><div class="pchips">${tm}</div>` : ''}<span class="sn-l">Sin elegir</span><div class="pchips">${mk('all', s.tipo === 'proyecto' ? 'Todo el proyecto' : 'Toda la materia', s.tipo === 'proyecto' ? 'la IA las reparte por hitos' : 'la IA las reparte por temas')}</div></div>`;
  }
  const g = tgtInfo(s);
  let sum = 'La IA pondrá cada tarea en su ' + (s.tipo === 'proyecto' ? 'hito' : 'tema') + ' y la app la mandará adonde toque.';
  if (g.kind === 'p') {const d = L.pDate(S, s, g.p).d, ex = L.EXAM_TIPOS.includes(g.p.tipo);
    sum = `Irán a «${g.p.nombre}»${d ? ' (' + dayLabel(d) + ')' : ', que aún no tiene fecha'}.` + (d ? ex ? ` Tienen que estar hechas el ${dayLabel(L.addDays(d, -L.MARGEN))}: son ${L.MARGEN} días de margen para repasar.` : ' Sin margen: es una entrega.' : ' Irán después de las que tienen fecha.')}
  if (g.kind === 't') sum = `Tema ${g.t.id} · ${g.t.nombre}. La app las manda a la prueba que lo evalúa según tu camino.`;
  const tr = tDraft.res, d = (tDraft.diffs || [])[0];
  const ia = `<div class="promptbox" id="tpromptbox" tabindex="0">${esc(taskPrompt(s))}</div><div class="row-btns"><button class="btn" data-copy="t">Copiar texto para la IA</button>${ayuda('Adjunta hojas de problemas, exámenes de otros años o apuntes' + (g.kind === 'all' ? '' : ' de ' + (g.kind === 'p' ? g.p.nombre : 'ese tema')) + '.')}<span class="status" id="copied"></span></div>
   <label class="lbl" for="tpasted">Resultado de la IA</label><textarea id="tpasted" placeholder="Pega aquí lo que te dé la IA">${esc(tDraft.text)}</textarea>
   <div class="row-btns"><button class="btn ghost" data-tcheck="1">Comprobar</button></div>
   ${tr && !tr.ok ? `<ul class="errs">${tr.errors.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
   ${tr && tr.ok ? `<div class="prev"><b>${tr.grupos.length} ${tr.grupos.length === 1 ? 'grupo' : 'grupos'} con ${tr.grupos.reduce((a, x) => a + (x.tareas || []).length, 0)} tareas</b><span>Los grupos con el mismo id se sustituyen conservando tu progreso; los demás no se tocan.</span>${d ? `<ul>${d.added.length ? `<li>Nuevas: ${d.added.map(esc).join(', ')}</li>` : ''}${d.changed.length ? `<li>Cambian: ${d.changed.map(esc).join(', ')}</li>` : ''}</ul>` : ''}</div><div class="row-btns"><button class="btn" data-tapply="1">Añadir</button></div>` : ''}`;
  return `<div class="addt-open"><div class="addt-h"><h3>Añadir tareas${s.tipo === 'trabajo' ? ' a la entrega' : ''}${ayuda(sum)}</h3><button class="icon round" data-planadd="0" aria-label="Cerrar">×</button></div>
   <div class="addt-g">${tg}<div class="addt-m">${seg({key: 'tMode', value: tMode, options: [{v: 'ia', label: 'Con la IA'}, {v: 'mano', label: 'A mano'}], label: 'Cómo añadirlas'})}${tMode === 'ia' ? ia : manualForm(scope)}</div></div></div>`;
}
function checkDraft() {
  draft.res = L.parseText(draft.text);
  const r = draft.res;
  if (r.ok && r.kind === 'tareas') {const sid = L.matchSub(S, r.sid), old = S.subs[sid]; draft.diffs = old ? [L.diffSub(old, {...old, grupos: [...old.grupos.filter(g => !r.grupos.some(x => x.id === g.id)), ...r.grupos]})] : null}
  else draft.diffs = r.ok && r.subs && r.kind !== 'ficha' ? r.subs.map(x => L.diffSub(S.subs[x.id] || null, x)) : null;
}

/* ---------- General ---------- */
function getSlots(sk) {
  const [k, v] = sk.split(':');
  if (k === 'sched') return L.schedSlots(S.app, +v);
  const x = S.app.days.find(y => y.d === sk.slice(4));
  return x ? (x.slots || []) : [];
}
function setSlots(sk, slots) {
  const [k, v] = sk.split(':');
  if (k === 'sched') {S.app.sched = S.app.sched || {}; S.app.sched[+v] = {slots}}
  else {
    const x = S.app.days.find(y => y.d === sk.slice(4)); if (!x) return;
    x.slots = slots;
    if (slots.length) {x.h = Math.min(24, slotsHours(S.app, slots)); x.auto = true} else {x.h = 0; x.auto = false}
  }
  slotEdit = null; touch();
}
function scheduleBlock() {
  const rows = DAYS.map((n, i) => {
    const sl = L.schedSlots(S.app, i), h = slotsHours(S.app, sl);
    return `<div class="sched-r"><span class="dpill ${sl.length ? 'on' : ''}" title="${n}">${n.slice(0, 3)}</span>${slotsTrack({sk: 'sched:' + i, slots: sl, app: S.app, edit: slotEdit, label: 'Franjas del ' + n})}<span class="num sched-h ${sl.length ? '' : 'mut'}">${sl.length ? fmt(h * 60) : 'Libre'}</span></div>`;
  }).join('');
  const tot = DAYS.reduce((a, _, i) => a + slotsHours(S.app, L.schedSlots(S.app, i)), 0);
  return `<section class="card"><h2>Tu horario habitual${ayuda('Doble clic en un hueco para añadir una franja. Arrástrala para moverla y tira de sus bordes para alargarla. Doble clic sobre una franja para escribir sus horas de estudio (hh:mm) o borrarla. Al marcar un día en el calendario coge el horario de su día de la semana.')}</h2>
   <div class="sched"><div class="sched-r head"><span></span>${axis()}<span class="num sched-h mut">Estudio</span></div>${rows}</div>
   <div class="sched-foot"><div class="field"><span class="lbl">Descanso por hora de estudio</span>${seg({key: 'brkH', value: S.app.brkH ?? 0, label: 'Descanso por hora de estudio', options: [0, 5, 10, 15, 20].map(v => ({v, label: v + ' min'}))})}</div>
   <div class="tot"><span class="lbl">Total semanal</span><b>${fmt(tot * 60)}</b><small>de estudio, ya sin descansos</small></div></div>
   <div class="row-btns"><button class="btn ghost" data-applysched="1">Aplicar el horario a mis próximos días</button></div></section>`;
}
/* Lo que trae el calendario para un día: festivos, días sin clases y cambios de clase. */
const CAL_OFF = ['festivo', 'sin_clases', 'escuela_abierta', 'solo_pei'];
const subNm = id => {const k = L.matchSub(S, id); return k && S.subs[k] ? S.subs[k].nombre : id || ''};
function calTxt(x) {
  const t = x.tipo;
  if (t === 'festivo') return {k: 'Festivo', c: 'off', tag: 'Festivo', n: x.nombre || 'Festivo'};
  if (t === 'sin_clases') return {k: 'Sin clases', c: 'off', tag: 'Sin clases', n: x.nombre || 'Sin clases'};
  if (t === 'escuela_abierta') return {k: 'Sin clases', c: 'off', tag: 'Esc. abierta', n: x.nombre || 'Escuela abierta'};
  if (t === 'solo_pei') return {k: 'Sin clases', c: 'off', tag: 'Solo PEI', n: x.nombre || 'Solo hay pruebas intermedias'};
  if (t === 'sin_pei') return {k: 'Clases', c: 'chg', tag: 'Sin PEI', n: x.nombre || 'Sin pruebas intermedias'};
  if (t === 'horario_de' && x.dia >= 0) return {k: 'Clases', c: 'chg', tag: 'Hor. ' + DAYS[x.dia].toLowerCase(), n: 'Se da el horario del ' + DAYS[x.dia].toLowerCase()};
  if (t === 'clase_extra') return {k: 'Clases', c: 'chg', tag: 'Clase extra', n: 'Clase extra de ' + subNm(x.sid) + (x.ini && x.fin ? ', ' + x.ini + '–' + x.fin : '')};
  if (t === 'sin_clase') return {k: 'Clases', c: 'chg', tag: 'Sin clase', n: 'Sin clase de ' + subNm(x.sid) + (x.ini ? ' a las ' + x.ini : '')};
  return {k: 'Calendario', c: 'chg', tag: x.nombre || t, n: x.nombre || t};
}
function calInfo(d) {
  const sp = L.specialDays(S, d).map(x => ({...calTxt(x), first: x.desde === d}));
  const ts = testDates().filter(x => x.d === d);
  const off = sp.find(x => x.c === 'off'), chg = sp.find(x => x.c === 'chg');
  const tag = ts.length > 1 ? ts.length + ' pruebas' : ts.length ? ts[0].p.nombre : (off && (off.first || off.k === 'Festivo') ? off.tag : '') || (chg ? chg.tag : '');
  return {sp, ts, bar: off ? 'off' : chg ? 'chg' : '', tag, tagC: ts.length ? 'pr' : off ? 'off' : chg ? 'chg' : ''};
}
/* Lista «En <mes>»: días especiales, pruebas e hitos del cuatrimestre de ese mes. */
function monthEvents(m) {
  const end = m + '-31', ev = [], rng = (a, b) => a === b || !b ? dayLabel(a) : dayLabel(a, {weekday: undefined}) + ' – ' + dayLabel(b, {weekday: undefined});
  for (const x of (S.app.cal && S.app.cal.dias) || []) {const h = x.hasta || x.desde; if (x.desde <= end && h >= m + '-01') {const t = calTxt(x); ev.push({d: x.desde, when: rng(x.desde, h), k: t.k, c: t.c, n: t.n})}}
  for (const x of testDates()) if (x.d.slice(0, 7) === m) ev.push({d: x.d, when: dayLabel(x.d), k: 'Prueba', c: 'pr', n: x.p.nombre + ' de ' + S.subs[x.sid].nombre + (x.aprox ? ' (fecha aproximada)' : '')});
  for (const c of S.app.cuats || []) {
    if (c.semana1 && c.semana1.slice(0, 7) === m) ev.push({d: c.semana1, when: dayLabel(c.semana1), k: 'Cuatrimestre', c: 'cu', n: 'Empiezan las clases: ' + c.nombre});
    if (c.finClases && c.finClases.slice(0, 7) === m) ev.push({d: c.finClases, when: dayLabel(c.finClases), k: 'Cuatrimestre', c: 'cu', n: 'Último día de clases: ' + c.nombre});
    if (c.examenes && c.examenes.desde && c.examenes.desde <= end && c.examenes.hasta >= m + '-01') ev.push({d: c.examenes.desde, when: rng(c.examenes.desde, c.examenes.hasta), k: 'Cuatrimestre', c: 'cu', n: 'Periodo de exámenes'});
  }
  return ev.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
}
function daysBlock() {
  const days = [...S.app.days].sort((a, b) => a.d < b.d ? -1 : 1), lims = [...new Set(testDates().map(x => x.d))];
  const [y, m] = month.split('-').map(Number), first = new Date(Date.UTC(y, m - 1, 1)), lead = (first.getUTCDay() + 6) % 7, len = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const nm = first.toLocaleDateString('es-ES', {timeZone: 'UTC', month: 'long', year: 'numeric'});
  let cells = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => `<span>${d}</span>`).join('') + '<i></i>'.repeat(lead);
  for (let i = 1; i <= len; i++) {
    const d = month + '-' + pad(i), e = days.find(x => x.d === d), past = d < TODAY, ci = calInfo(d);
    cells += `<button class="cd ${e ? 'on' : ''} ${past && !e ? 'past' : ''} ${d === TODAY ? 'today' : ''} ${lims.includes(d) ? 'lim' : ''} ${ci.bar ? 'b-' + ci.bar : ''}" data-cal="${d}" ${past && !e ? 'disabled' : ''} aria-pressed="${!!e}" aria-label="${dayLabel(d)}${e ? ', ' + e.h + ' horas' : ''}${ci.tag ? ', ' + esc(ci.tag) : ''}">${i}<small>${e ? fmt(e.h * 60) : ''}</small><em class="t-${ci.tagC}">${esc(ci.tag)}</em></button>`;
  }
  const fut = days.filter(x => x.d >= TODAY && !S.app.closed[x.d]), sum = fut.reduce((a, x) => a + (+x.h || 0), 0);
  const ev = monthEvents(month), mName = MES[m - 1];
  return `<section class="card"><h2>Tus días${ayuda('Pulsa un día para añadirlo o quitarlo. Deja el cursor encima de un día (o mantenlo pulsado en el móvil) para ver su información, y haz doble clic para editar sus franjas.')}</h2>
   <div class="fields">
    <div class="field"><span class="lbl">Horas si el día no tiene horario</span>${stepper({key: 'defH', value: S.app.defH, step: .25, min: .25, max: 16, fmt: hTxt, label: 'Horas si el día no tiene horario'})}</div>
    <div class="field"><span class="lbl">Máximo de horas al día</span>${stepper({key: 'maxH', value: S.app.maxH, step: .5, min: 1, max: 16, fmt: hTxt, label: 'Máximo de horas al día'})}</div>
</div>
   <div class="days-wrap"><div class="cal big"><div class="cal-head"><button class="icon round" data-month="-1" aria-label="Mes anterior">‹</button><strong>${nm[0].toUpperCase() + nm.slice(1)}</strong><button class="icon round" data-month="1" aria-label="Mes siguiente">›</button></div><div class="cal-grid">${cells}</div>
   <div class="cal-leg"><span><i class="lg-on"></i>Estudias</span><span><i class="lg-pr"></i>Prueba</span><span><i class="lg-off"></i>Festivo o sin clases</span><span><i class="lg-chg"></i>Cambio de clases</span></div>
   <div class="cal-sum"><span>${fut.length ? fut.length + (fut.length === 1 ? ' día por delante' : ' días por delante') : 'Sin días por delante. Toca días en el calendario.'}</span>${fut.length ? `<b class="num">${fmt(sum * 60)}</b>` : ''}</div></div>
   <div class="cal-ev"><h3>En ${mName}</h3>${ev.length ? ev.map(x => `<div class="ev"><span class="num">${x.when}</span><span class="ev-t"><span class="evk k-${x.c}">${x.k}</span><span>${esc(x.n)}</span></span></div>`).join('') : `<p class="sub">Nada especial este mes.${S.app.cal ? '' : ' Los festivos y cambios de clase llegan con el texto del calendario: + Añadir › Calendario.'}</p>`}</div></div></section>${dayModal()}`;
}
const plural = n => n.endsWith('s') ? n : n + 's';
/* Ficha de un día al dejar el cursor encima (o mantener pulsado en el móvil). */
function dayTipHTML(d) {
  const x = S.app.days.find(y => y.d === d), past = d < TODAY, wi = L.weekIdx(d), sch = L.schedSlots(S.app, wi);
  const lims = testDates().filter(x => x.d === d).map(x => S.subs[x.sid].nombre + ' · ' + x.p.nombre + (x.aprox ? ' (aprox.)' : ''));
  let body = '';
  if (!x) body = `<p>${past ? 'Día pasado sin estudio.' : 'Libre. Pulsa para añadirlo.'}</p>` + (!past && sch.length ? `<p class="mut">Tu horario de los ${plural(DAYS[wi].toLowerCase())}: ${sch.map(y => y.ini + '–' + y.fin).join(' · ')}</p>` : '');
  else {
    const al = allocate(S, TODAY), by = {};
    (al.plan[d] || []).filter(r => !r.done).forEach(r => {by[r.it.sid] = (by[r.it.sid] || 0) + r.m});
    const plan = Object.keys(by).map(id => `<li>${sw(id)}${esc(S.subs[id] ? S.subs[id].nombre : id)}<b class="num">${fmt(by[id])}</b></li>`).join('');
    body = `<div class="tip-big"><b>${fmt(x.h * 60)}</b><span>de estudio${S.app.closed[d] ? ' · terminado' : ''}</span></div>
      <p>${x.slots && x.slots.length ? x.slots.map(y => y.ini + '–' + y.fin).join(' · ') : 'Sin franjas: horas a mano'}</p>
      ${plan ? `<ul>${plan}</ul>` : `<p class="mut">${past ? 'Sin tareas registradas.' : 'Aún no hay tareas para este día.'}</p>`}`;
  }
  const cal = L.specialDays(S, d).map(x => `<p class="mut">${esc(calTxt(x).n)}</p>`).join('');
  return `<h4>${dayLabel(d, {weekday: 'long', month: 'long'})}</h4>${cal}${body}${lims.length ? `<p class="neg">Fecha límite: ${lims.map(esc).join(', ')}</p>` : ''}${x || !past ? `<small>${x ? 'Doble clic para editar sus franjas' : 'Doble clic para añadirlo y editarlo'}</small>` : ''}`;
}
function dayModal() {
  const x = dayPop && S.app.days.find(y => y.d === dayPop);
  if (!x) {dayPop = null; return ''}
  const past = x.d < TODAY, has = x.slots && x.slots.length, sch = L.schedSlots(S.app, L.weekIdx(x.d));
  const hours = has || past ? `<span class="num dl-h big">${fmt(x.h * 60)}</span>` : stepper({key: 'dayh', id: x.d, value: x.h, step: .25, min: 0, max: 16, fmt: hTxt, label: 'Horas del ' + dayLabel(x.d)});
  return `<div class="modal-bg" data-modalbg="1"><div class="modal" role="dialog" aria-modal="true" aria-label="Franjas del ${dayLabel(x.d, {weekday: 'long', month: 'long'})}">
    <div class="modal-h"><h3>${dayLabel(x.d, {weekday: 'long', month: 'long'})}${past ? '' : ayuda('Doble clic en un hueco para añadir una franja. Arrástrala, estírala por los bordes o haz doble clic sobre ella para escribir sus horas o borrarla.')}</h3><button class="icon round" data-dayclose="1" aria-label="Cerrar">×</button></div>
    ${past ? '<p class="sub">Día pasado: solo se puede consultar.</p>' : ''}
    <div class="modal-trk">${axis()}${slotsTrack({sk: 'day:' + x.d, slots: x.slots || [], app: S.app, edit: slotEdit, label: 'Franjas del ' + dayLabel(x.d), readonly: past})}</div>
    <div class="modal-f"><div class="field"><span class="lbl">${has ? 'Horas de estudio' : 'Horas de estudio (sin franjas)'}</span>${hours}</div>
    <div class="row-btns"><button class="btn danger sm" data-rm="${x.d}">Quitar este día</button>${!past && sch.length ? `<button class="btn ghost sm" data-dayreset="${x.d}">Usar mi horario de los ${plural(DAYS[L.weekIdx(x.d)].toLowerCase())}</button>` : ''}<button class="btn sm" data-dayclose="1">Listo</button></div></div>
  </div></div>`;
}
/* Cuántas horas añadir, en pequeño: si todo cabe, una línea; si falta, hasta dos propuestas que
   arreglan lo que tiene arreglo; lo que no llega ni con el máximo se explica aparte. */
const warnList = al => {const k = Object.keys(al.warn || {}); return k.length ? `<p class="sub hw">Mínimos que no caben: ${k.map(d => `${dayLabel(d)} (suman ${fmt(al.warn[d].tot)} y hay ${fmt(al.warn[d].cap)})`).join(', ')}. Esos días no se aplican.</p>` : ''};
const undoBtn = () => undo ? '<button class="btn ghost sm" data-undo="1">Deshacer el último cambio de días</button>' : '';
function hoursCard(al, ob) {
  const head = (chip, c) => `<div class="hrs-h"><h2>Cuántas horas añadir</h2>${chip ? `<span class="hchip ${c}">${chip}</span>` : ''}</div>`;
  if (!S.app.order.length || !ob.need) return `<section class="card hrs">${head()}<p class="sub">Añade asignaturas y días para ver si llegas.</p>${undoBtn()}</section>`;
  if (ob.miss <= 0) return `<section class="card hrs">${head('Todo cabe', 'ok')}<p class="sub">Tus días cubren todo lo que te has propuesto. Te sobran ${fmt(Math.max(0, al.cap - ob.need))} para repasar.</p>${warnList(al)}${undoBtn()}</section>`;
  const a = L.proposeStretch(S, TODAY), b = L.proposeNew(S, TODAY); props = {a, b};
  const gain = c => c.reduce((n, x) => n + x.to - x.from, 0), dd = n => n === 1 ? 'día' : 'días';
  const opts = [];
  if (a.useful && a.changes.length) {const c = a.changes; opts.push({id: 'a', ok: a.ok, t: `Alarga ${c.length} ${dd(c.length)} hasta ${hhT(a.level)}`, d: `+${hhT(gain(c))} · ${c.length === 1 ? 'el ' + dayLabel(c[0].d) : 'del ' + dayLabel(c[0].d) + ' al ' + dayLabel(c[c.length - 1].d)}`, rest: a.rest})}
  if (b.useful && b.changes.length) {const c = b.changes; opts.push({id: 'b', ok: b.ok, t: `Añade ${c.length} ${dd(c.length)}: ${c.slice(0, 3).map(x => dayLabel(x.d)).join(', ')}${c.length > 3 ? '…' : ''}`, d: `+${hhT(gain(c))}`, rest: b.rest})}
  opts.sort((x, y) => (y.ok - x.ok) || 0);
  const who = ob.list.filter(x => x.miss > 0).map(x => x.s.nombre), solved = opts.some(o => o.ok);
  const stuck = solved ? [] : L.proposeStuck(S, TODAY);
  const rows = opts.slice(0, 2).map((o, i) => `<div class="hopt"><span><b>${esc(o.t)}</b><small class="num">${o.d}${o.ok ? '' : ' · aún faltarían ' + fmt(o.rest)}</small></span><button class="btn ${i ? 'ghost' : ''}" data-prop="${o.id}">Aplicar</button></div>`).join('');
  const st = stuck.map(x => `<div class="hstuck"><p><b>${esc(x.name)}</b> necesita ${fmt(x.miss)} más${x.limit ? ' antes del ' + dayLabel(x.limit) : ''} y no cabe aunque estudies al máximo cada día.</p><button class="btn ghost sm" data-scope="${esc(x.sid)}">Ver sus tareas</button></div>`).join('');
  return `<section class="card hrs">${head(solved ? 'Faltan ' + fmt(ob.miss) : 'No llega', solved ? 'warn' : 'no')}
   <p class="sub">${who.map(esc).join(', ')} ${who.length > 1 ? 'no llegan' : 'no llega'} a tiempo.${rows ? solved ? ' Con una de estas, sí:' : ' Con esto te acercas:' : ''}</p>${rows}
   ${st}${st ? '<p class="sub">Más horas no lo arreglan: revisa sus tiempos o deja alguna tarea a medias.</p>' : ''}${warnList(al)}${undoBtn()}</section>`;
}
/* Ajustes que se tocan poco, plegados. */
function moreCard() {
  const cs = S.app.cuats || [], pr = L.mergeProposal(S);
  const acc = store.kind === 'firebase' && store.user ? 'Sincronizado' : store.kind === 'firebase' && store.needLogin ? 'Sin entrar: solo en este navegador' : store.kind === 'claude' ? 'Guardado en Claude' : 'Solo en este navegador';
  const row = (t, sub, body, open, tip) => `<details class="more-r" data-more="${esc(t)}" ${open || moreOpen.has(t) ? 'open' : ''}><summary><span><b>${t}${tip ? ayuda(tip) : ''}</b><small class="num">${esc(sub)}</small></span><i aria-hidden="true"></i></summary><div class="more-b">${body}</div></details>`;
  return `<section class="card more">${row('Cuatrimestres', cs.length ? cs.map(c => c.nombre + (c.semana1 ? ' ' + dayLabel(c.semana1, {weekday: undefined}) + ' – ' + dayLabel(c.finClases, {weekday: undefined}) : '')).join(' · ') : 'Vienen con el texto del calendario', cuatsCard(), false, 'Al acabar el cuatrimestre, sus asignaturas pasan a terminadas con todos sus datos y salen del plan (si no la apruebas, siguen hasta la extraordinaria).')}
   ${pr.length ? row('Unir asignaturas', pr.length + (pr.length === 1 ? ' posible unión' : ' posibles uniones'), mergeCard(), true, 'Estas parecen la misma asignatura con varias pruebas. Al unirlas, cada una pasa a ser una prueba, con sus tareas, su progreso y su tiempo. Antes se descarga una copia de todos tus datos.') : ''}
   ${row('Cuenta y copias', acc, accountBlock())}
   ${row('Este dispositivo', deviceSub(), deviceBlock(), false, 'Solo cambia en este dispositivo. La versión simplificada está pensada para el móvil. Los avisos del sistema salen con La Hoja abierta aunque esté detrás o minimizada (en el iPhone no se puede).')}</section>`;
}
function renderGeneral(al, ob) {
  const welcome = S.app.order.length ? '' : `<section class="card"><h2>Empieza aquí</h2><p class="sub">Ajusta tu horario y marca tus días. Después pulsa <b>+ Añadir</b>, copia el prompt, pásalo a tu IA con tus materiales y pega el resultado: la hoja reparte tu tiempo y aparece en Sesión y Mis datos.</p>
   <div class="row-btns"><button class="btn" data-goadd="1">Añadir la primera asignatura</button><button class="btn ghost" data-sample="1">Probar con Estructuras de ejemplo</button></div></section>`;
  $('main').innerHTML = `${welcome}${gradesCard()}${daysBlock()}<div class="cfg2"><div class="col">${hoursCard(al, ob)}${moreCard()}</div><div class="col">${scheduleBlock()}</div></div>`;
}

/* ---------- Asignatura ---------- */
function renderSubject(al, ob) {
  const s = S.subs[scope], o = ob.list.find(x => x.sid === scope), items = buildItems(S, TODAY).filter(i => i.sid === scope);
  /* Tiempo de cada tarea con la misma función que el plan y la sesión (L.times y L.rhythm). */
  const segs = L.segsByKey(S), R = L.rhythm(S, segs), tOf = (k, est, tipo) => L.times(est, R.f(scope, tipo), segs[k] ? segs[k].d + segs[k].r : 0);
  const t = o && o.t, lad = o ? o.rows.map((r, i) => {
    const st = r.ok === r.n ? '<span class="st ok">Cabe</span>' : r.ok ? `<span class="st part">${r.ok}/${r.n} · +${fmt(r.miss)}</span>` : `<span class="st no">+${fmt(r.miss)}</span>`;
    return `<label class="lr ${r === t ? 'tg' : ''}" for="tg-${i}"><input type="radio" name="target" id="tg-${i}" data-target="${esc(r.key)}" ${r === t ? 'checked' : ''}><span class="w"><span>${chip(r.lvl)}${esc(r.name)}</span><small>${r.n} ${r.n === 1 ? 'tarea' : 'tareas'} · ${fmt(r.m)}</small></span>${st}</label>`;
  }).join('') : '';
  const isDone = t => !!(s.done && s.done[scope + '/' + t.id]);
  let firstOpen = ''; for (const g of s.grupos) {if (g.tipo === 'recurrente' || g.tipo === 'diaria' || g.sim) continue; const t = (g.tareas || []).find(x => x.minDia > 0 && !isDone(x)); if (t) {firstOpen = t.id; break}}
  const arch = [];
  const groups = s.grupos.map((g, i) => {
    const l = items.filter(x => x.gid === g.id), rec = g.tipo === 'recurrente', dia = g.tipo === 'diaria', open = expanded.has(scope + g.id), lv = rec || dia || g.sim ? [l[0] ? l[0].lvl : g.prio] : [...new Set(l.map(x => x.lvl))], mix = lv.length > 1, m = rec ? g.minSem : dia ? g.minDia : 0;
    const ts = g.tareas || [], nT = ts.length, nD = ts.filter(isD => isDone(isD)).length;
    const tipo = g.manual ? 'mano' : g.tipo, tt = t => tOf(scope + '/' + t.id, +s.mins[scope + '/' + t.id] || t.min, t.extra ? '' : tipo);
    /* Lo hecho se archiva: sale de la lista y se ve con el botón «Archivadas». */
    if (dia && s.done && s.done[scope + '/' + g.id]) {arch.push({g, t: null, dn: s.done[scope + '/' + g.id]}); return ''}
    ts.filter(isDone).forEach(t => arch.push({g, t, dn: s.done[scope + '/' + t.id], tt: t.minDia ? null : tt(t)}));
    if (!rec && !dia && nT && nD === nT) return '';
    const pend = ts.filter(t => !isDone(t)), mLeft = pend.filter(t => !t.minDia).reduce((a, t) => a + tt(t).left, 0);
    const nOpen = pend.filter(t => t.minDia).length, np = pend.length;
    const sub = rec ? `${fmt(g.minSem)} por semana` : dia ? `${fmt(g.minDia)} al día${g.det ? ' · ' + esc(g.det) : ''}` : `${np} ${np === 1 ? 'pendiente' : 'pendientes'}${mLeft ? ' · ' + fmt(mLeft) : ''}${nD ? ` · ${nD} ${nD === 1 ? 'archivada' : 'archivadas'}` : ''}` + (nOpen ? ` · ${nOpen} de cada día` : '') + (g.freq ? ' · ' + esc(g.freq) : '');
    const tasks = !rec && !dia ? pend.map(t => {
      const k = scope + '/' + t.id, ti = t.minDia ? null : tt(t);
      const tm = !ti ? '' : `<b class="tm">${ti.spent ? 'Quedan ' + fmt(ti.left) + ' de ' + fmt(ti.m) : fmt(ti.m)}</b>${ti.m !== ti.est ? ' con tu ritmo' : ''} · `;
      const chk = g.sim ? '' : `<button type="button" class="dv-chk" data-sdone="${esc(k)}" aria-pressed="false" aria-label="Marcar hecha ${esc(t.nombre)}">${CHECK}</button>`;
      return `<div class="si">${chk}<div class="w"><span>${esc(t.nombre)}</span><small>${tm}${t.minDia ? `Cada día hasta acabarla${t.desde ? ', desde el ' + dayLabel(t.desde) : ''}${t.id !== firstOpen ? ' · <b class="wait-t">sale al acabar la anterior</b>' : ''}${t.det ? ' · ' : ''}` : ''}${esc(t.det)}${t.limite ? ' · hasta ' + dayLabel(t.limite) : ''}${t.dep.length ? ' · tras ' + t.dep.map(esc).join(', ') : ''}</small></div>
      <div class="si-ctl">${stepper({key: 'min', id: k, base: t.minDia || t.min, value: +s.mins[k] || t.minDia || t.min, step: 5, min: 5, max: 900, fmt: v => v + (t.minDia ? ' min/día' : ' min'), label: (t.minDia ? 'Minutos al día de ' : 'Minutos de ') + t.nombre, size: 'sm'})}
      ${g.sim ? '' : seg({key: 'ilvl', id: k, value: s.lvl[k] ?? t.prio ?? g.prio, options: PRIO4, label: 'Prioridad de ' + t.nombre, size: 'xs'})}${t.manual ? `<button class="icon round" data-delman="${esc(k)}" aria-label="Quitar ${esc(t.nombre)}">×</button>` : ''}</div></div>`;
    }).join('') : '';
    return `<div class="pr grp">${rec || dia ? '<span class="exp"></span>' : `<button class="exp" data-exp="${esc(g.id)}" aria-expanded="${open}" aria-label="Desplegar ${esc(g.nombre)}"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${open ? 'M5 8l5 5 5-5' : 'M8 5l5 5-5 5'}"/></svg></button>`}
     <div class="w"><b>${esc(g.nombre)}</b><small>${sub}</small></div>
     <div class="pr-ctl">${dia ? toggle({key: 'diariadone', id: g.id, value: false, label: 'Marcar como acabada'}) : seg({key: 'glvl', id: g.id, value: mix ? '' : lv[0], options: PRIO4, label: 'Prioridad de ' + g.nombre + (mix ? ' (mixta)' : ''), size: 'xs'})}
     <div class="updown"><button class="icon round" data-gmv="${esc(g.id)}" data-d="-1" aria-label="Subir ${esc(g.nombre)}" ${i ? '' : 'disabled'}>↑</button><button class="icon round" data-gmv="${esc(g.id)}" data-d="1" aria-label="Bajar ${esc(g.nombre)}" ${i < s.grupos.length - 1 ? '' : 'disabled'}>↓</button></div></div></div>
     ${open && !rec && !dia ? `<div class="sub-items">${g.manual ? '' : `<div class="si">${toggle({key: 'sim', id: g.id, value: !!g.sim, label: 'Simulacro: todo el mismo día con un solo temporizador'})}</div>`}${tasks}</div>` : ''}`;
  }).join('');
  arch.sort((x, y) => String(y.dn).localeCompare(String(x.dn)));
  if (!arch.length) showArch = false;
  const archRows = arch.map(x => {
    const k = x.t ? scope + '/' + x.t.id : '', when = L.isDate(x.dn) ? dayLabel(x.dn) : '', sp = x.tt && x.tt.spent ? fmt(x.tt.spent) : '';
    const btn = x.t ? `<button class="btn ghost sm" data-sdone="${esc(k)}">Reabrir</button>` : `<button class="btn ghost sm" data-set="diariadone" data-id="${esc(x.g.id)}" data-val="false">Reabrir</button>`;
    return `<div class="ar"><span class="ar-c" aria-hidden="true">${CHECK}</span><div class="w"><span>${esc(x.t ? x.t.nombre : x.g.nombre)}</span><small>${esc(x.t ? x.g.nombre : 'Cada día')}${when ? ' · hecha el ' + when : ''}${sp ? ' · ' + sp + ' estudiadas' : ''}</small></div>${btn}</div>`;
  }).join('');
  const pendN = L.taskList(S, scope).filter(t => t.active && t.lvl > 0 && !t.done).length;
  const cuat = L.cuatOf(S, s), cam = L.caminoOf(s), nx = nextTest(s);
  const tm = s.tipo === 'trabajo' ? (s.pruebas || [])[0] : null, tmd = tm ? L.pDate(S, s, tm).d : '';
  const meta = s.tipo === 'proyecto' ? ['Proyecto', nx ? nx.p.nombre + ' el ' + dayLabel(nx.d) : ''] : s.tipo === 'trabajo' ? ['Trabajo', S.subs[s.materia] ? 'de ' + S.subs[s.materia].nombre : '', tmd ? 'entrega el ' + dayLabel(tmd) : 'sin fecha de entrega'] : ['Materia', +s.creditos ? dec(+s.creditos, 1) + ' ECTS' : '', cuat ? cuat.nombre : '', cam && (s.caminos || []).length > 1 ? cam.nombre : '', nx ? nx.p.nombre + ' el ' + dayLabel(nx.d) + (nx.aprox ? ' (aprox.)' : '') : ''];
  const i0 = S.app.order.indexOf(scope);
  $('main').innerHTML = `<div class="subhead ${s.tipo === 'proyecto' ? 'proj' : s.tipo === 'trabajo' ? 'trab' : ''}"><h1>${sw(scope)}${esc(s.nombre)}</h1><p class="num">${meta.filter(Boolean).map(esc).join(' · ')}</p></div>
   <div class="cfg2 subj"><div class="col">${updOpen ? updPanel(s) : ''}<section class="card tasks"><div class="tk-h"><h2>${showArch ? 'Archivadas' : 'Tareas' + ayuda('A, M y B son alta, media y baja y deciden el orden. F saca la tarea del plan. En negrita, el tiempo corregido con tu ritmo; a la derecha, el estimado, que puedes cambiar.')}</h2><span class="num mut">${showArch ? arch.length + (arch.length === 1 ? ' hecha' : ' hechas') : pendN + (pendN === 1 ? ' pendiente' : ' pendientes')}</span>
    ${arch.length ? `<button class="btn ghost sm tk-arch" data-arch="1" aria-pressed="${showArch}"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="3.5" rx="1"/><path d="M2.8 6v6.5a1 1 0 0 0 1 1h8.4a1 1 0 0 0 1-1V6M6.2 9h3.6"/></svg>${showArch ? 'Volver a pendientes' : 'Archivadas (' + arch.length + ')'}</button>` : ''}</div>
    ${showArch ? `<div class="arlist">${archRows}</div>` : `${groups ? `<div class="ptable">${groups}</div>` : `<div class="empty">${arch.length ? 'Todo hecho. Lo tienes en Archivadas.' : 'Sin tareas todavía. Añade una aquí o actualiza con un texto de la IA.'}</div>`}${planAdd ? addTasksPanel(s) : `<button class="btn addt" data-planadd="1" aria-expanded="false">+ Añadir tareas</button>`}`}</section>
   ${fichaCards(s)}</div>
   <div class="col"><section class="card"><h2>Hasta dónde llegas${ayuda(`Elige hasta qué fila es tu objetivo en ${s.nombre}.`)}</h2><div class="lad">${lad || '<div class="empty">Nada pendiente.</div>'}</div></section>
   <section class="card"><h2>Ajustes</h2><div class="fields">
    <div class="field wide"><label class="lbl" for="f-nombre">Nombre</label><input id="f-nombre" type="text" value="${esc(s.nombre)}"></div>
    <div class="field"><span class="lbl">Prioridad</span>${seg({key: 'prio', value: s.prio, options: PRIO, label: 'Prioridad de ' + s.nombre})}</div>
    <div class="field"><span class="lbl">Mínimo al día</span>${stepper({key: 'minDia', value: s.minH || 0, step: .25, min: 0, max: 12, fmt: hTxt, label: 'Mínimo de horas al día'})}</div>
    <div class="field"><span class="lbl">Activa</span>${toggle({key: 'active', id: scope, value: s.activa !== false, label: 'Recibe horas en el reparto'})}</div>
    <div class="field"><span class="lbl">Terminada</span>${toggle({key: 'terminada', value: !!s.terminada, label: 'Darla por terminada'})}</div>
    <div class="field"><span class="lbl">Orden</span><div class="updown"><button class="icon round" data-subup="${esc(scope)}" data-d="-1" aria-label="Subir ${esc(s.nombre)}" ${i0 ? '' : 'disabled'}>↑</button><button class="icon round" data-subup="${esc(scope)}" data-d="1" aria-label="Bajar ${esc(s.nombre)}" ${i0 < S.app.order.length - 1 ? '' : 'disabled'}>↓</button></div></div></div>
    ${s.notas ? `<p class="sub notas">${esc(s.notas)}</p>` : ''}
    <div class="row-btns"><button class="btn ghost" data-update="1">Actualizar con texto nuevo</button><button class="btn ghost" data-export="1">Copiar texto actual</button><span class="status" id="copied"></span>${confirmDel ? `<button class="btn warn" data-del="2">Sí, eliminar ${esc(s.nombre)}</button><button class="btn ghost" data-del="0">Cancelar</button>` : '<button class="btn ghost" data-del="1">Eliminar</button>'}</div></section></div></div></div>`;
}
function subOptions() {return S.app.order.map(id => ({v: id, label: S.subs[id].nombre, sw: colorOf(id)}))}
function manualForm(fixed, day) {
  if (!fixed && !S.subs[ma.sid]) ma.sid = S.app.order[0] || '';
  const dia = ma.tipo === 'dia';
  return `<div class="addbox">${fixed ? '' : `<div class="field wide"><span class="lbl">Asignatura</span>${chips({key: 'maSub', value: ma.sid, options: subOptions(), label: 'Asignatura de la tarea'})}</div>`}
   <div class="field wide"><label class="lbl" for="ma-nom">Tarea</label><input id="ma-nom" type="text" value="${esc(ma.nom)}" placeholder="Qué hay que hacer"></div>
   <div class="field wide"><span class="lbl">Cuándo${dia ? ayuda(`Sale cada día de estudio${day ? ' desde el ' + dayLabel(day) : ''} con ese rato, hasta que la marques acabada.`) : day ? ayuda(`Se queda fija el ${dayLabel(day)}.`) : ''}</span>${seg({key: 'maTipo', value: ma.tipo, options: TIPO, label: 'Cuándo se hace'})}</div>
   <div class="field"><span class="lbl">${dia ? 'Rato al día' : 'Minutos aprox.'}</span>${stepper({key: 'maMin', value: ma.min, step: 5, min: 5, max: 600, fmt: v => v + (dia ? ' min al día' : ' min'), label: dia ? 'Minutos al día' : 'Minutos aproximados'})}</div>
   <div class="field"><span class="lbl">Prioridad</span>${seg({key: 'maPri', value: ma.pri, options: PRIO, label: 'Prioridad de la tarea'})}</div>
   <div class="row-btns"><button class="btn" data-addman="${esc(fixed || '')}"${day ? ` data-day="${day}"` : ''}>Añadir tarea</button>${day ? '<button type="button" class="btn ghost" data-dvaddtask="0">Cancelar</button>' : ''}<span class="status neg">${esc(formErr)}</span></div></div>`;
}

/* ---------- Sesión ---------- */
const PHASE = {do: 'Hacer', break: 'Descanso', pause: 'Pausa', free: 'Sin tareas'};
const STATE = {do: 'Estudiando', break: 'Descanso', pause: 'En pausa', free: 'Sin tareas'};
/* Tarea en curso de la sesión. Se busca una vez por pintado y no en cada tic del reloj. */
function runItem() {
  const r = S.app.run; if (!r || !r.key) return null;
  const k = r.key + '|' + r.day;
  if (!runItC || runItC.k !== k) runItC = {k, it: L.findItem(S, r.key, r.day)};
  return runItC.it;
}
/* Botones de acabar o dejar la tarea y el título de su aviso. */
const SES_DONE = {next: 'Tarea hecha', finopen: 'Tarea acabada', medias: 'A medias: vuelve mañana', dada: 'Dada por hecha', saltar: 'Saltada: vuelve mañana'};
/* Fila pequeña bajo los botones grandes: solo con una tarea normal (no de cada día ni de fuera del plan). */
function flexActs(it, ph, cls) {
  if (!it || it.open || it.libre || it.crono || it.proyecto || it.tipo === 'diaria' || (ph !== 'do' && ph !== 'break')) return '';
  const B = (a, l) => `<button type="button" class="${cls}" data-act="${a}">${l}</button>`;
  return `<div class="flex-acts">${B('medias', 'Dejar a medias')}${B('dada', 'Dar por hecha')}${B('saltar', 'Saltar por ahora')}</div>`;
}
/* Deshacer en la sesión: la sesión, el progreso de la asignatura y cuántos tramos había, para
   volver a la misma tarea con el cronómetro como si no se hubiera pulsado. */
function sesSnap() {
  const r = S.app.run; if (!r) return null;
  const s = S.subs[r.sid], mk = r.day.slice(0, 7), cp = o => JSON.parse(JSON.stringify(o || {}));
  return {ses: true, run: cp(r), sid: r.sid, prog: s ? {done: cp(s.done), real: cp(s.real), norit: cp(s.norit), later: cp(s.later), pin: cp(s.pin)} : null, mk, n: (S.log[mk] || []).length};
}
function extraForm() {
  if (!S.subs[ex.sid]) ex.sid = S.app.run && S.subs[S.app.run.sid] ? S.app.run.sid : (S.app.order[0] || '');
  const dia = ex.tipo === 'dia';
  return `<div class="addbox"><div class="field wide"><span class="lbl">Asignatura</span>${chips({key: 'exSub', value: ex.sid, options: subOptions(), label: 'Asignatura'})}</div><div class="field wide"><label class="lbl" for="ex-nom">Qué vas a hacer</label><input id="ex-nom" type="text" value="${esc(ex.nom)}"></div>
   <div class="field wide"><span class="lbl">Cuánto dura${ayuda(dia ? 'Seguirá saliendo cada día hasta que pulses «Acabada».' : 'Sin tiempo previsto: cuenta lo que tardes y se cierra al acabar la sesión.')}</span>${seg({key: 'exTipo', value: ex.tipo, options: [{v: 'hoy', label: 'Solo ahora'}, {v: 'dia', label: 'Varios días'}], label: 'Cuánto dura'})}</div>
   ${dia ? `<div class="field"><span class="lbl">Rato al día</span>${stepper({key: 'exMin', value: ex.min, step: 5, min: 5, max: 600, fmt: v => v + ' min al día', label: 'Minutos al día'})}</div>` : ''}
   <div class="row-btns"><button class="btn" data-extra="1">${dia ? 'Empezar' : 'Empezar con cronómetro'}</button><span class="status neg">${esc(formErr)}</span></div></div>`;
}
/* Moverse por las tareas del día en la sesión sin acabar la que está en curso. sesNav es la
   clave de la tarea que se está mirando (null: la actual). navNow guarda lo último pintado
   para las teclas ← → y el deslizar. Las dos variables están arriba, con el resto. */
function navState(al) {
  const r = S.app.run; navNow = null;
  if (!r || !r.key || parar || r.phase === 'free') {sesNav = null; return null}
  const rows = [], seen = new Set();
  for (const x of al.plan[r.day] || []) if (!seen.has(x.it.key)) {seen.add(x.it.key); rows.push({it: x.it, m: x.m, done: !!x.done})}
  let curRow = rows.find(x => x.it.key === r.key);
  if (!curRow) {const it = runItem(); if (!it) return null; curRow = {it, m: it.m, done: false}}
  /* Hacia atrás, las hechas (o dadas por hechas) de hoy; hacia delante, solo las pendientes. */
  rows.splice(0, rows.length, ...rows.filter(x => x.done && x !== curRow), curRow, ...rows.filter(x => !x.done && x !== curRow));
  if (rows.length < 2) {sesNav = null; return null}
  const cur = rows.findIndex(x => x.it.key === r.key);
  let sel = sesNav ? rows.findIndex(x => x.it.key === sesNav) : cur;
  if (sel < 0 || sel === cur) {sesNav = null; sel = cur}
  return navNow = {rows, cur, sel, browsing: sel !== cur};
}
function navStep(k) {
  const n = navNow, t = n && n.rows[n.sel + k]; if (!t) return;
  sesNav = t.it.key === S.app.run.key ? null : t.it.key; render();
}
/* Signos de los botones de la sesión en la versión simplificada. */
const ICONS = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', check2: '<path d="M2.5 12.5l4.5 4.5 9-9.5M11 16.5l.5.5 10-10"/>',
  checkc: '<circle cx="12" cy="12" r="9"/><path d="M8 12.3l3 3 5-5.6"/>', half: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/>',
  skip: '<path d="M5 6l7 6-7 6zM13 6l7 6-7 6z" fill="currentColor" stroke-linejoin="round"/>',
  cup: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5c-.8 1 .8 2 0 3M12 3.5c-.8 1 .8 2 0 3"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>', play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke-linejoin="round"/>',
  pause: '<path d="M8 5.5v13M16 5.5v13" stroke-width="3.2"/>', flag: '<path d="M6 21V4M6 4.5h11l-2.5 4 2.5 4H6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M9 7L4 12l5 5M4.5 12H15a5 5 0 0 1 0 10h-2"/>', reopen: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5"/>'
};
const ICON = k => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ''}</svg>`;
const NAV_ARROW = d => `<svg viewBox="0 0 44 88" aria-hidden="true"><path d="${d > 0 ? 'M12 8 L34 44 L12 80' : 'M32 8 L10 44 L32 80'}" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function navZones(n) {
  if (!n) return '';
  const z = (k, x, lbl) => x ? `<button type="button" class="sz ${k < 0 ? 'l' : 'r'}" data-sesnav="${esc(x.it.key)}" aria-label="${lbl}: ${esc(x.it.subName + ' · ' + x.it.name)}">${NAV_ARROW(k)}<span class="lb">${esc(x.it.subName)}</span></button>` : '';
  return z(-1, n.rows[n.sel - 1], 'Tarea anterior') + z(1, n.rows[n.sel + 1], 'Tarea siguiente');
}
function navDots(n) {
  if (!n || n.rows.length > 16) return '';
  return `<div class="sdots" role="group" aria-label="Tareas de hoy">${n.rows.map((x, i) => `<button type="button" data-sesnav="${esc(x.it.key)}" class="${x.done ? 'done' : ''}${i === n.cur ? ' cur' : ''}${i === n.sel && n.browsing ? ' sel' : ''}" aria-label="${esc(x.it.subName + ' · ' + x.it.name)}${i === n.cur ? ' (en curso)' : x.done ? ' (hecha)' : ''}"></button>`).join('')}</div>`;
}
/* Minutos en grande: «35 min» o «1 h 30». */
const bigMin = m => {m = Math.max(0, Math.round(m)); return m < 60 ? `${m}<small>min</small>` : `${Math.floor(m / 60)}<small>h</small>${m % 60 ? pad(m % 60) : ''}`};
function navBody(n, simple) {
  const r = S.app.run, cur = n.rows[n.cur].it, x = n.rows[n.sel], it = x.it, before = n.sel < n.cur;
  let lbl, sub, big;
  const dada = x.done && S.subs[it.sid] && S.subs[it.sid].norit && S.subs[it.sid].norit[it.key] === 'dada';
  if (dada) {lbl = 'Dada por hecha'; big = it.spent || 0; sub = it.spent ? `${fmt(it.spent)} estudiados` : 'Sin tiempo estudiado'}
  else if (x.done) {const sp = it.spent || x.m; lbl = 'Hecha'; big = sp; sub = `${fmt(sp)} estudiados de ${fmt(it.m)} previstos`}
  else {
    lbl = before ? 'Pendiente' : n.sel === n.cur + 1 ? 'La siguiente' : 'Más adelante'; big = x.m;
    if (before) sub = 'Prevista para hoy';
    else {
      const ahead = Math.max(0, cur.left || 0) + n.rows.slice(n.cur + 1, n.sel).filter(y => !y.done).reduce((a, y) => a + y.m, 0);
      const at = new Date(Date.now() + ahead * 60000);
      sub = `Prevista para hoy · empezarías hacia las ${pad(at.getHours())}:${pad(at.getMinutes())}`;
    }
  }
  const back = `data-sesnav="${esc(cur.key)}"`, go = `data-set="switchTask" data-val="${esc(it.key)}"`, re = `data-sdone="${esc(it.key)}"`;
  const acts = simple
    ? (x.done ? `<button type="button" class="sp-btn sp-ic main" ${back} aria-label="Volver a la actual" title="Volver a la actual">${ICON('back')}</button><div class="sp-icr"><button type="button" class="sp-btn sp-ic ghost" ${re} aria-label="Reabrir" title="Reabrir">${ICON('reopen')}</button></div>` : `<button type="button" class="sp-btn sp-ic main" ${go} aria-label="Empezar esta" title="Empezar esta">${ICON('play')}</button><div class="sp-icr"><button type="button" class="sp-btn sp-ic alt" ${back} aria-label="Volver a la actual" title="Volver a la actual">${ICON('back')}</button></div>`)
    : (x.done ? `<button type="button" class="btn alt" ${back}>Volver a la actual</button><button type="button" class="btn ghost" ${re}>Reabrir</button>` : `<button type="button" class="btn" ${go}>Empezar esta</button><button type="button" class="btn alt" ${back}>Volver a la actual</button>`);
  const now = `<button type="button" class="snow" ${back} aria-label="Volver a la tarea en curso"><i></i><span class="k">${STATE[r.phase]}</span><span class="n">${esc(cur.subName)} · ${esc(cur.name)}</span><span class="t" id="nowT"></span></button>`;
  const main = `${now}<span class="stag">${lbl}</span><div class="phase">${esc(it.subName)}</div><h2>${esc(it.name)}</h2>${it.det ? `<p>${esc(it.det)}</p>` : ''}<div class="big">${bigMin(big)}</div><div class="bigsub">${esc(sub)}</div>`;
  return simple ? {main, acts} : `${main}<div class="ctl" data-ctl="1"><div class="actions">${acts}</div></div>`;
}
function renderSession(al) {
  const v = $('main'), r = S.app.run, now = Date.now();
  if (!r) {
    const closed = S.app.lastDay === TODAY && S.app.closed[TODAY], rows = (al.plan[TODAY] || []).filter(x => !x.done), day = S.app.days.find(x => x.d === TODAY);
    if (closed) {
      const o = L.stats(S, TODAY, now).days.find(x => x.d === TODAY) || {study: 0, brk: 0, tasks: 0, plan: 0};
      v.innerHTML = `<div class="focus"><div class="phase">Día terminado</div><h2>${dayLabel(TODAY, {weekday: 'long', month: 'long'})}</h2><div class="big" style="font-size:clamp(70px,16vw,150px)">${fmt(o.study)}</div><p>de estudio, frente a ${fmt(o.plan)} previstas. ${fmt(o.brk)} de descanso y ${o.tasks} ${o.tasks === 1 ? 'tarea acabada' : 'tareas acabadas'}.</p><div class="actions"><button class="btn" data-view="datos">Ver mis datos</button><button class="btn alt" data-act="go">Seguir estudiando hoy</button></div></div>${L.askAsis(S, TODAY) ? `<section class="card">${classesBlock(TODAY, true)}</section>` : ''}`; return;
    }
    const nx = L.nextKey(S, TODAY, null), blocks = day ? dayBlocks(S.app, day, rows) : [];
    v.innerHTML = `<div class="focus"><div class="phase">${dayLabel(TODAY, {weekday: 'long', month: 'long'})}</div><h2>${nx ? 'Lo siguiente: ' + esc(nx.subName) + ' · ' + esc(nx.name) : 'No queda nada pendiente'}</h2>
     <p>${day ? `Hoy tienes ${fmt(day.h * 60)} de estudio${blocks.length ? ': ' + blocks.map(b => esc(b.name) + (b.ini !== null ? ' a las ' + toTime(b.ini) : '')).join(', luego ') : ''}.` : 'Hoy no está entre tus días. Al empezar se añade con tu horario.'}</p>
     <div class="actions"><button class="btn" data-act="go">Empezar día</button></div></div>`; return;
  }
  const it = runItem(), ph = r.phase, brk = ph === 'break', pa = ph === 'pause', from = r.back;
  const base = pa ? r.pb.phase : (brk ? from : ph), op = it && it.open, lbl = op ? 'Por hoy' : 'Tarea acabada';
  const fin = op ? '<button class="btn alt" data-act="finopen">Acabada</button>' : '';
  let b = '';
  if (pa) b = '<button class="btn" data-act="unpause">Reanudar</button><button class="btn ghost" data-act="end">Acabar día</button>';
  else if (parar) b = '<button class="btn" data-act="pause">Pausa</button><button class="btn alt" data-act="end">Acabar día</button><button class="btn ghost" data-act="noparar">Cancelar</button>';
  else {
    if (ph === 'do') b = `<button class="btn" data-act="next">${lbl}</button>${fin}<button class="btn alt" data-act="break">Descanso</button>`;
    if (brk) b = `<button class="btn" data-act="resume">Reanudar</button><button class="btn alt" data-act="next">${lbl}</button>`;
    b += '<button class="btn ghost" data-act="parar">Parar</button>';
  }
  const stale = r.day < TODAY ? `<div class="banner"><span>Esta sesión sigue abierta desde el ${dayLabel(r.day)}.</span><div class="row-btns"><button class="btn alt" data-act="carry">Seguir hoy</button><button class="btn alt" data-act="discard">Cerrarla sin contar el último tramo</button></div></div>` : '';
  const pend = al.pend.filter(p => p.it.key !== r.key), n = navState(al);
  const body = n && n.browsing ? navBody(n, false) : `<div class="state"><i></i>${STATE[ph]}</div><div class="phase">${it ? esc(it.subName) : ''}${brk ? ' · parado en ' + PHASE[from].toLowerCase() : ''}${pa ? ' · parado en ' + PHASE[base === 'break' ? 'break' : base].toLowerCase() : ''}${it && it.extra ? ' · fuera del plan' : ''}${op ? ' · ' + fmt(it.m) + ' al día hasta que la acabes' : ''}</div>
    <h2>${it ? esc(it.name) : 'Has acabado lo previsto'}</h2>${it && it.det ? `<p>${esc(it.det)}</p>` : ''}${it ? '' : '<p>Si sigues estudiando, añade abajo lo que vas a hacer. Si no, pulsa Parar.</p>'}
    <button type="button" class="big" id="bigT" data-fs="1" aria-label="Pantalla completa: activar o quitar"></button><div class="bigsub" id="bigS"></div><div class="ctl" data-ctl="1"><div class="actions">${b}</div>${pa || parar ? '' : flexActs(it, ph, 'btn ghost sm')}</div>`;
  v.innerHTML = stale + `<div class="focus${n ? ' has-nav' : ''}" data-phase="${ph === 'free' ? '' : ph}" data-sesswipe="1">${navZones(n)}${body}${navDots(n)}</div>
   <div class="row-btns">${it ? `<button class="btn ghost" data-showextra="1">Tarea fuera del plan</button><button class="btn ghost" data-act="minus5">Quitar 5 min a este tramo</button>` : ''}</div>
   ${showExtra || !it ? extraForm() : ''}
   ${it && pend.length ? `<div class="aux"><div class="field wide"><span class="lbl">Cambiar de tarea</span>${taskPicker(pend)}</div></div>` : ''}`;
}
function tick() {
  const r = S.app.run, now = Date.now(), b = $('startBtn');
  checkAlerts(now);
  b.textContent = 'Empezar día'; b.hidden = view === 'sesion' || !!r;
  if (r && $('rbT')) {
    const c = L.clock(S, now, TODAY, runItem()), lib = c.it && (c.it.libre || c.it.crono), base = r.phase === 'pause' ? r.pb.phase : r.phase;
    const t = base === 'do' ? (lib ? c.doM : c.left) : c.cur;
    $('rbT').textContent = L.fmtClock(t); $('rbT').classList.toggle('over', base === 'do' && !lib && c.left < 0);
  }
  if (fsOn && (!r || (uiPref.simple ? sp !== 'sesion' : view !== 'sesion'))) fsExit();
  if (!r || (!$('bigT') && !$('nowT'))) return;
  const c = L.clock(S, now, TODAY, runItem()); let big = 0, sub = '', over = false;
  const lib = c.it && (c.it.libre || c.it.crono), base = r.phase === 'pause' ? r.pb.phase : r.phase;
  if (r.phase === 'pause') {big = base === 'break' ? c.cur : lib ? c.doM : c.left; sub = 'En pausa desde hace ' + L.fmtClock(c.cur) + '. No cuenta como estudio ni como descanso'}
  else if (r.phase === 'do') {if (lib) {big = c.doM; sub = (c.it.crono ? 'Repaso, sin cuenta atrás. ' : 'Cronómetro. ') + 'Cuenta como estudio de ' + c.it.subName} else {big = c.left; over = c.left < 0; sub = over ? '<span class="pill">Tiempo superado</span>' : (c.it && c.it.spent >= c.it.m ? 'Ya pasaste de ' + fmt(c.it.m) + ': ' + L.OVER_LEFT + ' min más' : 'Queda de ' + fmt(c.it ? c.it.m : 0))}}
  else if (r.phase === 'break') {big = c.cur; sub = 'Estudio y tarea parados'}
  if ($('nowT')) $('nowT').textContent = L.fmtClock(big);
  if ($('bigT')) {$('bigT').textContent = L.fmtClock(big); $('bigS').innerHTML = sub.startsWith('<') ? sub : esc(sub)}
  const day = S.app.days.find(x => x.d === r.day);
  const put = (id, t) => {const el = $(id); if (el) el.textContent = t};
  put('miStudy', L.fmtClock(c.sDay) + (day ? ' de ' + fmt(day.h * 60) : '')); put('miBreak', L.fmtClock(c.bDay)); put('miTask', L.fmtClock(c.doM) + (c.it && !lib ? ' de ' + fmt(c.it.m) : ''));
}

/* ---------- Datos ---------- */
/* Mis datos: por día (hoy por defecto), por semana (lunes a domingo) o todo. Toda la página
   se calcula para el periodo elegido. No se avanza más allá del periodo actual. */
let dPer = 'dia', dRef = null;
const PERIODS = [{v: 'dia', label: 'Día'}, {v: 'semana', label: 'Semana'}, {v: 'todo', label: 'Todo'}];
function dRange() {
  const ref = dRef || TODAY;
  if (dPer === 'dia') return {from: ref, to: ref};
  if (dPer === 'semana') {const f = L.monday(ref); return {from: f, to: L.addDays(f, 6)}}
  return null;
}
function renderData() {
  const sc = scope === 'general' ? null : scope, v = $('main'), rng = dRange(), o = L.stats(S, TODAY, Date.now(), sc, rng);
  const all = rng ? L.stats(S, TODAY, Date.now(), sc) : o;
  if (!all.study && !all.brk) {v.innerHTML = '<section><h2>Mis datos</h2><div class="empty">Aún no hay datos. Pulsa Empezar día y aquí irán apareciendo tus horas reales, los descansos y lo que tardas frente a lo estimado.</div></section>'; return}
  const cur = !rng || rng.to >= TODAY;
  const lbl = !rng ? 'Desde el principio' : dPer === 'dia' ? (rng.from === TODAY ? 'Hoy, ' : '') + dayLabel(rng.from) : (cur ? 'Esta semana, ' : 'Semana del ') + dayLabel(rng.from) + ' al ' + dayLabel(rng.to);
  const nav = `<div class="dper">${seg({key: 'dPer', value: dPer, options: PERIODS, label: 'Periodo'})}
    ${rng ? `<div class="dnav"><button type="button" class="btn ghost sm" data-dnav="-1" aria-label="${dPer === 'dia' ? 'Día anterior' : 'Semana anterior'}">‹</button><b>${lbl}</b><button type="button" class="btn ghost sm" data-dnav="1" aria-label="${dPer === 'dia' ? 'Día siguiente' : 'Semana siguiente'}"${cur ? ' disabled' : ''}>›</button>${cur ? '' : '<button type="button" class="btn ghost sm" data-dnav="0">Hoy</button>'}</div>` : `<div class="dnav"><b>${lbl}</b></div>`}</div>`;
  const per = dPer === 'dia' ? 'este día' : dPer === 'semana' ? 'esta semana' : '';
  const dev = o.estT ? o.realT / o.estT - 1 : 0, hrs = o.study / 60;
  const t = [[fmt(o.study), 'de estudio real'], ...(sc ? [] : [[fmt(o.planned), rng ? 'previstas' + (cur ? ' hasta hoy' : '') : 'previstas hasta hoy'], [(o.planned ? Math.round(100 * o.study / o.planned) : 0) + ' %', 'de lo previsto cumplido']]), [fmt(o.brk), 'en descanso'], [String(o.tasks), o.tasks === 1 ? 'tarea acabada' : 'tareas acabadas'], [fmt(o.meanStint), 'de media sin descanso'], [fmt(o.maxStint), 'tu bloque más largo'], [o.breaks.length ? fmt(o.meanBreak) : '—', 'de media por descanso'], [(o.study ? Math.round(100 * o.study / (o.study + o.brk)) : 0) + ' %', 'del tiempo sentado es estudio'], [fmt(o.paus), 'en pausa, no cuenta'], [fmt(o.extraMin), (o.extraN === 1 ? '1 tarea' : o.extraN + ' tareas') + ' fuera del plan'], [String(o.nt), 'tareas acabadas con temporizador'], [hrs ? dec(o.nt / hrs, 1) : '0', 'tareas por hora'], [o.nt ? (dev >= 0 ? '+' : '−') + Math.abs(Math.round(dev * 100)) + ' %' : '—', o.nt ? 'tardas frente a lo estimado' : 'desviación, sin tareas acabadas']].map(([a, b]) => `<div><b>${a}</b><small>${b}</small></div>`).join('');
  const ref = dRef || TODAY, chart = stChart(ref, dPer === 'dia', rng, o, sc, true, rng && dPer === 'semana' ? rng.from : '');
  const sb = sc ? '' : Object.keys(o.bySub).sort((a, b) => o.bySub[b] - o.bySub[a]).map(id => `<tr><td>${S.subs[id] ? sw(id) + esc(S.subs[id].nombre) : esc(id)}</td><td class="r">${fmt(o.bySub[id])}</td><td class="r">${o.tasksBy[id] || 0}</td><td class="r">${Math.round(100 * o.bySub[id] / o.study)} %</td></tr>`).join('');
  const rows = o.rows.map(r => `<tr><td>${esc(r.name)}</td><td class="r">${r.n}</td><td class="r">${fmt(r.est)}</td><td class="r">${fmt(r.real)}</td><td class="r ${r.real > r.est ? 'neg' : 'pos'}">${r.est ? (r.real >= r.est ? '+' : '−') + Math.abs(Math.round(100 * (r.real / r.est - 1))) + ' %' : '—'}</td></tr>`).join('');
  const dt = o.days.filter(d => d.logged).map(d => `<tr><td>${dayLabel(d.d)}</td>${sc ? '' : `<td class="r">${fmt(d.plan)}</td>`}<td class="r">${fmt(d.study)}</td><td class="r">${fmt(d.brk)}</td><td class="r">${d.tasks}</td></tr>`).join('');
  const none = !o.study && !o.brk;
  v.innerHTML = `<section><h2>Mis datos${sc ? ' de ' + esc(S.subs[sc].nombre) : ''}</h2>${nav}</section>
   ${chart}
   <section>${none ? `<div class="empty">Sin estudio ${per}.</div>` : `<div class="tiles">${t}</div>`}</section>
   ${sb ? `<section><h2>Por asignatura</h2><div class="tw"><table style="min-width:360px"><thead><tr><th>Asignatura</th><th class="r">Estudio</th><th class="r">Tareas</th><th class="r">Parte</th></tr></thead><tbody>${sb}</tbody></table></div></section>` : ''}
   ${dt && dPer !== 'dia' ? `<section><h2>Tabla por día</h2><div class="tw"><table><thead><tr><th>Día</th>${sc ? '' : '<th class="r">Previsto</th>'}<th class="r">Estudio</th><th class="r">Descanso</th><th class="r">Tareas</th></tr></thead><tbody>${dt}</tbody></table></div></section>` : ''}
   ${creditsCard(sc)}
   ${rows ? `<section><h2>Estimado frente a real${ayuda('Solo tareas acabadas con el temporizador. Compara el estimado de la IA (o el tuyo) con lo que tardaste. Con esto se corrige solo el tiempo de lo que queda.')}</h2><div class="tw"><table><thead><tr><th>${sc ? 'Grupo' : 'Asignatura'}</th><th class="r">Tareas</th><th class="r">Estimado</th><th class="r">Real</th><th class="r">Desviación</th></tr></thead><tbody>${rows}</tbody></table></div></section>` : ''}`;
}
/* Tarjeta de gráficas de Mis datos y del resumen del móvil. ref: día elegido; dayMode: el día va en
   color y el resto en gris; wkFrom: lunes de la semana a enseñar; o: stats del periodo (leyenda y total). */
function stChart(ref, dayMode, rng, o, sc, head, wkFrom) {
  /* Gráficas al estilo de Tiempo de uso: arriba la semana (barras por día, la media y lo previsto
     como contorno) y abajo el día elegido por horas. Tocar un día de la semana lo elige. */
  const wk0 = L.monday(wkFrom || ref), wd = L.stats(S, TODAY, Date.now(), sc, {from: wk0, to: L.addDays(wk0, 6)});
  const wBy = Object.fromEntries(wd.days.map(x => [x.d, x]));
  const blank = d => ({d, plan: 0, study: 0, dom: 0, rev: 0, brk: 0, tasks: 0, logged: false, bySub: {}, tasksBy: {}});
  const week = Array.from({length: 7}, (_, i) => {const d = L.addDays(wk0, i); return wBy[d] || blank(d)});
  const past = week.filter(x => x.d <= TODAY && (x.logged || x.plan)), avg = past.length ? past.reduce((a, x) => a + x.study, 0) / past.length : 0;
  const wMax = Math.max(60, Math.ceil(Math.max(...week.map(x => Math.max(sc ? 0 : x.plan, x.study))) / 60) * 60), hp = m => Math.min(100, 100 * m / wMax) + '%';
  const selD = dayMode ? ref : null, LET = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const wCols = week.map((x, i) => {
    const fut = x.d > TODAY, sel = !selD || x.d === selD;
    const segs = Object.keys(x.bySub).map(id => `<i style="height:${hp(x.bySub[id])};background:${sel ? colorOf(id) : 'var(--muted)'}" data-tip="sub" data-sid="${esc(id)}" data-d="${x.d}"></i>`).join('');
    return `<button type="button" class="stw-c${x.d === selD ? ' sel' : ''}${fut ? ' fut' : ''}${x.d === TODAY ? ' today' : ''}" data-dday="${x.d}"${fut ? ' disabled' : ''} aria-label="${dayLabel(x.d)}: ${fmt(x.study)} de estudio"><span class="stw-bar">${!sc && x.plan ? `<em class="stw-plan" style="height:${hp(x.plan)}" data-tip="plan" data-d="${x.d}"></em>` : ''}<span class="stw-stack">${segs}</span></span><small>${LET[i]}</small></button>`;
  }).join('');
  dataDays = Object.fromEntries(week.map(x => [x.d, x]));
  const hd = L.hourly(S, ref, Date.now(), sc); hourData = {d: ref, H: hd};
  const hCols = hd.map((h, i) => `<div class="sth-c">${h.brk ? `<i style="height:${Math.min(100, 100 * h.brk / 60)}%;background:var(--track)" data-tip="hbrk" data-h="${i}"></i>` : ''}${Object.keys(h.bySub).map(id => `<i style="height:${Math.min(100, 100 * h.bySub[id] / 60)}%;background:${colorOf(id)}" data-tip="hsub" data-sid="${esc(id)}" data-h="${i}"></i>`).join('')}</div>`).join('');
  const dayTot = hd.reduce((a, h) => a + h.tot, 0);
  const leg = Object.keys(o.bySub).sort((a, b) => o.bySub[b] - o.bySub[a]).map(id => `<div><span style="color:${colorOf(id)}">${S.subs[id] ? esc(S.subs[id].nombre) : esc(id)}</span><b>${fmt(o.bySub[id])}</b></div>`).join('');
  const headL = dayMode ? (ref === TODAY ? 'Hoy, ' + dayLabel(ref, {weekday: undefined, month: 'long'}) : dayLabel(ref, {weekday: 'long', month: 'long'})) : dPer === 'semana' ? 'Semana del ' + dayLabel(rng.from) + ' al ' + dayLabel(rng.to) : 'Desde el principio';
  return `<section class="card stc">
    ${head ? `<div class="stc-h"><small>${headL}</small><b>${fmt(o.study)}</b>${!sc && o.planned ? `<span>de ${fmt(o.planned)} previstas</span>` : ''}</div>` : ''}
    <div class="stw"><div class="stw-g"><div class="stw-cols">${wCols}</div>${avg ? `<i class="stw-avg" style="bottom:${24 + 150 * Math.min(1, avg / wMax)}px"></i>` : ''}<div class="stw-ax"><span style="bottom:100%">${fmt(wMax)}</span>${avg ? `<span class="avg" style="bottom:${hp(avg)}">media</span>` : ''}<span style="bottom:0">0</span></div></div></div>
    <div class="sth"><div class="sth-t">${dayLabel(ref)} por horas${dayTot ? ' · ' + fmt(dayTot) : ''}</div><div class="sth-g"><div class="sth-cols">${hCols}</div><div class="sth-ax"><span style="bottom:100%">60 min</span><span style="bottom:50%">30 min</span><span style="bottom:0">0</span></div></div><div class="sth-x"><span>0</span><span>6</span><span>12</span><span>18</span></div></div>
    ${leg ? `<div class="stl">${leg}</div>` : ''}
    <div class="stc-help">${ayuda('Toca un día para verlo. Pasa el cursor o toca una barra para ver el detalle.' + (sc ? '' : ' El contorno es lo previsto.'))}</div></section>`;
}
/* Detalle al pasar el cursor (o tocar) por un tramo de la gráfica de Mis datos. */
let dataDays = {}, dtipT = null, hourData = {d: '', H: []};
function dataTip(el, x, y) {
  const k = el.dataset.tip; let h, lab;
  if (k === 'hsub' || k === 'hbrk') {
    const i = +el.dataset.h, H = hourData.H[i]; if (!H) return;
    lab = dayLabel(hourData.d) + ' · ' + String(i).padStart(2, '0') + ':00–' + String((i + 1) % 24).padStart(2, '0') + ':00';
    if (k === 'hbrk') h = `<b>Descanso</b><span>${fmt(H.brk)}</span>`;
    else {const id = el.dataset.sid, sub = S.subs[id]; h = `<b>${sub ? sw(id) + esc(sub.nombre) : esc(id)}</b><span>${fmt(H.bySub[id] || 0)} de estudio en esa hora</span>`}
    return showDataTip(lab, h, x, y);
  }
  const d = dataDays[el.dataset.d]; if (!d) return;
  if (k === 'sub') {
    const id = el.dataset.sid, n = d.tasksBy[id] || 0, sub = S.subs[id];
    h = `<b>${sub ? sw(id) + esc(sub.nombre) : esc(id)}</b><span>${fmt(d.bySub[id] || 0)} de estudio</span><span>${n} ${n === 1 ? 'tarea hecha' : 'tareas hechas'}</span>`;
  } else if (k === 'brk') h = `<b>Descanso</b><span>${fmt(d.brk)}</span>`;
  else h = `<b>Previsto</b><span>${fmt(d.plan)} de estudio</span><span>${fmt(d.study)} hechas</span>`;
  showDataTip(dayLabel(d.d), h, x, y);
}
function showDataTip(lab, h, x, y) {
  let t = $('dtip'); if (!t) {t = document.createElement('div'); t.id = 'dtip'; t.className = 'dtip'; t.setAttribute('role', 'tooltip'); document.body.appendChild(t)}
  t.innerHTML = `<small>${lab}</small>` + h; t.hidden = false;
  const r = t.getBoundingClientRect(), px = Math.min(Math.max(8, x - r.width / 2), innerWidth - r.width - 8), py = y - r.height - 14 < 8 ? y + 18 : y - r.height - 14;
  t.style.left = px + 'px'; t.style.top = py + 'px';
}
function dataTipHide() {const t = $('dtip'); if (t) t.hidden = true}
document.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  const el = e.target.closest && e.target.closest('.stc [data-tip]');
  if (el) dataTip(el, e.clientX, e.clientY); else dataTipHide();
});
document.addEventListener('pointerup', e => {
  if (e.pointerType !== 'touch') return;
  const el = e.target.closest && e.target.closest('.stc [data-tip]');
  clearTimeout(dtipT);
  if (el) {dataTip(el, e.clientX, e.clientY); dtipT = setTimeout(dataTipHide, 3500)} else dataTipHide();
});
function wake() {try {if (S.app.run && S.app.run.phase !== 'break' && navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {})} catch (e) {}}

/* ---------- Guardado ---------- */
let db = null, saved = {}, dirty = false, saving = false, timer = null;
function docs() {
  const o = {'app/estado': S.app};
  for (const id of Object.keys(S.subs)) o['asig/' + id] = S.subs[id];
  for (const k of Object.keys(S.log)) o['log/' + k] = {segs: S.log[k]};
  return o;
}
function setStatus(t) {$('status').textContent = t}
const LS = 'hoja-carga'; /* Clave de los datos en localStorage: no cambiarla aunque cambie el nombre de la app. */
function lsGet() {try {return JSON.parse(localStorage.getItem(LS) || localStorage.getItem('hoja') || 'null')} catch (e) {return null}}
function lsSet() {try {localStorage.setItem(LS, JSON.stringify(S))} catch (e) {}}
function touch() {render(); dirty = true; clearTimeout(timer); timer = setTimeout(flush, 600)}
function commit() {render(); dirty = true; clearTimeout(timer); flush()}
async function flush() {
  if (!db) {lsSet(); dirty = false; return}
  if (saving) {timer = setTimeout(flush, 400); return}
  saving = true; dirty = false; setStatus('Guardando…');
  try {
    const d = docs();
    for (const p of Object.keys(d)) {const j = JSON.stringify(d[p]); if (saved[p] !== j) {await db.doc(p).set(JSON.parse(j)); saved[p] = j}}
    for (const p of Object.keys(saved)) if (!d[p]) {await db.doc(p).delete(); delete saved[p]}
    setStatus(store.kind === 'firebase' ? 'Guardado y sincronizado.' : 'Guardado.');
  } catch (e) {lsSet(); setStatus(e && e.code === 'quota_exceeded' ? 'Sin espacio. Elimina asignaturas antiguas.' : 'No se ha podido guardar. Los cambios siguen en esta pantalla.')}
  saving = false;
}

/* ---------- Cambios de valor (data-set) ---------- */
const curSub = () => S.subs[scope];
function groupOf(gid) {return curSub().grupos.find(g => g.id === gid)}
function recalcAuto() {S.app.days.forEach(x => {if (x.d >= TODAY && x.slots && x.slots.length) x.h = Math.min(24, slotsHours(S.app, x.slots))})}
function applySet(key, id, val, el) {
  const n = parseFloat(val), b = val === 'true';
  switch (key) {
    case 'brkH': S.app.brkH = n; recalcAuto(); break;
    case 'defH': S.app.defH = n; break;
    case 'maxH': S.app.maxH = n; break;
    case 'dayh': {const x = S.app.days.find(y => y.d === id); if (x) {x.h = n; x.auto = false} break}
    case 'minsub': S.subs[id].minH = n; break;
    case 'sprio': S.subs[id].prio = n; break;
    case 'active': S.subs[id].activa = b; break;
    case 'closed': if (b) S.app.closed[id] = true; else delete S.app.closed[id]; break;
    case 'diariadone': {const s=curSub();if(val==='true')s.done[scope+'/'+id]=TODAY;else delete s.done[scope+'/'+id];break}
    case 'prio': curSub().prio = n; break;
    case 'minDia': curSub().minH = n; break;
    case 'terminada': curSub().terminada = b; break;
    case 'asis': {const [d, k] = id.split('|'); S.app.asis = S.app.asis || {}; const a = S.app.asis[d] = S.app.asis[d] || {}; if (b) delete a[k]; else a[k] = 0; break}
    case 'hCred': S.app.hCred = n; break;
    case 'creditos': curSub().creditos = n; break;
    case 'cuat': curSub().cuat = val; break;
    case 'camino': curSub().camino = val; break;
    case 'pFecha': {const s = curSub(); s.fechas = s.fechas || {}; if (val) s.fechas[id] = val; else delete s.fechas[id]; pick = ''; break}
    case 'pPeso': {const p = (curSub().pruebas || []).find(x => x.id === id); if (p) p.peso = Math.max(0, Math.min(100, n)); break}
    case 'hago': {const s = curSub(); s.hago = s.hago || {}; s.hago[id] = b; break}
    case 'horasSem': curSub().horasSem = n; break;
    case 'pKind': pKind = val; break;
    case 'addTab': addTab = val; formErr = ''; break;
    case 'nType': nType = val; formErr = ''; break;
    case 'nPend': nPend = val; if (val) nName = ''; formErr = ''; break;
    case 'nMat': nMat = val; break;
    case 'uKeep': uKeep = val === '1'; break;
    case 'tMat': curSub().materia = val; break;
    case 'nFecha': nFecha = val; pick = ''; break;
    case 'tTgt': tTgt = val; tDraft = {text: tDraft.text, res: null, diffs: null}; break;
    case 'tMode': tMode = val; formErr = ''; break;
    case 'pSub': pSub = val; break;
    case 'pjH': pjH = n; break;
    case 'glvl': {const s = curSub(), g = groupOf(id); s.lvl[scope + '/g:' + g.id] = n; g.tareas.forEach(t => {s.lvl[scope + '/' + t.id] = n}); break}
    case 'ilvl': curSub().lvl[id] = n; break;
    case 'min': {const s = curSub(), base = +(el && el.dataset.base); if (n > 0 && n !== base) s.mins[id] = n; else delete s.mins[id]; break}
    case 'sim': groupOf(id).sim = b; break;
    case 'maSub': ma.sid = val; render(); return;
    case 'maMin': ma.min = n; render(); return;
    case 'maPri': ma.pri = n; render(); return;
    case 'maTipo': ma.tipo = val; render(); return;
    case 'exTipo': ex.tipo = val; render(); return;
    case 'exMin': ex.min = n; render(); return;
    case 'exSub': ex.sid = val; render(); return;
    case 'chartN': chartN = n; uiPref.n = n; saveUi(); render(); return;
    case 'dPer': dPer = val; dataTipHide(); render(); return;
    case 'doneOn': {const it = L.findItem(S, id, TODAY); if (it) markWithUndo([[it, val]]); doneAsk = null; pick = null; break}
    case 'moveTo': {L.pinTask(S, id, val); moveAsk = null; pick = null; setStatus('Tarea fijada el ' + dayLabel(val) + '.'); break}
    case 'doneOnSel': {const l = []; for (const k of sel) {const it = L.findItem(S, k, TODAY); if (it && !it.done) l.push([it, val])} markWithUndo(l); exitSel(); pick = null; break}
    case 'moveToSel': {const n = sel.size; for (const k of sel) L.pinTask(S, k, val); exitSel(); pick = null; setStatus((n === 1 ? 'Tarea fijada' : n + ' tareas fijadas') + ' el ' + dayLabel(val) + '.'); break}
    case 'switchTask': menuOpen = null; sesNav = null; L.switchTask(S, val, Date.now()); commit(); return;
    default: return;
  }
  touch();
}

/* ---------- Editor de horas de una franja ---------- */
function openSlotEdit(sk, j) {
  const x = getSlots(sk)[j]; if (!x) return;
  const up = sk.startsWith('sched:') && +sk.slice(6) >= 4;
  slotEdit = {sk, j, txt: hm(studyHours(S.app, x.ini, x.fin)), up, focus: true};
  render();
}
function slotPreview() {
  if (!slotEdit) return '';
  const sl = getSlots(slotEdit.sk), h = parseHM(slotEdit.txt);
  if (h === null || h <= 0) return sl[slotEdit.j] ? sl[slotEdit.j].ini + '–' + sl[slotEdit.j].fin : '';
  const n = slotWithHours(S.app, sl, slotEdit.j, h)[slotEdit.j]; return n.ini + '–' + n.fin;
}
function applySlotEdit() {
  if (!slotEdit) return;
  const h = parseHM(slotEdit.txt), sk = slotEdit.sk, j = slotEdit.j;
  if (h === null || h <= 0) {slotEdit = null; render(); return}
  setSlots(sk, slotWithHours(S.app, getSlots(sk), j, h));
}

/* ---------- Eventos ---------- */
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'pasted') draft.text = el.value;
  else if (el.id === 'tpasted') tDraft.text = el.value;
  else if (el.id === 'upasted') uDraft.text = el.value;
  else if (el.id === 'n-nom') {nName = el.value; if (nPend) nPend = ''; const b = $('promptbox'); if (b) b.textContent = promptText(); document.querySelectorAll('[data-copy="1"],[data-newclass]').forEach(x => {x.disabled = !nName.trim()})}
  else if (el.id === 'ma-nom') ma.nom = el.value;
  else if (el.id === 'ex-nom') ex.nom = el.value;
  else if (el.id === 'slotEditTxt' && slotEdit) {slotEdit.txt = el.value; const p = $('slotPrev'); if (p) p.textContent = slotPreview()}
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'slotEditTxt') {
    if (e.key === 'Enter') {e.preventDefault(); applySlotEdit()}
    else if (e.key === 'Escape') {e.preventDefault(); slotEdit = null; render()}
  } else if (e.key === 'Escape' && fsOn) {fsExit()
  } else if (e.key === 'Escape' && (pick || menuOpen || slotEdit)) {pick = null; menuOpen = null; slotEdit = null; render()}
  else if (e.key === 'Escape' && dayPop) {dayPop = null; render()}
  else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && navNow && sesOnScreen() && (uiPref.simple || !dayView) && !e.target.closest('input,textarea,[contenteditable],.mn')) {e.preventDefault(); navStep(e.key === 'ArrowLeft' ? -1 : 1)}
  else if (e.key === 'Escape' && sesNav && sesOnScreen()) {sesNav = null; render()}
  else if (e.key === 'Escape' && dayView) {if (doneAsk || moveAsk || selAsk) {doneAsk = moveAsk = selAsk = null} else if (selMode) exitSel(); else dayView = null; render()}
});
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset, num = parseFloat(el.value);
  if (d.done) {
    const it = L.findItem(S, d.done, TODAY); if (!it) return;
    if (el.checked) markWithUndo([[it, d.day]]); else L.unmarkDone(S, it); touch();
  }
  else if (d.real) {const sid = d.real.split('/')[0], s = S.subs[sid], v = Math.max(0, num || 0); if (v) s.real[d.real] = v; else delete s.real[d.real]; touch()}
  else if (d.target) {curSub().target = d.target; touch()}
  else if (el.dataset.pname && el.isConnected) {const p = (curSub().pruebas || []).find(x => x.id === el.dataset.pname), v = el.value.trim(); if (p && v) {p.nombre = v; touch()} else el.value = p ? p.nombre : ''}
  else if (el.id === 'f-nombre') {if (el.value.trim()) {curSub().nombre = el.value.trim(); touch()}}
});
document.addEventListener('click', e => {
  if ((pick && !e.target.closest('.dp')) || (menuOpen && !e.target.closest('.mn'))) {pick = null; menuOpen = null; render(); if (!e.target.closest('button')) return}
  if (e.target.dataset && e.target.dataset.modalbg === 'dv') {dayView = null; doneAsk = moveAsk = null; pick = null; exitSel(); render(); return}
  if (lpFired) {lpFired = false; return}
  if (selMode && dayView) {const row = e.target.closest('.dv-r[data-key]'); if (row && !row.classList.contains('done') && !e.target.closest('button,[data-dvdrag]')) {const k = row.dataset.key; if (sel.has(k)) sel.delete(k); else sel.add(k); render(); return}}
  if (dayPop && e.target.dataset && e.target.dataset.modalbg) {dayPop = null; slotEdit = null; render(); return}
  if (slotEdit && !e.target.closest('.slot-pop') && !e.target.closest('.slot')) {slotEdit = null; render(); return}
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.set !== undefined) {applySet(d.set, d.id, d.val, b); return}
  if (d.sesnav !== undefined) {sesNav = S.app.run && d.sesnav !== S.app.run.key ? d.sesnav : null; render(); return}
  if (d.dp !== undefined) {pick = pick === d.dp ? null : d.dp; pickMonth = null; render(); return}
  if (d.dpm) {const s = curSub(), m0 = pickMonth || (s && L.subEnd(S, s, TODAY) || TODAY).slice(0, 7), [y, m] = m0.split('-').map(Number); pickMonth = new Date(Date.UTC(y, m - 1 + +d.dpm, 1)).toISOString().slice(0, 7); render(); return}
  if (d.swf) {const [k, v] = d.swf.split('|'); if (k === 'sid') swF = {sid: v, k: '', p: '', b: ''}; else {swF[k] = v; if (k === 'k') swF.p = ''} render(); return}
  if (d.mn !== undefined) {menuOpen = menuOpen === d.mn ? null : d.mn; render(); return}
  if (d.slotstep) {const cur = parseHM(slotEdit.txt), x = getSlots(slotEdit.sk)[slotEdit.j], base = cur === null ? studyHours(S.app, x.ini, x.fin) : cur; slotEdit.txt = hm(Math.max(.25, Math.round((base + +d.slotstep) * 4) / 4)); const i = $('slotEditTxt'); if (i) i.value = slotEdit.txt; const p = $('slotPrev'); if (p) p.textContent = slotPreview(); return}
  if (d.slot === 'apply') {applySlotEdit(); return}
  if (d.slot === 'cancel') {slotEdit = null; render(); return}
  if (d.slot === 'del') {const sl = getSlots(slotEdit.sk).filter((_, k) => k !== slotEdit.j); setSlots(slotEdit.sk, sl); return}
  if (d.simple) {uiPref.simple = d.simple === 'on'; saveUi(); exitSel(); doneAsk = moveAsk = null; dayView = uiPref.simple ? TODAY : null; sp = S.app.run ? 'sesion' : 'dia'; scrollTo(0, 0); render(); return}
  if (d.sp) {sp = d.sp; if (d.day) spSum = d.day; spMore = false; showExtra = false; parar = false; if (sp === 'dia' && !dayView) dayView = TODAY; scrollTo(0, 0); render(); return}
  if (d.spgo !== undefined) {const k = +d.spgo; spGo(k === 0 ? TODAY : L.addDays(dayView || TODAY, k), k === 0 ? (dayView > TODAY ? -1 : 1) : k); return}
  if (d.spmore) {spMore = !spMore; render(); return}
  if (d.runbar) {if (uiPref.simple) {sp = 'sesion'; spMore = false} else view = 'sesion'; parar = false; scrollTo(0, 0); render(); return}
  if (d.undo) {undoDone(); return}
  if (d.dday) {if (uiPref.simple) spSum = d.dday; else {dPer = 'dia'; dRef = d.dday === TODAY ? null : d.dday} dataTipHide(); render(); return}
  if (d.dnav !== undefined) {const k = +d.dnav, st = dPer === 'semana' ? 7 : 1; dRef = k ? L.addDays(dRef || TODAY, k * st) : null; if (dRef && dRef > TODAY) dRef = null; dataTipHide(); render(); return}
  if (d.fs) {fsOn ? fsExit() : fsEnter(); return}
  if (d.dvopen) {const it = L.findItem(S, d.key, TODAY); if (it) markWithUndo([[it, dayView && dayView <= TODAY ? dayView : TODAY, d.dvopen === 'fin']]); doneAsk = null; commit(); return}
  if (d.sdone) {
    const [ssid, tid] = d.sdone.split('/'), ss = S.subs[ssid], tt = ss && ss.grupos.flatMap(g => g.tareas || []).find(x => x.id === tid);
    if (tt && tt.minDia) {const pseudo = {sid: ssid, key: d.sdone, name: tt.nombre, subName: ss.nombre}; if (ss.done[d.sdone]) delete ss.done[d.sdone]; else markWithUndo([[pseudo, TODAY]]); commit(); return}
    const it = L.findItem(S, d.sdone, TODAY); if (!it) return; if (it.done) {L.unmarkDone(S, it); touch()} else {markWithUndo([[it, TODAY]]); commit()} return}
  if (d.hechas) {hOpen.has(d.hechas) ? hOpen.delete(d.hechas) : hOpen.add(d.hechas); render(); return}
  if (d.toast) {clearTimeout(toastT); $('toast').hidden = true; $('toast').innerHTML = ''; return}
  if (d.notif) {
    if (d.notif === 'test') {showToast({title: 'Prueba de La Hoja', body: 'Así te avisará. Minimiza la app para ver la notificación del sistema.'}); setTimeout(() => fireAlert({kind: 'prueba', title: 'Prueba de La Hoja', body: 'Los avisos del sistema funcionan.'}), 4000); return}
    if (d.notif === 'off') {uiPref.notif = false; saveUi(); render(); return}
    Notification.requestPermission().then(p => {uiPref.notif = p === 'granted'; saveUi(); render()});
    return;
  }
  if (d.dayclose) {dayPop = null; slotEdit = null; render(); return}
  if (d.chnav !== undefined) {const k = +d.chnav; if (k === 0) {chartAnim = chartStart > TODAY ? 'from-l' : 'from-r'; chartStart = TODAY} else {chartStart = L.addDays(chartStart, k * chartN); chartAnim = k > 0 ? 'from-r' : 'from-l'} render(); return}
  if (d.dayview) {dayView = d.dayview; doneAsk = null; moveAsk = null; pick = null; exitSel(); render(); return}
  if (d.dvclose) {dayView = null; doneAsk = moveAsk = null; pick = null; exitSel(); render(); return}
  if (d.dvgo) {dayView = d.dvgo; doneAsk = moveAsk = null; pick = null; exitSel(); render(); return}
  if (d.dvselk) {if (sel.has(d.dvselk)) sel.delete(d.dvselk); else sel.add(d.dvselk); render(); return}
  if (d.dvsel) {const [sid, gid] = d.dvsel.split('|'), al = allocate(S, TODAY), ks = (al.plan[dayView] || []).filter(r => !r.done && r.it.sid === sid && (!gid || r.it.gid === gid)).map(r => r.it.key); const all = ks.every(k => sel.has(k)); ks.forEach(k => all ? sel.delete(k) : sel.add(k)); render(); return}
  if (d.dvbulk) {
    const a = d.dvbulk;
    if (a === 'enter') {selMode = true; doneAsk = moveAsk = null}
    else if (a === 'exit') exitSel();
    else if (a === 'all') {const al = allocate(S, TODAY); (al.plan[dayView] || []).filter(r => !r.done).forEach(r => sel.add(r.it.key))}
    else if (a === 'done') {selAsk = selAsk === 'done' ? null : 'done'; pick = null; pickMonth = TODAY.slice(0, 7)}
    else if (a === 'move') {selAsk = selAsk === 'move' ? null : 'move'; pick = null; pickMonth = dayView.slice(0, 7)}
    else if (a === 'unpin') {sel.forEach(k => L.pinTask(S, k, '')); exitSel(); touch(); return}
    render(); return;
  }
  if (d.dvcancel) {doneAsk = moveAsk = null; pick = null; render(); return}
  if (d.dvdone) {const it = L.findItem(S, d.dvdone, TODAY); if (it && it.done) {L.unmarkDone(S, it); touch()} else {doneAsk = doneAsk === d.dvdone ? null : d.dvdone; moveAsk = null; pick = null; pickMonth = TODAY.slice(0, 7); render()} return}
  if (d.dvmove) {moveAsk = moveAsk === d.dvmove ? null : d.dvmove; doneAsk = null; pick = null; pickMonth = dayView.slice(0, 7); render(); return}
  if (d.dvunpin) {L.pinTask(S, d.dvunpin, ''); moveAsk = null; touch(); return}
  if (d.dvslots) {dayPop = d.dvslots; dayView = null; render(); return}
  if (d.dvadd) {if (!S.app.days.some(y => y.d === d.dvadd)) S.app.days.push(makeDay(S.app, d.dvadd)); touch(); return}
  if (d.dayreset) {const i = S.app.days.findIndex(y => y.d === d.dayreset); if (i >= 0) S.app.days[i] = makeDay(S.app, d.dayreset); slotEdit = null; touch(); return}
  if (d.login) {store.login && store.login(); return}
  if (d.logout) {store.logout && store.logout(); return}
  if (d.arch) {showArch = !showArch; render(); return}
  if (d.planadd) {planAdd = d.planadd === '1'; formErr = ''; tDraft = {text: '', res: null, diffs: null}; render(); return}
  if (d.showdonet) {showDoneT = !showDoneT; render(); return}
  if (d.tcheck) {const s = curSub(); if (s) tCheck(s); render(); return}
  if (d.tapply) {const s = curSub(), r = tDraft.res; if (!s || !r || !r.ok) return; L.applyTareas(S, scope, r.grupos); tDraft = {text: '', res: null, diffs: null}; planAdd = false; commit(); return}
  if (d.newclass) {
    const k = known(); formErr = '';
    if (!k.nombre) {formErr = 'Escribe el nombre.'; render(); return}
    const e = L.emptySub(k.nombre, nType === 'trabajo' ? nFecha : '', nType === 'materia' ? '' : nType); e.id = k.id;
    if (S.subs[e.id] || L.matchSub(S, e.id)) {formErr = 'Ya hay una clase con ese nombre.'; render(); return}
    if (nType === 'trabajo') e.materia = nMat;
    if (k.pd && k.pd.cuat) e.cuat = k.pd.cuat;
    S.subs[e.id] = {...L.emptyProgress(), ...e}; S.app.order.push(e.id); scope = e.id; view = 'config'; nName = ''; nPend = ''; nFecha = ''; commit(); return
  }
  if (d.pedit !== undefined) {const a = document.activeElement; if (a && a.dataset && a.dataset.pname) a.dispatchEvent(new Event('change', {bubbles: true})); pEdit = d.pedit || null; render(); if (pEdit) {const i = document.querySelector('[data-pname="' + CSS.escape(pEdit) + '"]'); if (i) {i.focus(); i.setSelectionRange(i.value.length, i.value.length)}} return}
  if (d.view) {view = d.view; render()}
  else if (d.scope) {scope = d.scope; confirmDel = false; pick = null; showArch = false; pEdit = null; planAdd = false; updOpen = false; tTgt = ''; tDraft = {text: '', res: null, diffs: null}; if (view === 'sesion') view = 'config'; render()}
  else if (d.goadd) {scope = 'nueva'; render()}
  else if (d.sample) {draft.text = JSON.stringify(SAMPLE, null, 1); checkDraft(); scope = 'nueva'; render()}
  else if (d.check) {checkDraft(); render()}
  else if (d.nota) {
    const s = S.subs[d.sid]; if (!s) return;
    const el = document.getElementById('nota-' + d.sid + '-' + d.nota), v = el ? el.value.trim().replace(',', '.') : '';
    s.notasP = s.notasP || {};
    if (v === '') {if (d.keep) s.notasP[d.nota] = 'x'; else delete s.notasP[d.nota]}
    else if (isNaN(+v) || +v < 0 || +v > 10) {showToast({title: 'Nota no válida', body: 'Escribe un número de 0 a 10, como 6,5.'}); return}
    else s.notasP[d.nota] = +v;
    commit();
  }
  else if (d.asisok) {S.app.asis = S.app.asis || {}; (S.app.asis[d.asisok] = S.app.asis[d.asisok] || {})._ok = 1; commit()}
  else if (d.noentrega) {const s = curSub(); if (s && s.notasP) {delete s.notasP[d.noentrega]; commit()}}
  else if (d.nonota) {const s = S.subs[d.sid]; if (s) {s.notasP = s.notasP || {}; s.notasP[d.nonota] = 'x'; commit()}}
  else if (d.padd) {
    const s = curSub(), el = $('p-nom'), nm = el ? el.value.trim() : ''; if (!s || !nm) return;
    const hito = d.padd === 'hito', base = L.slug(nm) || 'prueba'; let id = base, i = 2; while (s.pruebas.some(p => p.id === id)) id = base + '-' + i++;
    s.pruebas.push({id, nombre: nm, tipo: hito ? 'hito' : 'final', semana: 0, fecha: '', bloques: [], partes: [], peso: hito ? 0 : 100, notaMin: null});
    if (!hito) {const all = s.pruebas.filter(p => !p.voluntario && p.tipo !== 'hito').map(p => p.id), c = s.caminos.find(x => x.id === 'todas'); if (c) c.pruebas = all; else if (!s.caminos.length && all.length > 1) {s.caminos = [{id: 'todas', nombre: 'Todas las pruebas', pruebas: all, nota: '', siNo: ''}]; s.camino = 'todas'}}
    pick = 'pFecha|' + id; commit();
  }
  else if (d.pdel) {
    const s = curSub(), x = d.pdel; if (!s) return;
    s.pruebas = s.pruebas.filter(p => p.id !== x); s.caminos.forEach(c => {c.pruebas = c.pruebas.filter(y => y !== x); if (c.siNo === x) c.siNo = ''});
    s.grupos.forEach(g => {if (g.prueba === x) delete g.prueba; (g.tareas || []).forEach(t => {if (t.prueba === x) delete t.prueba})});
    delete s.notasP[x]; delete s.fechas[x]; commit();
  }
  else if (d.merge !== undefined) {const pr = L.mergeProposal(S)[+d.merge]; if (pr) {backupNow('antes-de-unir'); L.mergeSubs(S, pr.keep, pr.ids, pr.nombre); showToast({title: 'Asignaturas unidas', body: pr.nombre + '. Se ha descargado una copia de tus datos de antes.'}); commit()}}
  else if (d.newproj) {
    const el = $('pj-nom'), nm = el ? el.value.trim() : ''; formErr = '';
    if (!nm) {formErr = 'Escribe el nombre del proyecto.'; render(); return}
    const e = L.emptySub(nm, '', 'proyecto'); if (S.subs[e.id]) {formErr = 'Ya hay uno con ese nombre.'; render(); return}
    S.subs[e.id] = {...L.emptyProgress(), ...e}; S.app.order.push(e.id); scope = e.id; view = 'config'; commit();
  }
  else if (d.copy) {const t = d.copy === 't', u = d.copy === 'u', u2 = d.copy === 'u2', box = t ? 'tpromptbox' : u ? 'upromptbox' : u2 ? 'u2promptbox' : 'promptbox', done = x => {$('copied').textContent = x}; if (navigator.clipboard) navigator.clipboard.writeText(t ? taskPrompt(curSub()) : u ? updAllPrompt(curSub()) : u2 ? updTasksPrompt(curSub()) : promptText()).then(() => done('Copiado'), () => {const r = document.createRange(); r.selectNodeContents($(box)); const s = getSelection(); s.removeAllRanges(); s.addRange(r); done('Seleccionado: cópialo con Ctrl+C')})}
  else if (d.export) {const t = JSON.stringify(L.exportSub(curSub()), null, 2); if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => {$('copied').textContent = 'Copiado'}, () => {draft.text = t; scope = 'nueva'; render()}); else {draft.text = t; scope = 'nueva'; render()}}
  else if (d.applySub) {
    const r = draft.res; if (!r || !r.ok) return;
    if (r.kind === 'cal') {L.applyCal(S, r.cal); scope = 'general'}
    else if (r.kind === 'tareas') {const sid = L.matchSub(S, r.sid); if (!sid) return; L.applyTareas(S, sid, r.grupos); scope = sid}
    else if (r.kind === 'ficha') {const ids = r.subs.map(x => L.applyFicha(S, x)); scope = ids.length === 1 ? ids[0] : 'general'}
    else {r.subs.forEach(x => L.applySub(S, x)); scope = r.subs.length === 1 ? r.subs[0].id : 'general'}
    view = 'config'; draft = {text: '', res: null, diffs: null}; commit();
  }
  else if (d.quick) {
    const lines = $('quick').value.split('\n').map(x => x.trim()).filter(Boolean); formErr = '';
    if (!lines.length) {formErr = 'Escribe al menos un nombre.'; render(); return}
    for (const l of lines) {const [n, f] = l.split(';').map(x => x.trim()); const e = L.emptySub(n, f); if (e.id && !S.subs[e.id]) {S.subs[e.id] = {...L.emptyProgress(), ...e}; S.app.order.push(e.id)} else if (e.id && L.isDate(f)) {const s = S.subs[e.id], p = s.pruebas.find(x => x.id === 'examen'); if (p) p.fecha = f; else s.pruebas.push({id: 'examen', nombre: 'Fecha límite', tipo: 'final', semana: 0, fecha: f, bloques: [], partes: [], peso: 100, notaMin: null})}}
    scope = 'general'; view = 'config'; commit();
  }
  else if (d.addman !== undefined) {
    const sid = d.addman || ma.sid, nom = ma.nom.trim();
    if (!sid || !nom || !(ma.min > 0)) {formErr = 'Pon nombre y minutos aproximados.'; render(); return}
    const day = d.day && d.day >= TODAY ? d.day : '', dia = ma.tipo === 'dia';
    formErr = ''; const tg = planAdd && sid === scope && S.subs[sid] ? tgtInfo(S.subs[sid]) : {kind: 'all'}, ln = tg.kind === 'p' ? {prueba: tg.id} : tg.kind === 't' ? {tema: tg.id} : {}; const k = L.addManual(S, sid, dia ? {nombre: nom, minDia: ma.min, prio: ma.pri, desde: day, ...ln} : {nombre: nom, min: ma.min, prio: ma.pri, ...ln}, Date.now());
    if (day && !dia) {if (!S.app.days.some(y => y.d === day)) S.app.days.push(makeDay(S.app, day)); L.pinTask(S, k, day)}
    ma.nom = ''; dvAdd = false; commit(); showToast({title: 'Tarea añadida', body: nom});
  }
  else if (d.dvaddtask !== undefined) {dvAdd = d.dvaddtask === '1'; formErr = ''; doneAsk = moveAsk = null; render()}
  else if (d.delman) {L.removeManual(S, d.delman); commit()}
  else if (d.showextra) {showExtra = !showExtra; formErr = ''; render()}
  else if (d.extra) {
    const nom = ex.nom.trim();
    if (!nom || !ex.sid) {formErr = 'Escribe qué vas a hacer.'; render(); return}
    formErr = ''; if (ex.tipo === 'dia') L.startOpen(S, ex.sid, nom, ex.min, Date.now()); else L.startExtra(S, ex.sid, nom, Date.now()); ex.nom = ''; showExtra = false; commit(); wake();
  }
  else if (d.applysched) {S.app.days = S.app.days.map(x => {if (x.d < TODAY) return x; const n = makeDay(S.app, x.d); return n.slots ? n : x}); commit()}
  else if (d.update) {updOpen = d.update === '1'; uKeep = true; uDraft = {text: '', res: null, prev: null}; render(); if (updOpen) {const c = document.querySelector('.card.upd'); if (c) c.scrollIntoView({behavior: 'smooth', block: 'start'})}}
  else if (d.ucheck) {uCheck(); render()}
  else if (d.uapply) {const r = uDraft.res; if (!r || !r.ok) return; uApply(S, r, uKeep); updOpen = false; uDraft = {text: '', res: null, prev: null}; showToast({title: 'Actualizada', body: 'Lo que ya habías hecho sigue ahí.'}); commit()}
  else if (d.del === '1') {confirmDel = true; render()}
  else if (d.del === '0') {confirmDel = false; render()}
  else if (d.del === '2') {const id = scope; delete S.subs[id]; S.app.order = S.app.order.filter(x => x !== id); if (S.app.run && S.app.run.sid === id) S.app.run = null; scope = 'general'; confirmDel = false; commit()}
  else if (d.act) {
    const now = Date.now(); sesNav = null;
    if (d.act === 'go') {if (!S.app.run) {L.startDay(S, TODAY, now); wake()} view = 'sesion'; sp = 'sesion'; spMore = false}
    else if (SES_DONE[d.act]) {
      /* Acabar, dejar o saltar la tarea, con aviso para deshacer. */
      const it = runItem(), snap = sesSnap(), base = S.app.run && (S.app.run.phase === 'break' ? S.app.run.back : S.app.run.phase);
      if (d.act === 'next') L.nextStep(S, now); else if (d.act === 'finopen') L.finishOpen(S, now); else L.leaveTask(S, now, d.act);
      if (it && base === 'do') {undoSnap = snap; showToast({title: d.act === 'next' && it.open ? 'Hecha por hoy' : SES_DONE[d.act], body: it.subName + ' · ' + it.name, undo: true})}
      wake();
    }
    else if (d.act === 'break') L.goBreak(S, now);
    else if (d.act === 'resume') {L.resumeWork(S, now); wake()}
    else if (d.act === 'end') {const day = S.app.run && S.app.run.day; L.endDay(S, now); parar = false; sp = 'resumen'; spSum = day || TODAY}
    else if (d.act === 'parar') parar = true;
    else if (d.act === 'noparar') parar = false;
    else if (d.act === 'pause') {L.goPause(S, now); parar = false}
    else if (d.act === 'unpause') {L.unpause(S, now); wake()}
    else if (d.act === 'carry') L.carryOver(S, TODAY, now);
    else if (d.act === 'discard') {L.discardRun(S); sp = 'resumen'; spSum = TODAY}
    else if (d.act === 'minus5') L.trimRun(S, 5, now);
    commit();
  }
  else if (d.cal) {
    hideTip();
    if (tipSuppress) {tipSuppress = false; return}
    const day = d.cal;
    if (calLast === day && calTimer) {
      clearTimeout(calTimer); calTimer = null; calLast = null;
      if (!S.app.days.some(x => x.d === day)) S.app.days.push(makeDay(S.app, day));
      dayPop = day; slotEdit = null; touch(); return;
    }
    clearTimeout(calTimer); calLast = day;
    calTimer = setTimeout(() => {calTimer = null; calLast = null; const i = S.app.days.findIndex(x => x.d === day); if (i >= 0) S.app.days.splice(i, 1); else S.app.days.push(makeDay(S.app, day)); touch()}, 260);
  }
  else if (d.rm) {S.app.days = S.app.days.filter(x => x.d !== d.rm); if (dayPop === d.rm) {dayPop = null; slotEdit = null} touch()}
  else if (d.month) {const [y, m] = month.split('-').map(Number); month = new Date(Date.UTC(y, m - 1 + +d.month, 1)).toISOString().slice(0, 7); render()}
  else if (d.exp) {const k = scope + d.exp; if (expanded.has(k)) expanded.delete(k); else expanded.add(k); render()}
  else if (d.subup) {const o = [...S.app.order], i = o.indexOf(d.subup), j = i + +d.d; if (j >= 0 && j < o.length) {[o[i], o[j]] = [o[j], o[i]]; S.app.order = o; touch()}}
  else if (d.gmv) {const l = curSub().grupos, i = l.findIndex(g => g.id === d.gmv), j = i + +d.d; if (j >= 0 && j < l.length) {[l[i], l[j]] = [l[j], l[i]]; touch()}}
  else if (d.prop) {undo = S.app.days.map(x => ({...x})); S.app.days = props[d.prop].days.map(x => ({...x})); touch()}
  else if (d.undo && undo) {S.app.days = undo; undo = null; touch()}
});
bindSlots({get: getSlots, set: setSlots, edit: openSlotEdit});
bindInfo();
/* Calendario de «Tus días»: un clic añade o quita el día (con una breve espera por si llega
   el segundo clic), doble clic abre sus franjas y dejar el cursor encima muestra su ficha. */
let calTimer = null, calLast = null, tipTimer = null, tipSuppress = false;
const tip = document.createElement('div');
tip.className = 'daytip'; tip.hidden = true; tip.setAttribute('role', 'tooltip');
document.body.appendChild(tip);
function showTip(cell) {
  if (!cell.isConnected) return;
  tip.innerHTML = dayTipHTML(cell.dataset.cal); tip.dataset.for = cell.dataset.cal; tip.hidden = false;
  const r = cell.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  const x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  let y = r.bottom + 8; if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 8);
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
function hideTip() {clearTimeout(tipTimer); tip.hidden = true; tip.dataset.for = ''}
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const c = e.target.closest('.cd[data-cal]');
  if (!c || (!tip.hidden && tip.dataset.for === c.dataset.cal)) return;
  clearTimeout(tipTimer); tipTimer = setTimeout(() => showTip(c), 450);
});
document.addEventListener('pointerout', e => {
  if (e.pointerType !== 'mouse') return;
  const c = e.target.closest('.cd[data-cal]');
  if (c && !c.contains(e.relatedTarget)) hideTip();
});
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') return;
  const c = e.target.closest('.cd[data-cal]');
  if (!c) {if (!tip.hidden) hideTip(); return}
  clearTimeout(tipTimer); tipTimer = setTimeout(() => {showTip(c); tipSuppress = true}, 450);
});
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, e => {if (e.pointerType !== 'mouse') clearTimeout(tipTimer)}));
addEventListener('scroll', () => {if (!tip.hidden && !tipSuppress) hideTip()}, {passive: true});
document.addEventListener('contextmenu', e => {if (e.target.closest('.cd[data-cal]')) e.preventDefault()});
/* Ventana del día: arrastrar los puntos de una tarea cambia su orden dentro del día.
   La tarea sigue al cursor (o al dedo) y una sombra marca el hueco donde caerá. */
let dvDrag = null;
document.addEventListener('pointerdown', e => {
  const h = e.target.closest('[data-dvdrag]'); if (!h) return;
  const li = h.closest('.dv-r'), ul = li && li.closest('.dv-list'); if (!li || !ul) return;
  e.preventDefault(); clearTimeout(lpTimer);
  /* Si la tarea está seleccionada junto a otras, se arrastran todas como un bloque. */
  const group = selMode && sel.has(li.dataset.key) && sel.size > 1 ? [...ul.querySelectorAll('.dv-r')].filter(x => sel.has(x.dataset.key)) : [li];
  const r = li.getBoundingClientRect(), ph = document.createElement('li');
  ph.className = 'dv-ph'; ph.style.height = r.height + 'px';
  ul.insertBefore(ph, li);
  group.forEach(x => {if (x !== li) x.style.display = 'none'});
  Object.assign(li.style, {position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', zIndex: 80, pointerEvents: 'none'});
  li.classList.add('dragging');
  if (group.length > 1) li.setAttribute('data-count', '+' + (group.length - 1));
  dvDrag = {li, ul, ph, group, id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top, y: e.clientY, x: e.clientX, start: [...ul.querySelectorAll('.dv-r')].map(x => x.dataset.key), box: ul.closest('.modal'), raf: 0};
  try {h.setPointerCapture(e.pointerId)} catch (_) {}
  const scroll = () => {
    const g = dvDrag; if (!g) return;
    const b = g.box ? g.box.getBoundingClientRect() : {top: 0, bottom: innerHeight}, edge = 56, by = v => g.box ? (g.box.scrollTop += v) : scrollBy(0, v);
    if (g.y < b.top + edge) by(-Math.ceil((b.top + edge - g.y) / 6));
    else if (g.y > b.bottom - edge) by(Math.ceil((g.y - b.bottom + edge) / 6));
    placeDv(g); g.raf = requestAnimationFrame(scroll);
  };
  dvDrag.raf = requestAnimationFrame(scroll);
});
function placeDv(g) {
  const sibs = [...g.ul.querySelectorAll('.dv-r')].filter(x => !g.group.includes(x));
  const after = sibs.find(x => {const r = x.getBoundingClientRect(); return g.y < r.top + r.height / 2});
  if (after) {if (g.ph.nextElementSibling !== after) g.ul.insertBefore(g.ph, after)}
  else {const last = sibs[sibs.length - 1]; if (last && last.nextElementSibling !== g.ph) last.after(g.ph)}
}
document.addEventListener('pointermove', e => {
  const g = dvDrag; if (!g || g.id !== e.pointerId) return;
  g.x = e.clientX; g.y = e.clientY;
  g.li.style.left = (e.clientX - g.dx) + 'px'; g.li.style.top = (e.clientY - g.dy) + 'px';
  placeDv(g);
});
/* Mantener pulsada una tarea entra en modo selección con esa tarea elegida. */
let lpTimer = null, lpFired = false, lpAt = null;
document.addEventListener('pointerdown', e => {
  const row = dayView && e.target.closest('.dv-r[data-key]');
  if (!row || row.classList.contains('done') || e.target.closest('button,[data-dvdrag]')) return;
  lpAt = {x: e.clientX, y: e.clientY, k: row.dataset.key};
  clearTimeout(lpTimer);
  lpTimer = setTimeout(() => {
    lpFired = true; doneAsk = moveAsk = null;
    if (!selMode) {selMode = true; sel.clear()}
    sel.add(lpAt.k);
    try {navigator.vibrate && navigator.vibrate(12)} catch (_) {}
    render();
  }, 480);
});
document.addEventListener('pointermove', e => {if (lpAt && Math.hypot(e.clientX - lpAt.x, e.clientY - lpAt.y) > 8) clearTimeout(lpTimer)});
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => {clearTimeout(lpTimer); setTimeout(() => {lpFired = false}, 60)}));
document.addEventListener('contextmenu', e => {if (e.target.closest('.dv-r')) e.preventDefault()});
const dvEnd = e => {
  const g = dvDrag; if (!g || g.id !== e.pointerId) return;
  dvDrag = null; cancelAnimationFrame(g.raf);
  g.group.forEach(x => g.ul.insertBefore(x, g.ph)); g.ph.remove();
  g.li.classList.remove('dragging'); g.group.forEach(x => x.removeAttribute('style')); g.li.removeAttribute('data-count');
  const keys = [...g.ul.querySelectorAll('.dv-r')].map(x => x.dataset.key);
  if (keys.join('|') === g.start.join('|')) return;
  L.setDayOrder(S, g.ul.dataset.dvday, keys); touch();
};
document.addEventListener('pointerup', dvEnd);
document.addEventListener('pointercancel', dvEnd);
/* Sesión: los botones de control salen al pasar el ratón. La fila más cerca del ratón crece y
   la otra se encoge y se aclara (variables --sa/--oa y --sb/--ob en .ctl). */
const ctlShown = c => [...c.children].every(x => +getComputedStyle(x).opacity > .99);
document.addEventListener('mousemove', e => {
  const c = e.target.closest && e.target.closest('[data-ctl]'); if (!c) return;
  if (c.ctlFull === undefined) c.ctlFull = ctlShown(c); // pintada de nuevo con el ratón encima
  const a = c.querySelector('.actions'), b = c.querySelector('.flex-acts'); if (!a || !b) return;
  const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(), ca = ra.top + ra.height / 2, cb = rb.top + rb.height / 2;
  const t = Math.min(1, Math.max(0, (e.clientY - ca) / (cb - ca))), set = (k, v) => c.style.setProperty(k, v.toFixed(3));
  set('--sa', 1.06 - .18 * t); set('--oa', 1 - .5 * t); set('--sb', .88 + .22 * t); set('--ob', .5 + .5 * t);
});
document.addEventListener('mouseout', e => {
  const c = e.target.closest && e.target.closest('[data-ctl]'); if (!c || c.contains(e.relatedTarget)) return;
  ['--sa', '--oa', '--sb', '--ob'].forEach(k => c.style.removeProperty(k));
  /* Si los botones no habían acabado de salir, se esconden ya, sin los 2,5 s de espera. Aquí no
     se puede leer el estilo: forzaría a calcularlo sin :hover y la espera empezaría igual. */
  c.classList.toggle('rapido', !c.ctlFull);
});
document.addEventListener('mouseover', e => {
  const c = e.target.closest && e.target.closest('[data-ctl]'); if (!c || c.contains(e.relatedTarget)) return;
  c.ctlFull = ctlShown(c); c.classList.remove('rapido');
});
document.addEventListener('transitionend', e => {
  const c = e.target.parentElement; if (e.propertyName !== 'opacity' || !c || !c.matches('[data-ctl]')) return;
  c.ctlFull = c.matches(':hover') && ctlShown(c);
});
/* Versión simplificada: deslizar a izquierda o derecha cambia de día. En la sesión (las dos
   versiones), pasa a la tarea anterior o siguiente. */
let swipe = null;
const sesOnScreen = () => !!S.app.run && (uiPref.simple ? sp === 'sesion' : view === 'sesion');
document.addEventListener('touchstart', e => {
  if (e.touches.length === 1 && navNow && sesOnScreen() && e.target.closest('[data-sesswipe]')) {const t = e.touches[0]; swipe = {x: t.clientX, y: t.clientY, t: Date.now(), ses: true}; return}
  if (!uiPref.simple || sp !== 'dia' || dvDrag || selMode || e.touches.length !== 1 || !e.target.closest('[data-swipe]')) {swipe = null; return}
  const t = e.touches[0]; swipe = {x: t.clientX, y: t.clientY, t: Date.now()};
}, {passive: true});
document.addEventListener('touchend', e => {
  const g = swipe; swipe = null; if (!g || dvDrag) return;
  const t = e.changedTouches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
  if (Math.abs(dx) > 70 && Math.abs(dy) < 50 && Date.now() - g.t < 700 && g.ses) navStep(dx < 0 ? 1 : -1);
  else if (Math.abs(dx) > 70 && Math.abs(dy) < 50 && Date.now() - g.t < 700) spGo(L.addDays(dayView || TODAY, dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
}, {passive: true});
setInterval(tick, 500);
/* Ordenar asignaturas arrastrándolas en la columna de la izquierda. */
let sDrag = null;
document.addEventListener('dragstart', e => {const b = e.target.closest && e.target.closest('[data-sdrag]'); if (!b) return; sDrag = b.dataset.sdrag; e.dataTransfer.effectAllowed = 'move'; try {e.dataTransfer.setData('text/plain', sDrag)} catch (x) {} b.classList.add('drag')});
document.addEventListener('dragover', e => {
  const b = sDrag && e.target.closest && e.target.closest('[data-sdrag]'); if (!b) return;
  e.preventDefault(); const r = b.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
  document.querySelectorAll('.sn-i.over-a,.sn-i.over-b').forEach(x => x.classList.remove('over-a', 'over-b'));
  if (b.dataset.sdrag !== sDrag) b.classList.add(after ? 'over-b' : 'over-a');
});
document.addEventListener('drop', e => {
  const b = sDrag && e.target.closest && e.target.closest('[data-sdrag]'); if (!b) return;
  e.preventDefault(); const t = b.dataset.sdrag, after = b.classList.contains('over-b');
  if (t !== sDrag) {const o = S.app.order.filter(x => x !== sDrag), i = o.indexOf(t); o.splice(after ? i + 1 : i, 0, sDrag); S.app.order = o; sDrag = null; commit(); return}
  sDrag = null; render();
});
document.addEventListener('dragend', () => {if (sDrag) {sDrag = null; render()}});
document.addEventListener('visibilitychange', () => {if (!document.hidden) {tick(); wake()}});

/* ---------- Arranque ---------- */
function loadState(o) {
  const n = L.newState();
  const subs = (o && o.subs) || {}; for (const k of Object.keys(subs)) L.migrateSub(subs[k]);
  return {app: L.migrateApp({...n.app, ...(o && o.app)}), subs, log: (o && o.log) || {}};
}
export async function start() {
  render(); setStatus('Conectando…');
  store = await openStore({onError: () => setStatus('No se ha podido subir un cambio a la nube. Sigue guardado en este dispositivo.')});
  if (!store.db) {
    const l = lsGet(); if (l && l.app) S = loadState(l);
    if (S.app.run) {view = 'sesion'; sp = 'sesion'}
    render(); setStatus(store.warn || (store.needLogin ? 'Sin entrar: se guarda solo en este navegador.' : 'Se guarda solo en este navegador.')); return;
  }
  db = store.db; let first = true;
  const slow = setTimeout(() => setStatus('Aún no llega lo guardado. Puede estar desactualizado.'), 10000);
  const apply = () => {if (first && S.app.run) {view = 'sesion'; sp = 'sesion'} render()};
  const busy = m => dirty || saving || m.hasPendingWrites;
  db.doc('app/estado').onSnapshot(s => {
    if (!s.metadata.fromCache) {clearTimeout(slow); if (/^(Conectando|Aún)/.test($('status').textContent)) setStatus(store.kind === 'firebase' ? 'Sincronizado.' : 'Guardado.')}
    if (busy(s.metadata) || !s.exists) return;
    const d = JSON.parse(JSON.stringify(s.data())); saved['app/estado'] = JSON.stringify(d); S.app = L.migrateApp({...L.newState().app, ...d}); apply(); first = false;
  }, () => {clearTimeout(slow); setStatus('No se puede leer lo guardado ahora mismo.')});
  db.collection('asig').onSnapshot(q => {
    if (busy(q.metadata)) return;
    const n = {}; q.docs.forEach(x => {const d = JSON.parse(JSON.stringify(x.data())); saved['asig/' + x.id] = JSON.stringify(d); n[x.id] = L.migrateSub(d)}); S.subs = n; render();
  }, () => {});
  db.collection('log').onSnapshot(q => {
    if (busy(q.metadata)) return;
    const n = {}; q.docs.forEach(x => {const d = JSON.parse(JSON.stringify(x.data())); n[x.id] = d.segs || []; saved['log/' + x.id] = JSON.stringify({segs: n[x.id]})}); S.log = n; render();
  }, () => {});
}
