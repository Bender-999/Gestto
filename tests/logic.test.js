/* Pruebas de la lógica. Ejecuta: npm test (o node --test) */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import {SAMPLE} from '../js/sample.js';

const app = (o = {}) => ({...L.newState().app, brkH: 10, ...o});

test('studyHours descuenta el descanso por hora y redondea a cuartos', () => {
  assert.equal(L.studyHours(app(), '15:00', '20:30'), 4.75);
  assert.equal(L.studyHours(app({brkH: 0}), '16:00', '21:00'), 5);
  assert.equal(L.studyHours(app(), '21:00', '16:00'), 0);
});

test('migrateApp pasa el horario de una franja a varias', () => {
  const a = L.migrateApp(app({
    sched: {0: {on: true, ini: '15:00', fin: '20:30'}, 5: {on: false, ini: '10:00', fin: '14:00'}},
    days: [{d: '2026-11-13', h: 4.25, ini: '16:00', fin: '21:00', auto: true}, {d: '2026-11-14', h: 8}]
  }));
  assert.equal(a.v, 5);
  assert.deepEqual(a.dord, {});
  assert.deepEqual(a.sched[0], {slots: [{ini: '15:00', fin: '20:30'}]});
  assert.deepEqual(a.sched[5], {slots: []});
  assert.deepEqual(a.days[0].slots, [{ini: '16:00', fin: '21:00'}]);
  assert.equal(a.days[0].ini, undefined);
  assert.equal(a.days[1].slots, undefined);
  assert.deepEqual(L.migrateApp(a), a, 'migrar dos veces no cambia nada');
});

test('cleanSlots ordena y une franjas que se solapan', () => {
  assert.deepEqual(L.cleanSlots([{ini: '18:00', fin: '20:00'}, {ini: '09:00', fin: '11:00'}, {ini: '19:00', fin: '21:00'}]),
    [{ini: '09:00', fin: '11:00'}, {ini: '18:00', fin: '21:00'}]);
});

test('makeDay copia las franjas del día de la semana y suma sus horas', () => {
  const a = app({sched: {0: {slots: [{ini: '09:00', fin: '12:30'}, {ini: '16:00', fin: '20:40'}]}}});
  const d = L.makeDay(a, '2026-11-16'); // lunes
  assert.equal(d.slots.length, 2);
  assert.equal(d.h, L.studyHours(a, '09:00', '12:30') + L.studyHours(a, '16:00', '20:40'));
  const free = L.makeDay(a, '2026-11-17'); // martes sin franjas
  assert.equal(free.slots, undefined);
  assert.equal(free.h, Math.min(a.defH, a.maxH));
});

test('withHours estira o recorta la última franja', () => {
  const a = app(), d = {d: '2026-11-16', h: 4.75, slots: [{ini: '15:00', fin: '20:30'}], auto: true};
  assert.deepEqual(L.withHours(a, d, 6).slots, [{ini: '15:00', fin: '22:00'}]);
  assert.equal(L.withHours(a, d, 3).h, 3);
  const two = {d: '2026-11-16', h: 0, slots: [{ini: '10:00', fin: '11:00'}, {ini: '17:00', fin: '18:00'}]};
  const r = L.withHours(a, two, 0.25);
  assert.equal(r.slots.length, 1, 'si sobra una franja entera, se quita');
});

test('dayBlocks salta el hueco entre franjas', () => {
  const a = app({brkH: 0});
  const day = {d: '2026-11-16', h: 4, slots: [{ini: '09:00', fin: '11:00'}, {ini: '16:00', fin: '18:00'}]};
  const it = sid => ({sid, subName: sid});
  const b = L.dayBlocks(a, day, [{it: it('a'), m: 90}, {it: it('b'), m: 90}]);
  assert.equal(L.toTime(b[0].ini), '09:00');
  assert.equal(L.toTime(b[1].ini), '10:30');
  assert.equal(L.toTime(b[1].fin), '17:00', '30 min antes de las 11 y 60 desde las 16');
});

test('el ejemplo de Estructuras se lee y se reparte en los días', () => {
  const r = L.parseText(JSON.stringify(SAMPLE));
  assert.ok(r.ok);
  const S = L.newState();
  r.subs.forEach(s => L.applySub(S, s));
  S.app.days = ['2026-11-16', '2026-11-17', '2026-11-18'].map(d => ({d, h: 4}));
  const al = L.allocate(S, '2026-11-16');
  const planned = Object.values(al.plan).flat().reduce((a, x) => a + x.m, 0);
  assert.ok(planned > 11 * 60 && planned <= 12 * 60, 'llena casi todas las 12 h (los restos de menos de 15 min quedan libres)');
  assert.ok(al.lost.length > 0, 'lo que no cabe queda fuera');
});

test('una tarea fijada a un día va a ese día y el resto se recoloca', () => {
  const S = L.newState();
  L.parseText(JSON.stringify(SAMPLE)).subs.forEach(s => L.applySub(S, s));
  const days = ['2026-11-16', '2026-11-17', '2026-11-18'];
  S.app.days = days.map(d => ({d, h: 2}));
  const before = L.allocate(S, '2026-11-16');
  const first = before.plan['2026-11-16'][0].it.key;
  assert.ok(before.plan['2026-11-16'].some(r => r.it.key === first));
  L.pinTask(S, first, '2026-11-18');
  const after = L.allocate(S, '2026-11-16');
  assert.ok(!after.plan['2026-11-16'].some(r => r.it.key === first), 'ya no está el lunes');
  const row = after.plan['2026-11-18'].find(r => r.it.key === first);
  assert.ok(row && row.it.pinned === '2026-11-18', 'está fijada el miércoles');
  L.pinTask(S, first, '');
  assert.equal(S.subs[first.split('/')[0]].pin[first], undefined);
});

test('una fijación a un día pasado se ignora', () => {
  const S = L.newState();
  L.parseText(JSON.stringify(SAMPLE)).subs.forEach(s => L.applySub(S, s));
  S.app.days = ['2026-11-15', '2026-11-16'].map(d => ({d, h: 2}));
  const key = L.allocate(S, '2026-11-16').plan['2026-11-16'][0].it.key;
  L.pinTask(S, key, '2026-11-15');
  assert.ok(L.allocate(S, '2026-11-16').plan['2026-11-16'].some(r => r.it.key === key));
});

test('el orden puesto a mano en un día se respeta', () => {
  const S = L.newState();
  L.parseText(JSON.stringify(SAMPLE)).subs.forEach(s => L.applySub(S, s));
  S.app.days = [{d: '2026-11-16', h: 3}];
  const keys = L.allocate(S, '2026-11-16').plan['2026-11-16'].map(r => r.it.key);
  assert.ok(keys.length >= 3);
  const nuevo = [keys[2], keys[0], keys[1], ...keys.slice(3)];
  L.setDayOrder(S, '2026-11-16', nuevo);
  assert.deepEqual(L.allocate(S, '2026-11-16').plan['2026-11-16'].map(r => r.it.key), nuevo);
});

test('reimportar una asignatura conserva las fijaciones', () => {
  const S = L.newState(), sub = L.parseText(JSON.stringify(SAMPLE)).subs[0];
  L.applySub(S, sub);
  L.pinTask(S, 'estructuras/tor1', '2026-11-20');
  L.applySub(S, L.parseText(JSON.stringify(SAMPLE)).subs[0]);
  assert.equal(S.subs.estructuras.pin['estructuras/tor1'], '2026-11-20');
});

test('dayStats resume el día: estudio, descansos, bloque más largo y tareas', () => {
  const S = L.newState();
  L.parseText(JSON.stringify(SAMPLE)).subs.forEach(s => L.applySub(S, s));
  const d = '2026-11-16', t0 = Date.UTC(2026, 10, 16, 15), min = 60000;
  S.app.days = [{d, h: 4}];
  S.log['2026-11'] = [
    {a: 'estructuras', d, k: 'estructuras/tor1', s: t0, e: t0 + 12 * min, t: 'd'},
    {a: 'estructuras', d, k: 'estructuras/tor1', s: t0 + 12 * min, e: t0 + 15 * min, t: 'r'},
    {a: 'estructuras', d, k: 'estructuras/tor1', s: t0 + 15 * min, e: t0 + 20 * min, t: 'b'},
    {a: 'estructuras', d, k: 'estructuras/tor2', s: t0 + 20 * min, e: t0 + 45 * min, t: 'd'},
    {a: 'estructuras', d, k: 'estructuras/tor2', s: t0 + 45 * min, e: t0 + 50 * min, t: 'p'}
  ];
  S.subs.estructuras.done['estructuras/tor1'] = d;
  const o = L.dayStats(S, d, t0 + 60 * min);
  assert.equal(o.plan, 240);
  assert.equal(Math.round(o.study), 40);
  assert.equal(Math.round(o.brk), 5);
  assert.equal(o.nBreaks, 1);
  assert.equal(Math.round(o.paus), 5);
  assert.equal(Math.round(o.maxStint), 25);
  assert.equal(Math.round(o.bySub.estructuras), 40);
  assert.equal(o.tasks.length, 1);
  assert.equal(Math.round(o.tasks[0].real), 15);
  assert.equal(o.tasks[0].est, 10);
});

test('alerts: descanso a los 50 min seguidos, fin de tarea y fin del descanso', () => {
  const S = L.newState();
  L.parseText(JSON.stringify(SAMPLE)).subs.forEach(s => L.applySub(S, s));
  const d = '2026-11-16', t0 = Date.UTC(2026, 10, 16, 15), min = 60000;
  S.app.days = [{d, h: 4}];
  L.startDay(S, d, t0);
  const r = S.app.run, it = L.findItem(S, r.key, d);
  let a = L.alerts(S);
  assert.equal(a.find(x => x.kind === 'brk').at, t0 + 50 * min);
  assert.equal(a.find(x => x.kind === 'tarea').at, t0 + it.m * min);
  assert.deepEqual(L.alerts(S), a, 'no depende de la hora');
  // 5 min estudiando y se retoma: el descanso cuenta desde el principio y el fin de tarea resta lo hecho.
  S.log['2026-11'] = [{a: r.sid, d, k: r.key, s: t0, e: t0 + 5 * min, t: 'd'}];
  r.since = t0 + 5 * min;
  a = L.alerts(S);
  assert.equal(a.find(x => x.kind === 'brk').at, t0 + 50 * min);
  assert.equal(a.find(x => x.kind === 'tarea').at, t0 + it.m * min);
  // Descanso: avisa a los 10 min.
  L.goBreak(S, t0 + 40 * min);
  a = L.alerts(S);
  assert.equal(a.length, 1);
  assert.equal(a[0].kind, 'fin');
  assert.equal(a[0].at, t0 + 50 * min);
  // Tras el descanso, el contador de 50 min vuelve a empezar.
  L.resumeWork(S, t0 + 48 * min);
  assert.equal(L.alerts(S).find(x => x.kind === 'brk').at, t0 + 98 * min);
  // La tarea (10 min) ya va pasada: como en el plan, le quedan 15 min desde aquí.
  assert.equal(L.alerts(S).find(x => x.kind === 'tarea').at, t0 + 63 * min);
  // En pausa no hay avisos; una pausa larga cuenta como descanso.
  L.goPause(S, t0 + 60 * min);
  assert.deepEqual(L.alerts(S), []);
  L.unpause(S, t0 + 75 * min);
  assert.equal(L.alerts(S).find(x => x.kind === 'brk').at, t0 + 125 * min);
  assert.deepEqual(L.alerts({app: {run: null}, subs: {}, log: {}}), []);
});

test('tarea abierta: un rato cada día hasta acabarla', () => {
  const S = L.newState();
  L.parseText(JSON.stringify(SAMPLE)).subs.forEach(s => L.applySub(S, s));
  const sid = S.app.order[0], d1 = '2026-11-16', d2 = '2026-11-17', d3 = '2026-11-18', t0 = Date.UTC(2026, 10, 16, 15), min = 60000;
  S.app.days = [{d: d1, h: 4}, {d: d2, h: 4}, {d: d3, h: 4}];
  const k = L.addManual(S, sid, {nombre: 'Leer el libro', minDia: 30, desde: d1}, t0);
  let its = L.buildItems(S, d1).filter(i => i.taskKey === k);
  assert.deepEqual(its.map(i => i.key), [k + '@' + d1, k + '@' + d2, k + '@' + d3]);
  assert.ok(its.every(i => i.open && i.m === 30));
  const al = L.allocate(S, d1);
  assert.ok(al.plan[d1].some(r => r.it.key === k + '@' + d1), 'entra el primer día');
  assert.ok(al.plan[d2].some(r => r.it.key === k + '@' + d2), 'y el segundo');
  // Sesión: «Por hoy» marca solo el día; sigue al día siguiente.
  S.app.run = {day: d1, phase: 'do', key: k + '@' + d1, sid, since: t0, back: null};
  L.nextStep(S, t0 + 40 * min);
  assert.equal(S.subs[sid].done[k + '@' + d1], d1);
  assert.ok(!S.subs[sid].done[k]);
  assert.equal(L.buildItems(S, d2).filter(i => i.taskKey === k && !i.done).length, 2);
  // «Acabada» la cierra: no sale más días.
  S.app.run = {day: d2, phase: 'do', key: k + '@' + d2, sid, since: t0 + 24 * 60 * min, back: null};
  L.finishOpen(S, t0 + 24 * 60 * min + 20 * min);
  assert.equal(S.subs[sid].done[k], d2);
  assert.equal(L.buildItems(S, d2).filter(i => i.taskKey === k).length, 0);
  // Desmarcarla la reabre.
  L.unmarkDone(S, {sid, key: k + '@' + d2, taskKey: k, open: true});
  assert.ok(!S.subs[sid].done[k]);
  // Desde el texto de la IA.
  const r = L.parseText(JSON.stringify({formato: 'hoja-carga/1', asignatura: {nombre: 'TFG', grupos: [{id: 'g', nombre: 'Memoria', tareas: [{id: 'escribir', nombre: 'Escribir', minutos_por_dia: 45, desde: '2026-11-20'}]}]}}));
  assert.ok(r.ok, JSON.stringify(r.errors));
  const T = r.subs[0].grupos[0].tareas[0];
  assert.equal(T.minDia, 45); assert.equal(T.desde, '2026-11-20');
  const back = L.exportSub(Object.assign(L.emptyProgress(), r.subs[0]));
  assert.equal(back.asignatura.grupos[0].tareas[0].minutos_por_dia, 45);
  assert.ok(!L.parseText(JSON.stringify({formato: 'hoja-carga/1', asignatura: {nombre: 'X', grupos: [{nombre: 'G', tareas: [{nombre: 'Sin tiempo'}]}]}})).ok);
});

test('reparto: tareas enteras; los exámenes no se parten', () => {
  const S = L.newState();
  const exams = Array.from({length: 10}, (_, i) => ({id: 'ex' + i, nombre: 'Examen ' + i, minutos: 150}));
  const r = L.parseText(JSON.stringify({formato: 'hoja-carga/1', asignatura: {nombre: 'Fluidos', fecha_limite: '2026-12-20', grupos: [
    {id: 'ondas', nombre: 'Ondas', tipo: 'examen', tareas: exams},
    {id: 'ej', nombre: 'Ejercicios', tipo: 'ejercicios', tareas: [{id: 'e1', nombre: 'Ej 1', minutos: 100}]}]}}));
  assert.ok(r.ok, JSON.stringify(r.errors));
  r.subs.forEach(s => L.applySub(S, s));
  const t = '2026-11-26';
  S.app.days = Array.from({length: 10}, (_, i) => ({d: L.addDays(t, i), h: 3.75}));
  const al = L.allocate(S, t);
  const rows = Object.values(al.plan).flat().filter(x => x.it.gid === 'ondas');
  assert.equal(rows.length, 10, 'un trozo por examen');
  assert.ok(rows.every(x => x.m === 150 && !x.part), 'cada examen entero: ' + rows.map(x => x.m).join(','));
  // El ejercicio de 100 min se parte si no cabe en lo que queda del día.
  const ej = Object.values(al.plan).flat().filter(x => x.it.key.endsWith('/e1'));
  assert.equal(ej.reduce((a, x) => a + x.m, 0), 100);
});

test('stats por periodo: solo cuenta lo de esos días', () => {
  const S = L.newState();
  L.parseText(JSON.stringify(SAMPLE)).subs.forEach(s => L.applySub(S, s));
  const sid = S.app.order[0], d1 = '2026-11-23', d2 = '2026-11-26', t1 = Date.UTC(2026, 10, 23, 15), t2 = Date.UTC(2026, 10, 26, 15), min = 60000;
  S.app.days = [{d: d1, h: 4}, {d: d2, h: 5}, {d: '2026-11-30', h: 3}];
  S.log['2026-11'] = [{a: sid, d: d1, k: sid + '/x', s: t1, e: t1 + 60 * min, t: 'd'}, {a: sid, d: d2, k: sid + '/y', s: t2, e: t2 + 30 * min, t: 'd'}, {a: sid, d: d2, k: '', s: t2 + 30 * min, e: t2 + 40 * min, t: 'b'}];
  const it = L.buildItems(S, d1).find(i => i.sid === sid && !i.open);
  L.markDone(S, it, d2, 30);
  const day = L.stats(S, d2, t2 + 50 * min, null, {from: d2, to: d2});
  assert.equal(day.study, 30); assert.equal(day.brk, 10); assert.equal(day.days.length, 1);
  assert.equal(day.days[0].plan, 300); assert.equal(day.tasks, 1); assert.equal(day.tasksBy[sid], 1);
  const wk = L.stats(S, d2, t2 + 50 * min, null, {from: d1, to: L.addDays(d1, 6)});
  assert.equal(wk.study, 90); assert.equal(wk.days.length, 2);
  assert.equal(L.stats(S, d2, t2 + 50 * min).study, 90);
});

test('hourly: reparte los tramos por horas', () => {
  const S = L.newState(), d = '2026-11-26', h = (H, M) => new Date(2026, 10, 26, H, M).getTime();
  S.log['2026-11'] = [{a: 'a', d, k: 'a/x', s: h(15, 30), e: h(16, 45), t: 'd'}, {a: 'a', d, k: '', s: h(16, 45), e: h(16, 55), t: 'b'}, {a: 'b', d, k: 'b/y', s: h(16, 55), e: h(17, 10), t: 'r'}, {a: 'a', d, k: '', s: h(17, 10), e: h(17, 20), t: 'p'}];
  const H = L.hourly(S, d, h(18, 0));
  assert.equal(H[15].bySub.a, 30); assert.equal(H[16].bySub.a, 45); assert.equal(H[16].brk, 10);
  assert.equal(H[16].bySub.b, 5); assert.equal(H[17].bySub.b, 10); assert.equal(H[17].tot, 10);
  assert.equal(L.hourly(S, d, h(18, 0), 'b')[16].bySub.a, undefined);
});

/* Tiempo único de las tareas y ritmo por tipo (remodelación, parte 1). */
const est = n => ({formato: 'hoja-carga/1', asignatura: {nombre: n, fecha_limite: '2027-01-20', grupos: [
  {id: 'ej', nombre: 'Ejercicios', tipo: 'ejercicios', tareas: Array.from({length: 8}, (_, i) => ({id: 'e' + i, nombre: 'Ej ' + i, minutos: 40}))},
  {id: 'bl', nombre: 'Teoría', tipo: 'bloque', tareas: [{id: 'b1', nombre: 'Leer', minutos: 60}]}]}});
const load = (...names) => {const S = L.newState(); names.forEach(n => L.parseText(JSON.stringify(est(n))).subs.forEach(s => L.applySub(S, s))); return S};
const seg = (S, sid, k, d, mins, t = 'd') => {const s0 = Date.parse(d + 'T15:00:00Z'); (S.log[d.slice(0, 7)] = S.log[d.slice(0, 7)] || []).push({a: sid, d, k, s: s0, e: s0 + mins * 60000, t})};

test('times: corregido, lo que queda y pasado de tiempo', () => {
  assert.deepEqual(L.times(55, 1, 0), {est: 55, m: 55, spent: 0, left: 55});
  assert.equal(L.times(55, 1.22, 0).m, 65, 'redondea a 5 min');
  assert.equal(L.times(55, 1, 30).left, 25);
  assert.equal(L.times(55, 1, 53).left, 5, 'nunca menos de 5 si aún no te has pasado');
  assert.equal(L.times(55, 1, 70).left, L.OVER_LEFT, 'pasado de tiempo: quedan 15');
});

test('ritmo por tipo: aprende de lo reciente, ignora lo raro y tira hacia 1 con pocos datos', () => {
  const S = load('Fluidos', 'Estructuras'), [a, b] = S.app.order;
  assert.equal(L.rhythm(S).f(a, 'ejercicios'), 1, 'sin datos, 1');
  // En Fluidos tardas 1,5 veces lo estimado en ejercicios.
  for (let i = 0; i < 6; i++) {const k = a + '/e' + i; S.subs[a].done[k] = L.addDays('2026-12-01', i); S.subs[a].real[k] = 60}
  const R = L.rhythm(S), fa = R.f(a, 'ejercicios'), fb = R.f(b, 'ejercicios');
  assert.ok(fa > 1.3 && fa < 1.5, 'Fluidos cerca de 1,5: ' + fa);
  assert.ok(fb > 1 && fb < fa, 'Estructuras se mueve algo con el general: ' + fb);
  assert.equal(R.f(a, 'bloque'), 1, 'otro tipo no cambia');
  // Una dejada en marcha (10 veces) y una de 2 min no cuentan.
  S.subs[a].done[a + '/e6'] = '2026-12-07'; S.subs[a].real[a + '/e6'] = 400;
  S.subs[a].done[a + '/e7'] = '2026-12-07'; S.subs[a].real[a + '/e7'] = 2;
  assert.equal(L.rhythm(S).samples.length, 6);
  // Lo reciente pesa más: tres tareas recientes al ritmo 1 bajan el factor más que si fueran antiguas.
  const T = load('Fluidos'), c = T.app.order[0];
  for (let i = 0; i < 3; i++) {const k = c + '/e' + i; T.subs[c].done[k] = '2026-09-01'; T.subs[c].real[k] = 80}
  for (let i = 3; i < 6; i++) {const k = c + '/e' + i; T.subs[c].done[k] = '2026-12-01'; T.subs[c].real[k] = 40}
  assert.ok(L.rhythm(T).f(c, 'ejercicios') < 1.2, 'domina lo reciente');
});

test('tarea con tramos de la antigua revisión: el ritmo solo usa hacer y todo cuenta como estudiado', () => {
  const S = load('Fluidos'), a = S.app.order[0], k = a + '/e0';
  seg(S, a, k, '2026-12-01', 40); seg(S, a, k, '2026-12-01', 20, 'r');
  S.subs[a].done[k] = '2026-12-01'; S.subs[a].real[k] = 60;
  assert.equal(L.rhythm(S).samples[0].real, 40);
  // Una tarea empezada: lo de revisar también resta de lo que queda.
  const k2 = a + '/e1';
  seg(S, a, k2, '2026-12-02', 20); seg(S, a, k2, '2026-12-02', 10, 'r');
  const it = L.buildItems(S, '2026-12-03').find(i => i.key === k2);
  assert.equal(it.spent, 30); assert.equal(it.left, it.m - 30);
});

test('un solo tiempo: asignatura, plan, sesión y aviso dicen lo mismo', () => {
  const S = load('Fluidos'), a = S.app.order[0], d = '2026-12-10', t0 = Date.UTC(2026, 11, 10, 15), min = 60000;
  for (let i = 0; i < 4; i++) {const k = a + '/e' + i; S.subs[a].done[k] = '2026-12-0' + (i + 1); S.subs[a].real[k] = 50}
  S.app.days = [{d, h: 5}];
  const k = a + '/e4';
  seg(S, a, k, '2026-12-09', 15);
  const it = L.buildItems(S, d).find(i => i.key === k);
  assert.ok(it.m > it.est, 'corregido con el ritmo: ' + it.est + ' → ' + it.m);
  const al = L.allocate(S, d), row = al.plan[d].find(r => r.it.key === k);
  assert.equal(row.m, it.left, 'el plan reparte lo que queda');
  assert.equal(al.pend.find(p => p.it.key === k).total, it.left);
  S.app.run = {day: d, phase: 'do', key: k, sid: a, since: t0, back: null};
  assert.equal(L.clock(S, t0, d).left, it.left * min, 'la sesión cuenta atrás lo mismo');
  assert.equal(L.alerts(S).find(x => x.kind === 'tarea').at, t0 + it.left * min);
});

test('migrateApp v4: sin fase de revisión ni interruptor de ritmo, y repetible', () => {
  const a = L.migrateApp({v: 3, sched: {}, days: [], useRitmo: true, run: {day: '2026-12-09', phase: 'review', key: 'x/y', sid: 'x', since: 1, back: null}});
  assert.equal(a.v, 5); assert.equal(a.run.phase, 'do'); assert.ok(!('useRitmo' in a));
  const b = L.migrateApp({v: 3, sched: {}, days: [], run: {day: 'd', phase: 'pause', pb: {phase: 'review', back: null}, back: null}});
  assert.equal(b.run.pb.phase, 'do');
  const c = L.migrateApp({v: 3, sched: {}, days: [], run: {day: 'd', phase: 'break', back: 'review'}});
  assert.equal(c.run.back, 'do');
  assert.deepEqual(L.migrateApp(JSON.parse(JSON.stringify(a))), a);
});

test('contar tareas: las de cada día una vez, sin bloques de la semana ni las de fuera del plan', () => {
  const S = load('Fluidos'), a = S.app.order[0], d = '2026-12-10';
  S.app.days = [{d, h: 4}, {d: L.addDays(d, 1), h: 4}];
  L.addManual(S, a, {nombre: 'Leer', minDia: 30, desde: d}, 1);
  L.addManual(S, a, {nombre: 'Extra', extra: true}, 2);
  assert.equal(L.taskList(S, a).length, 10, '8 ejercicios + 1 bloque + 1 de cada día');
});

/* Tareas flexibles (remodelación, parte 2). */
test('dejar a medias y saltar: vuelve desde mañana; pasada de tiempo, quedan 15 y fuera del ritmo', () => {
  const S = load('Fluidos'), a = S.app.order[0], d = '2026-12-10', t0 = Date.UTC(2026, 11, 10, 9), min = 60000;
  S.app.days = [{d, h: 5}, {d: L.addDays(d, 1), h: 5}];
  L.startDay(S, d, t0);
  const k = S.app.run.key, it = L.findItem(S, k, d);
  L.leaveTask(S, t0 + 10 * min, 'medias');
  assert.notEqual(S.app.run.key, k, 'la sesión pasa a otra');
  let al = L.allocate(S, d);
  assert.ok(!al.plan[d].some(r => r.it.key === k), 'hoy ya no sale');
  assert.ok(al.plan[L.addDays(d, 1)].some(r => r.it.key === k), 'mañana sí');
  assert.equal(al.pend.find(p => p.it.key === k).total, it.m - 10, 'con lo que le falta');
  assert.ok(!S.subs[a].norit || !S.subs[a].norit[k], 'sin pasarse, sigue contando para el ritmo');
  // Saltar otra: lo mismo, sin tiempo.
  const k2 = S.app.run.key; L.leaveTask(S, t0 + 11 * min, 'saltar');
  assert.ok(!L.allocate(S, d).plan[d].some(r => r.it.key === k2));
  // A medias pasada de tiempo.
  const k3 = S.app.run.key, m3 = L.findItem(S, k3, d).m;
  L.leaveTask(S, t0 + (11 + m3 + 5) * min, 'medias');
  assert.equal(S.subs[a].norit[k3], 'pasada');
  assert.equal(L.allocate(S, d).pend.find(p => p.it.key === k3).total, L.OVER_LEFT);
  // Fijarla a hoy con «Mover» quita el aplazamiento.
  L.pinTask(S, k2, d);
  assert.ok(L.allocate(S, d).plan[d].some(r => r.it.key === k2));
});

test('dar por hecha: se cierra con lo estudiado y no cuenta para el ritmo', () => {
  const S = load('Fluidos'), a = S.app.order[0], d = '2026-12-10', t0 = Date.UTC(2026, 11, 10, 9), min = 60000;
  S.app.days = [{d, h: 5}];
  L.startDay(S, d, t0);
  const k = S.app.run.key;
  L.leaveTask(S, t0 + 12 * min, 'dada');
  assert.equal(S.subs[a].done[k], d); assert.equal(S.subs[a].real[k], 12);
  assert.equal(S.subs[a].norit[k], 'dada');
  assert.ok(!L.rhythm(S).samples.some(x => x.k === k), 'fuera del ritmo');
  L.unmarkDone(S, L.findItem(S, k, d));
  assert.ok(!S.subs[a].norit[k], 'al desmarcarla vuelve a contar');
});

/* Modelo nuevo (remodelación, parte 3). */
const CAL = {formato: 'hoja-carga/2', tipo: 'calendario', curso: '2026-27',
  cuatrimestres: [{id: '2026-27-1', nombre: 'Primer cuatrimestre', semana_1: '2026-09-07', fin_clases: '2026-12-22', examenes: {desde: '2027-01-08', hasta: '2027-01-26'}, extraordinarios: {desde: '2027-06-24', hasta: '2027-07-14'}}],
  dias: [{fecha: '2026-10-12', tipo: 'festivo', nombre: 'Hispanidad'}, {fecha: '2026-10-13', tipo: 'horario_de', dia: 'lunes'}],
  horarios: [{cuatrimestre: '2026-27-1', desde: '2026-09-07', hasta: '2026-12-22', clases: [{asignatura: 'estructuras', dia: 'lunes', inicio: '10:45', fin: '11:40', aula: 'A-013'}]}]};
const FICHA = {formato: 'hoja-carga/2', tipo: 'asignatura', asignatura: {id: 'estructuras', nombre: 'Estructuras', creditos: 6, cuatrimestre: 1,
  bloques: [{id: 'b1', nombre: 'Análisis', temas: [{id: '1.2', nombre: 'Monocasco', semanas: [1, 2, 3]}]}, {id: 'b2', nombre: 'Resistencia', temas: [{id: '2.4', nombre: 'Pandeo', semanas: [12]}]}],
  pruebas: [
    {id: 'pei1', nombre: 'PEI1', tipo: 'parcial', semana: 10, bloques: ['b1'], peso_pct: 67, nota_minima: 5, libera: {nota: 5}, compensa: {nota: 4, solo: 'progresiva'}},
    {id: 'pei2', nombre: 'PEI2', tipo: 'parcial', semana: 15, bloques: ['b2'], peso_pct: 33, nota_minima: 5, libera: {nota: 5}, compensa: {nota: 4, solo: 'progresiva'}},
    {id: 'final', nombre: 'Final', tipo: 'final', convocatoria: 'ordinaria', partes: [{bloques: ['b1'], peso_pct: 67}, {bloques: ['b2'], peso_pct: 33}], nota_minima: 5},
    {id: 'tiv1', nombre: 'Trabajo voluntario', tipo: 'trabajo', voluntario: true, puntos_extra: 0.5, entrega: '2026-11-30'}],
  caminos: [{id: 'progresiva', nombre: 'Progresiva', pruebas: ['pei1', 'pei2'], si_no_apruebas: 'final'}, {id: 'global', nombre: 'Solo final', pruebas: ['final']}]}};
const TAREAS = {formato: 'hoja-carga/2', tipo: 'tareas', asignatura: 'estructuras', grupos: [
  {id: 'mono', nombre: 'Monocasco', tema: '1.2', tipo: 'ejercicios', frecuencia: '8/10', tareas: [{id: 'm1', nombre: 'Ej 1', minutos: 40}]},
  {id: 'pandeo', nombre: 'Pandeo', tema: '2.4', tipo: 'ejercicios', tareas: [{id: 'p1', nombre: 'Ej 1', minutos: 30}]},
  {id: 'vol', nombre: 'Trabajo', prueba: 'tiv1', tipo: 'bloque', tareas: [{id: 'v1', nombre: 'Hacerlo', minutos: 120}]}]};
const model = () => {
  const S = L.newState();
  for (const t of [CAL, FICHA]) {const r = L.parseText(JSON.stringify(t)); assert.ok(r.ok, JSON.stringify(r.errors)); if (r.kind === 'cal') L.applyCal(S, r.cal); else L.applyFicha(S, r.subs[0])}
  const r = L.parseText(JSON.stringify(TAREAS)); assert.ok(r.ok); L.applyTareas(S, L.matchSub(S, r.sid), r.grupos);
  return S;
};

test('ficha, calendario y tareas por tema: cada tarea va a su prueba con 3 días de margen', () => {
  const S = model(), s = S.subs.estructuras, today = '2026-10-01';
  assert.equal(s.cuat, '2026-27-1'); assert.equal(s.camino, 'progresiva');
  const pei1 = s.pruebas.find(p => p.id === 'pei1'), d = L.pDate(S, s, pei1);
  assert.deepEqual(d, {d: '2026-11-13', aprox: true}, 'semana 10: viernes 13 de noviembre');
  assert.equal(L.pDate(S, s, s.pruebas.find(p => p.id === 'final')).d, '2027-01-08', 'final: primer día de exámenes');
  const it = k => L.buildItems(S, today).find(i => i.key === 'estructuras/' + k);
  assert.equal(it('m1').limit, '2026-11-10'); assert.equal(it('m1').pid, 'pei1');
  assert.ok(Math.abs(it('m1').imp - 4.02) < 1e-9); assert.ok(Math.abs(it('m1').w - 0.8) < 1e-9);
  assert.equal(it('p1').pid, 'pei2');
  assert.ok(it('v1').lib, 'voluntario sin marcar: fuera del plan');
  s.hago.tiv1 = true; assert.ok(!it('v1').lib); assert.equal(it('v1').limit, '2026-11-30', 'una entrega no lleva margen');
  const tiv = s.pruebas.find(p => p.id === 'tiv1');
  s.notasP.tiv1 = 'x'; assert.ok(it('v1').lib, 'entregado: sale del plan'); assert.equal(L.extraPts(s, tiv), null, 'sin nota todavía');
  s.notasP.tiv1 = 8; assert.ok(it('v1').lib); assert.equal(L.extraPts(s, tiv), 0.4, 'un 8 de 0,5 puntos suma 0,4');
  delete s.notasP.tiv1; assert.ok(!it('v1').lib, 'deshecho: vuelve al plan');
});

test('notas: liberar, suspender, compensar y pedir la nota', () => {
  const S = model(), s = S.subs.estructuras, it = (k, d) => L.buildItems(S, d).find(i => i.key === 'estructuras/' + k);
  assert.deepEqual(L.pendingGrades(S, '2026-11-14').map(x => x.p.id), ['pei1'], 'pasada la PEI1 sin nota, la pide');
  assert.equal(it('m1', '2026-11-14').pid, 'final', 'mientras, sus tareas van al final');
  s.notasP.pei1 = 6; assert.ok(it('m1', '2026-11-14').lib, 'con 6 se libera');
  s.notasP.pei1 = 3; assert.equal(it('m1', '2026-11-14').pid, 'final', 'con 3 va al final');
  s.notasP.pei1 = 4.5; assert.equal(it('m1', '2026-11-14').pid, 'final', 'con 4,5 aún no se sabe si compensa');
  s.notasP.pei2 = 6.5; assert.ok(it('m1', '2027-01-01').lib, '4,5 × 67 % + 6,5 × 33 % ≥ 5: compensa');
  assert.ok(L.passed(S, s, '2027-01-01'));
  assert.ok(!L.finished(S, s, '2027-01-20')); assert.ok(L.finished(S, s, '2027-01-27'), 'aprobada: termina tras los exámenes');
  s.notasP.pei2 = 2; assert.ok(!L.finished(S, s, '2027-02-01'), 'suspensa: sigue hasta la extraordinaria');
});

test('migrateSub: las fechas límite pasan a pruebas y se puede repetir', () => {
  const S = L.newState(), r = L.parseText(JSON.stringify({formato: 'hoja-carga/1', asignatura: {nombre: 'Aero', fechas_limite: [{id: 'p1', nombre: 'Parcial 1', fecha: '2026-11-20'}, {id: 'fin', nombre: 'Final', fecha: '2027-01-15'}], minimo_horas_dia: 1,
    grupos: [{id: 'a', nombre: 'A', limite_id: 'p1', tareas: [{id: 'a1', nombre: 'Ej', minutos: 30}]}, {id: 'b', nombre: 'B', tareas: [{id: 'b1', nombre: 'Ej', minutos: 30, limite_id: 'fin'}]}]}}));
  L.applySub(S, r.subs[0]); const s = S.subs.aero;
  assert.deepEqual(s.pruebas.map(p => p.id), ['p1', 'fin']); assert.equal(s.grupos[0].prueba, 'p1'); assert.equal(s.grupos[1].tareas[0].prueba, 'fin');
  assert.equal(s.minH, 1); assert.ok(!('limites' in s) && !('minDia' in s));
  const it = L.buildItems(S, '2026-10-01');
  assert.equal(it.find(i => i.key === 'aero/a1').limit, '2026-11-17', 'parcial: margen de 3 días');
  assert.deepEqual(L.migrateSub(JSON.parse(JSON.stringify(s))), s);
});

test('unir asignaturas: una con dos pruebas, con su progreso y sus tramos', () => {
  const S = L.newState(), add = (n, f) => L.applySub(S, L.parseText(JSON.stringify({formato: 'hoja-carga/1', asignatura: {nombre: n, fecha_limite: f, grupos: [{id: 'ej', nombre: 'Ejercicios', tareas: [{id: 'e1', nombre: 'Ej 1', minutos: 30}]}]}})).subs[0]);
  add('Diseño Gráfico Parcial 1', '2026-11-20'); add('Diseño Gráfico Final', '2027-01-20');
  const [a, b] = S.app.order;
  S.subs[b].done[b + '/e1'] = '2026-12-01'; S.log['2026-12'] = [{a: b, k: b + '/e1', d: '2026-12-01', s: 0, e: 60000, t: 'd'}];
  const pr = L.mergeProposal(S); assert.equal(pr.length, 1); assert.equal(pr[0].nombre, 'Diseño Gráfico');
  L.mergeSubs(S, pr[0].keep, pr[0].ids, pr[0].nombre);
  assert.deepEqual(S.app.order, [a]); const s = S.subs[a];
  assert.equal(s.nombre, 'Diseño Gráfico'); assert.equal(s.pruebas.length, 2);
  assert.deepEqual(s.pruebas.map(p => p.nombre), ['Parcial 1', 'Final']); assert.equal(s.grupos[1].nombre, 'Ejercicios · Final');
  const moved = s.grupos[1].tareas[0].id, k = a + '/' + moved;
  assert.equal(s.done[k], '2026-12-01'); assert.equal(S.log['2026-12'][0].a, a); assert.equal(S.log['2026-12'][0].k, k);
  assert.equal(L.buildItems(S, '2026-10-01').find(i => i.key === a + '/e1').limit, '2026-11-17');
});

test('proyecto: sin horas reservadas, solo sus tareas, que se reparten', () => {
  const S = L.newState(), r = L.parseText(JSON.stringify({formato: 'hoja-carga/2', tipo: 'proyecto', proyecto: {nombre: 'TFG', horas_semana: 6, hitos: [{id: 'h1', nombre: 'Entrega', fecha: '2026-12-20'}],
    grupos: [{id: 'g', nombre: 'Fase 1', prueba: 'h1', tipo: 'bloque', tareas: [{id: 'a', nombre: 'Leer', minutos_por_dia: 60}, {id: 'b', nombre: 'Escribir', minutos: 120}]}]}}));
  assert.ok(r.ok, JSON.stringify(r.errors)); L.applyFicha(S, r.subs[0]);
  S.app.days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'].map(d => ({d, h: 4}));
  const its = L.buildItems(S, '2026-12-07').filter(i => i.sid === 'tfg');
  assert.ok(!its.some(i => i.proyecto), 'no hay bloques de horas de proyecto');
  const al = L.allocate(S, '2026-12-07'), got = Object.values(al.plan).flat().filter(x => x.it.sid === 'tfg');
  assert.ok(got.some(x => x.it.open) && got.some(x => x.it.key === 'tfg/b'), 'sus tareas entran en el plan');
});

/* Clases, asistencia y créditos (remodelación, parte 4). */
test('clases del día: horario de la semana, festivos y días con horario de otro', () => {
  const S = model();
  assert.deepEqual(L.classesOn(S, '2026-10-05').map(c => c.key), ['estructuras@10:45'], 'lunes normal');
  assert.deepEqual(L.classesOn(S, '2026-10-12'), [], 'festivo');
  assert.deepEqual(L.classesOn(S, '2026-10-13').map(c => c.sid), ['estructuras'], 'martes con horario de lunes');
  assert.deepEqual(L.classesOn(S, '2026-10-06'), [], 'martes normal: sin clase de Estructuras');
  assert.deepEqual(L.classesOn(S, '2027-01-11'), [], 'tras el fin de clases');
});

test('asistencia: por defecto fuiste; las que desmarcas no cuentan; créditos frente a horas', () => {
  const S = model(), d = '2026-10-05';
  assert.ok(L.askAsis(S, d));
  S.app.asis[d] = {'estructuras@10:45': 0, _ok: 1};
  assert.ok(!L.askAsis(S, d));
  const m = L.classMins(S, '2026-10-13');
  // Lunes 7/9 a 13/10: 6 lunes + el martes 13 (horario de lunes) − el festivo 12 − el que no fuiste = 5 clases de 55 min.
  assert.equal(m.estructuras, 5 * 55);
  S.log['2026-10'] = [{a: 'estructuras', k: 'estructuras/m1', d: '2026-10-02', s: 0, e: 120 * 60000, t: 'd'}];
  const r = L.creditHours(S, '2026-10-13').find(x => x.sid === 'estructuras');
  assert.equal(r.teo, 6 * 27 * 60); assert.equal(r.total, 5 * 55 + 120);
});

/* Peso de las tareas (remodelación, parte 5). */
const pesoState = () => {
  const S = model(), F = {formato: 'hoja-carga/2', tipo: 'asignatura', asignatura: {id: 'fluidos', nombre: 'Fluidos II', creditos: 6, cuatrimestre: 1,
    pruebas: [{id: 'final', nombre: 'Examen', tipo: 'final', convocatoria: 'ordinaria', fecha: '2027-01-14', peso_pct: 100}], caminos: [{id: 'unico', nombre: 'Examen', pruebas: ['final']}]}};
  L.applyFicha(S, L.parseText(JSON.stringify(F)).subs[0]);
  L.applyTareas(S, 'fluidos', L.parseText(JSON.stringify({formato: 'hoja-carga/2', tipo: 'tareas', asignatura: 'fluidos', grupos: [
    {id: 'pr', nombre: 'Problemas', tipo: 'ejercicios', tareas: Array.from({length: 20}, (_, i) => ({id: 'f' + i, nombre: 'P' + i, minutos: 60}))},
    {id: 'x25', nombre: 'Enero 2025', tipo: 'examen', simulacro: true, tareas: [{id: 'x1', nombre: 'P1', minutos: 90}, {id: 'x2', nombre: 'P2', minutos: 90}]}]})).grupos);
  // Estructuras: PEI1 aprobada; queda el bloque 2 para la PEI2 (viernes 18 de diciembre).
  const s = S.subs.estructuras; s.notasP.pei1 = 7;
  L.applyTareas(S, 'estructuras', L.parseText(JSON.stringify({formato: 'hoja-carga/2', tipo: 'tareas', asignatura: 'estructuras', grupos: [
    {id: 'pandeo', nombre: 'Pandeo', tema: '2.4', tipo: 'ejercicios', tareas: Array.from({length: 8}, (_, i) => ({id: 'p' + i, nombre: 'Ej ' + i, minutos: 60}))}]})).grupos);
  for (let d = '2026-12-09'; d <= '2027-01-20'; d = L.addDays(d, 1)) S.app.days.push({d, h: 5});
  return S;
};

test('peso: reparte entre pruebas, acaba el temario 3 días antes y luego simulacros y repaso', () => {
  const S = pesoState(), al = L.allocate(S, '2026-12-09'), day = d => al.plan[d] || [];
  const by = (d, sid) => day(d).filter(r => r.it.sid === sid && !r.rep).reduce((a, r) => a + r.m, 0);
  assert.ok(by('2026-12-09', 'estructuras') > 0 && by('2026-12-09', 'fluidos') > 0, 'el primer día avanza las dos');
  const lastE = Object.keys(al.plan).filter(d => day(d).some(r => r.it.sid === 'estructuras' && !r.rep && !r.done)).sort().pop();
  assert.ok(lastE < '2026-12-15', 'el temario de la PEI2 acaba antes de los 3 días de margen: ' + lastE);
  assert.ok(day('2026-12-16').some(r => r.rep && r.it.pid === 'pei2'), 'en el margen, repaso de la PEI2');
  assert.equal(al.lost.length, 0, 'todo cabe');
  const sim = Object.keys(al.plan).find(d => day(d).some(r => r.it.sim && r.it.sid === 'fluidos'));
  assert.ok(sim >= '2027-01-11' && sim < '2027-01-14', 'el simulacro de Fluidos va en sus días de margen: ' + sim);
  assert.ok(day('2026-12-30').some(r => r.rep), 'con todo hecho, el hueco es repaso');
  const full = ['2026-12-10', '2026-12-30'].map(d => day(d).reduce((a, r) => a + r.m, 0));
  assert.ok(full.every(m => m >= 299), 'llena el día: ' + full);
});

test('peso: rescate', () => {
  const S = pesoState();
  // Poco tiempo para la PEI2: 3 días de 2 h antes del margen.
  S.app.days = S.app.days.map(x => ({...x, h: x.d < '2026-12-15' ? 2 : 5}));
  const al = L.allocate(S, '2026-12-09');
  const e = d => (al.plan[d] || []).filter(r => r.it.sid === 'estructuras' && !r.rep).reduce((a, r) => a + r.m, 0);
  assert.ok(e('2026-12-09') >= 100, 'la PEI2, que no llegaría, se lleva casi todo el día: ' + e('2026-12-09'));
});

test('margen ya empezado: las tareas del examen van hasta el día de la prueba', () => {
  const S = pesoState(), al = L.allocate(S, '2026-12-16');
  assert.equal(al.lost.filter(l => l.it.sid === 'estructuras').length, 0, 'caben el 16 y el 17');
  assert.ok((al.plan['2026-12-16'] || []).some(r => r.it.sid === 'estructuras' && !r.rep), 'Estructuras va el 16');
  assert.ok(!(al.plan['2026-12-18'] || []).some(r => r.it.sid === 'estructuras' && !r.rep), 'el día de la prueba no');
});

test('cuántas horas añadir: lo que no tiene arreglo no infla las propuestas', () => {
  const S = pesoState(); S.app.maxH = 6;
  S.app.days = S.app.days.filter(x => x.d >= '2026-12-17');
  const ob = L.objectives(S, L.allocate(S, '2026-12-17'));
  assert.ok(ob.miss > 0, 'falta algo');
  const st = L.proposeStuck(S, '2026-12-17');
  assert.ok(st.some(x => x.sid === 'estructuras'), 'Estructuras no llega ni con el máximo');
  const a = L.proposeStretch(S, '2026-12-17');
  assert.ok(!a.ok, 'no promete llegar');
  if (a.useful) assert.ok(a.rest < ob.miss, 'si propone algo, mejora');
  else assert.equal(a.changes.length, 0, 'si no mejora, no propone cambios');
});

test('trabajo: una entrega, sus tareas van hasta ese día y al pasar se archiva', () => {
  const S = pesoState();
  const r = L.parseText(JSON.stringify({formato: 'hoja-carga/2', tipo: 'trabajo', trabajo: {nombre: 'Informe de Diseño', materia: 'diseno-grafico', entrega: {nombre: 'Informe en PDF', fecha: '2026-12-18'}, tareas: [{id: 'bocetos', nombre: 'Bocetos', minutos: 60}, {id: 'informe', nombre: 'Redactar', minutos: 90}]}}));
  assert.ok(r.ok, JSON.stringify(r.errors));
  const id = L.applyFicha(S, r.subs[0]), s = S.subs[id];
  assert.equal(s.tipo, 'trabajo'); assert.equal(s.materia, 'diseno-grafico'); assert.equal(s.pruebas[0].tipo, 'entrega');
  assert.equal(s.grupos[0].tareas.length, 2);
  const its = L.buildItems(S, '2026-12-10').filter(x => x.sid === id);
  assert.equal(its.length, 2); assert.ok(its.every(x => x.limit === '2026-12-18'), 'sin margen: hasta el día de la entrega');
  assert.ok(!L.isMateria(s)); assert.equal(L.subState(S, s, '2026-12-19'), 'terminada');
});

test('materias del horario sin crear y tareas enlazadas a mano', () => {
  const S = pesoState();
  S.app.cal = {curso: '2026-27', dias: [], horarios: [{cuatrimestre: '2026-27-1', desde: '2026-09-01', hasta: '2027-01-31', clases: [{sid: 'estructuras', dia: 0, ini: '09:00', fin: '10:00'}, {sid: 'vehiculos-espaciales', nombre: 'Vehículos Espaciales', dia: 0, ini: '11:00', fin: '12:45', aula: 'A-105'}, {sid: 'vehiculos-espaciales', nombre: 'Vehículos Espaciales', dia: 2, ini: '11:00', fin: '12:45'}]}]};
  const pend = L.pendingFromCal(S);
  assert.equal(pend.length, 1); assert.equal(pend[0].nombre, 'Vehículos Espaciales'); assert.equal(pend[0].clases.length, 2);
  const k = L.addManual(S, 'estructuras', {nombre: 'Hoja extra', min: 30, prueba: 'pei2'}, 1);
  const it = L.buildItems(S, '2026-12-10').find(x => x.key === k);
  assert.ok(it, 'sale la tarea'); assert.equal(it.pid, 'pei2');
});

test('actualizar con texto nuevo no borra lo hecho ni lo estudiado', () => {
  const S = pesoState(), s = S.subs.estructuras, g = s.grupos.find(x => (x.tareas || []).length >= 2);
  const [t1, t2] = g.tareas;
  s.done['estructuras/' + t1.id] = '2026-12-01';
  S.log = S.log || {}; const m = '2026-12';
  S.log[m] = [...(S.log[m] || []), {k: 'estructuras/' + t2.id, t: 'd', s: Date.parse('2026-12-02T10:00:00Z'), e: Date.parse('2026-12-02T10:30:00Z')}];
  // texto nuevo de tareas: el mismo grupo sin esas dos tareas
  L.applyTareas(S, 'estructuras', [{...g, tareas: [{id: 'nueva', nombre: 'Nueva', det: '', min: 30, limite: '', dep: []}]}]);
  const ng = S.subs.estructuras.grupos.find(x => x.id === g.id), ids = ng.tareas.map(t => t.id);
  assert.ok(ids.includes('nueva') && ids.includes(t1.id) && ids.includes(t2.id), 'conserva la hecha y la estudiada');
  assert.equal(S.subs.estructuras.done['estructuras/' + t1.id], '2026-12-01');
  // texto completo antiguo sin ese grupo
  const nw = {...S.subs.estructuras, grupos: S.subs.estructuras.grupos.filter(x => x.id !== g.id)};
  L.applySub(S, JSON.parse(JSON.stringify(nw)));
  const back = S.subs.estructuras.grupos.find(x => x.id === g.id);
  assert.ok(back && back.tareas.some(t => t.id === t1.id), 'el grupo vuelve con lo hecho');
  assert.ok(!back.tareas.some(t => t.id === 'nueva'), 'lo pendiente que el texto quita, sí se quita');
});

test('actualizar manteniendo también lo pendiente que el texto nuevo no trae', () => {
  const S = pesoState(), g = S.subs.estructuras.grupos.find(x => (x.tareas || []).length >= 2), t = g.tareas[1];
  L.applyTareas(S, 'estructuras', [{...g, tareas: [g.tareas[0]]}], true);
  assert.ok(S.subs.estructuras.grupos.find(x => x.id === g.id).tareas.some(x => x.id === t.id), 'la pendiente se queda');
});

test('ficha con tareas dentro: se leen los grupos', () => {
  const r = L.parseText(JSON.stringify({formato: 'hoja-carga/2', tipo: 'asignatura', asignatura: {id: 'estructuras', nombre: 'Estructuras', creditos: 6, bloques: [{id: 'b1', nombre: 'A', temas: [{id: '1.2', nombre: 'Monocasco'}]}], pruebas: [{id: 'pei1', nombre: 'PEI1', tipo: 'parcial', fecha: '2026-11-13', bloques: ['b1'], peso_pct: 50}, {id: 'pei3', nombre: 'PEI3', tipo: 'parcial', fecha: '2027-01-15', bloques: ['b1'], peso_pct: 50}], grupos: [{id: 'mono', nombre: 'Monocasco', tema: '1.2', tipo: 'ejercicios', tareas: [{id: 'm1', nombre: 'Ej 1', minutos: 40}]}]}}));
  assert.ok(r.ok, JSON.stringify(r.errors)); assert.equal(r.kind, 'ficha'); assert.equal(r.subs[0].grupos[0].tareas[0].id, 'm1');
});

test('tareas de cada día en orden: la siguiente sale al acabar la anterior, también entre grupos', () => {
  const S = pesoState(), s = S.subs.estructuras;
  s.grupos.push({id: 'pa', nombre: 'Fase A', tipo: 'bloque', prio: 2, tareas: [{id: 'a1', nombre: 'Leer', det: '', min: 0, minDia: 60, limite: '', dep: []}, {id: 'a2', nombre: 'Modelo', det: '', min: 0, minDia: 60, limite: '', dep: []}]},
    {id: 'pb', nombre: 'Fase B', tipo: 'bloque', prio: 2, tareas: [{id: 'b1', nombre: 'Controlador', det: '', min: 0, minDia: 45, limite: '', dep: []}]});
  const open = () => [...new Set(L.buildItems(S, '2026-12-10').filter(x => x.open && x.sid === 'estructuras').map(x => x.taskKey))];
  assert.deepEqual(open(), ['estructuras/a1']);
  s.done['estructuras/a1'] = '2026-12-10'; assert.deepEqual(open(), ['estructuras/a2']);
  s.done['estructuras/a2'] = '2026-12-11'; assert.deepEqual(open(), ['estructuras/b1']);
});

test("Stress-O'meter: exámenes cercanos, el más justo manda y escala de 1 a 10", () => {
  const S = pesoState(), r = L.stress(S, '2026-12-09');
  assert.deepEqual(r.exams.map(e => e.pid), ['pei2'], 'la final de Fluidos (14 ene) cae fuera de las dos semanas');
  const e = r.exams[0];
  assert.equal(e.lim, '2026-12-15'); assert.equal(e.cap, 6 * 300, '6 días de 5 h antes del margen');
  assert.ok(e.need >= 8 * 60, 'cuenta las tareas de la PEI2: ' + e.need);
  assert.equal(r.dayM, 300);
  assert.ok(Math.abs(r.score - (1 + 9 * (7 - (1800 - e.need) / 300) / 14)) < 1e-9);
  // Días de media hora: faltan más de 7 días de media hora, así que se queda en 10.
  S.app.days = S.app.days.map(x => ({...x, h: .5}));
  const t = L.stress(S, '2026-12-09');
  assert.equal(t.dayM, 30); assert.ok(t.bal < -7, 'faltan ' + t.bal + ' días'); assert.equal(t.score, 10); assert.equal(t.level, 'alto');
  // Mucho tiempo: empezando el 1 de diciembre sobran más de 7 días.
  S.app.days = []; for (let d = '2026-12-01'; d <= '2027-01-20'; d = L.addDays(d, 1)) S.app.days.push({d, h: 8});
  const l = L.stress(S, '2026-12-01');
  assert.equal(l.score, 1); assert.equal(l.level, 'relajado');
  // Con la Fluidos a menos de dos semanas de la PEI2 entran las dos, y su límite cuenta lo de ambas.
  S.subs.fluidos.fechas = {final: '2026-12-28'};
  const b = L.stress(S, '2026-12-01');
  assert.deepEqual(b.exams.map(x => x.pid), ['pei2', 'final']);
  assert.equal(b.exams[1].cum, b.exams[0].need + b.exams[1].need);
  // Sin exámenes por delante.
  assert.equal(L.stress(S, '2027-02-01'), null);
});

test('cambiar de tarea: filtros por clase, tipo, prueba y bloque', () => {
  const S = model(), s = S.subs.estructuras, today = '2026-10-01';
  s.hago.tiv1 = true;
  s.grupos.push({id: 'pr', nombre: 'Prácticas', tipo: 'bloque', prueba: 'pei1', prio: 2, freq: '', tareas: [{id: 'x1', nombre: 'Informe', min: 60, dep: []}]});
  const items = L.buildItems(S, today).filter(i => !i.lib && !i.repaso), it = k => items.find(i => i.key === 'estructuras/' + k);
  assert.equal(L.taskBlock(S, it('m1')), 'b1', 'por su tema');
  assert.equal(L.taskBlock(S, it('p1')), 'b2');
  assert.equal(L.taskBlock(S, it('x1')), 'b1', 'sin tema: el bloque de su prueba');
  assert.equal(L.taskKind(S, it('m1')), 'examen');
  assert.equal(L.taskKind(S, it('v1')), 'trabajo');
  const [c] = L.switchFilters(S, items);
  assert.equal(c.sid, 'estructuras');
  assert.deepEqual(c.kinds.map(k => [k.id, k.n]), [['examen', 3], ['trabajo', 1]]);
  assert.deepEqual(c.pruebas.map(p => p.id), ['pei1', 'pei2', 'tiv1'], 'en el orden de la asignatura');
  assert.deepEqual(c.bloques.map(b => [b.id, b.name, b.n]), [['b1', 'Análisis', 2], ['b2', 'Resistencia', 1], ['-', 'Sin bloque', 1]]);
  const keys = f => L.filterSwitch(S, items, {sid: 'estructuras', k: '', p: '', b: '', ...f}).map(i => i.key).sort();
  assert.deepEqual(keys({p: 'pei2'}), ['estructuras/p1']);
  assert.deepEqual(keys({b: 'b1'}), ['estructuras/m1', 'estructuras/x1']);
  assert.deepEqual(keys({k: 'trabajo'}), ['estructuras/v1']);
  assert.equal(L.filterSwitch(S, items, {sid: 'otra'}).length, 0);
  assert.equal(L.filterSwitch(S, items, {}).length, items.length);
  /* Sin bloques en el temario: se filtra por grupo de tareas. */
  s.bloques = [];
  const [g] = L.switchFilters(S, items);
  assert.equal(g.bLabel, 'Grupo');
  assert.deepEqual(g.bloques.map(b => b.name), ['Monocasco', 'Pandeo', 'Trabajo', 'Prácticas']);
});
