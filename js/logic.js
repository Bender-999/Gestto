/* Lógica de La Hoja: lectura del texto de la IA, reparto del tiempo,
   objetivos, sesión con temporizador y estadísticas. Sin DOM: se puede probar con node --test. */
const LV={1:'Alta',2:'Media',3:'Baja',0:'Fuera'},LVIN={alta:1,media:2,baja:3,fuera:0};
const MIN_CHUNK=15,FAR='9999-12-31',FORMATO='hoja-carga/1',FORMATO2='hoja-carga/2';
function slug(x){return String(x||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50)}
function newState(){return {app:{v:5,days:[],dord:{},defH:4,maxH:8,order:[],run:null,lastDay:'',closed:{},sched:{},brkH:10,cuats:[],cal:null,asis:{},hCred:27},subs:{},log:{}}}
function fmtH(h){const m=Math.round(h*60);return m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+String(m%60).padStart(2,'0'):'')}
function addDays(d,n){const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
function monday(d){const x=new Date(d+'T00:00:00Z');return addDays(d,-((x.getUTCDay()+6)%7))}
function minDate(...l){const v=l.filter(Boolean).sort();return v[0]||''}
const isDate=x=>/^\d{4}-\d{2}-\d{2}$/.test(x||'');

/* Horario
   Un horario es una lista de franjas {ini:'HH:MM', fin:'HH:MM'} sin solapes y ordenadas.
   El horario habitual vive en app.sched[0..6] (lunes = 0) como {slots:[...]}.
   Cada día del calendario puede llevar sus propias franjas en day.slots.
   Las horas de estudio descuentan app.brkH minutos de descanso por hora de estudio. */
const DAY_START=360,DAY_END=1440;
const toMin=t=>{const m=/^(\d{1,2}):(\d{2})$/.exec(t||'');return m?+m[1]*60+ +m[2]:null};
const toTime=m=>{m=Math.round(m);return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
const toClock=m=>{m=Math.round(m);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
function weekIdx(d){return (new Date(d+'T00:00:00Z').getUTCDay()+6)%7}
function brkK(app){return (60+(+app.brkH||0))/60}
function studyHours(app,ini,fin){
  const a=toMin(ini),b=toMin(fin);if(a===null||b===null||b<=a)return 0;
  return Math.round((b-a)/brkK(app)/60*4)/4;
}
function cleanSlots(slots){
  return (Array.isArray(slots)?slots:[]).map(x=>({ini:toMin(x.ini),fin:toMin(x.fin)})).filter(x=>x.ini!==null&&x.fin!==null&&x.fin>x.ini)
    .sort((a,b)=>a.ini-b.ini).reduce((o,x)=>{const p=o[o.length-1];if(p&&x.ini<p.fin){p.fin=Math.max(p.fin,x.fin)}else o.push(x);return o},[])
    .map(x=>({ini:toClock(x.ini),fin:toClock(x.fin)}));
}
function slotsHours(app,slots){return (slots||[]).reduce((a,x)=>a+studyHours(app,x.ini,x.fin),0)}
function schedSlots(app,i){const r=(app.sched||{})[i];return r&&Array.isArray(r.slots)?r.slots:[]}
function makeDay(app,d){
  const sl=schedSlots(app,weekIdx(d)),h=slotsHours(app,sl);
  if(h>0)return {d,h:Math.min(h,24),slots:sl.map(x=>({...x})),auto:true};
  return {d,h:Math.min(app.defH,app.maxH)};
}
/* Ajusta las franjas para que sumen h horas de estudio: estira o recorta la última franja y,
   si no cabe antes de las 24:00, adelanta la primera. h siempre queda como se pide. */
function withHours(app,x,h){
  const o={...x,h};
  if(!x.slots||!x.slots.length)return o;
  const k=brkK(app),sl=x.slots.map(s=>({ini:toMin(s.ini),fin:toMin(s.fin)}));
  let need=Math.round((h-slotsHours(app,x.slots))*60*k);
  while(need<0&&sl.length){const l=sl[sl.length-1],len=l.fin-l.ini;if(len+need>=15){l.fin+=need;need=0}else{need+=len;sl.pop()}}
  if(need>0&&sl.length){const l=sl[sl.length-1],add=Math.min(need,DAY_END-l.fin);l.fin+=add;need-=add}
  if(need>0&&sl.length){const f=sl[0],add=Math.min(need,f.ini-DAY_START);f.ini-=add}
  o.slots=sl.map(s=>({ini:toClock(Math.round(s.ini/5)*5),fin:toClock(Math.round(s.fin/5)*5)}));o.auto=true;
  return o;
}
/* Hora de reloj tras m minutos de estudio dentro de las franjas (con descansos). */
function clockAt(app,slots,m){
  const k=brkK(app);let left=m*k;
  for(const x of slots){const a=toMin(x.ini),b=toMin(x.fin),len=b-a;if(left<=len)return a+left;left-=len}
  const l=slots[slots.length-1];return toMin(l.fin)+left;
}
function dayBlocks(app,day,rows){
  const out=[],sl=day&&day.slots&&day.slots.length?day.slots:null;let t=0;
  for(const r of rows){
    let b=out[out.length-1];
    if(!b||b.sid!==r.it.sid){b={sid:r.it.sid,name:r.it.subName,m:0,rows:[],ini:sl?clockAt(app,sl,t+0.001):null,fin:null};out.push(b)}
    b.rows.push(r);b.m+=r.m;t+=r.m;
    if(sl)b.fin=clockAt(app,sl,t);
  }
  return out;
}
/* Conversión de datos antiguos. Se puede ejecutar varias veces sin cambiar nada.
   v1 → franjas: una franja por día con on/ini/fin pasa a {slots}.
   v4: sin fase de revisión ni interruptor de ritmo (la corrección es automática).
   v5: cuatrimestres, calendario y asistencia en app; las asignaturas pasan por migrateSub. */
function migrateApp(app){
  if(!app)return app;
  const sc=app.sched||{},ns={};
  for(let i=0;i<7;i++){
    const r=sc[i]||sc[String(i)];
    if(r&&Array.isArray(r.slots))ns[i]={slots:cleanSlots(r.slots)};
    else if(r&&r.on&&r.ini&&r.fin)ns[i]={slots:cleanSlots([{ini:r.ini,fin:r.fin}])};
    else ns[i]={slots:[]};
  }
  app.sched=ns;
  app.days=(app.days||[]).map(x=>{
    if(x.slots){const o={...x,slots:cleanSlots(x.slots)};delete o.ini;delete o.fin;return o}
    const o={...x};delete o.ini;delete o.fin;
    if(x.ini&&x.fin&&toMin(x.fin)>toMin(x.ini))o.slots=[{ini:x.ini,fin:x.fin}];
    return o;
  });
  app.dord=app.dord&&typeof app.dord==='object'?app.dord:{};
  delete app.useRitmo;
  const r=app.run;
  if(r){if(r.phase==='review')r.phase='do';if(r.back==='review')r.back='do';if(r.pb&&r.pb.phase==='review')r.pb.phase='do'}
  /* v5: cuatrimestres, calendario de clases, asistencia y horas por crédito. Sin «fecha cercana». */
  delete app.standby;delete app.mode;
  app.cuats=Array.isArray(app.cuats)?app.cuats:[];
  app.cal=app.cal&&typeof app.cal==='object'?app.cal:null;
  app.asis=app.asis&&typeof app.asis==='object'?app.asis:{};
  app.hCred=+app.hCred>0?+app.hCred:27;
  app.v=5;
  return app;
}

/* Lectura del texto */
function parseText(txt){
  const raw=String(txt||'');const a=raw.indexOf('{'),b=raw.lastIndexOf('}');
  if(a<0||b<=a)return {ok:false,errors:['No encuentro ningún bloque entre llaves { }. Pega el resultado completo de la IA.']};
  let o;try{o=JSON.parse(raw.slice(a,b+1))}catch(e){return {ok:false,errors:['El texto no es JSON válido: '+e.message+'. Pide a la IA que lo corrija.']}}
  if(o.formato===FORMATO2)return parseV2(o);
  if(Array.isArray(o.asignaturas)){
    const rs=o.asignaturas.map(normalize),e=rs.flatMap(r=>r.errors||[]);
    if(!rs.length)return {ok:false,errors:['La lista «asignaturas» está vacía.']};
    return e.length?{ok:false,errors:e}:{ok:true,subs:rs.map(r=>r.sub)};
  }
  const r=normalize(o);return r.ok?{ok:true,subs:[r.sub]}:r;
}
/* Enlaces de un grupo o tarea con el temario (tema, bloque) o con una prueba concreta. */
function links(o){const r={},t=String(o.tema??'').trim(),b=String(o.bloque??'').trim();if(t)r.tema=t;if(b)r.bloque=b;if(o.prueba)r.prueba=slug(o.prueba);return r}
function normalize(o){
  const e=[],a=o.asignatura||o,lv=(v,d)=>{if(v===undefined||v===null||v==='')return d;const k=LVIN[String(v).toLowerCase()];if(k===undefined){e.push(`Prioridad desconocida: «${v}». Usa alta, media, baja o fuera.`);return d}return k};
  const dt=(v,w)=>{if(!v)return '';if(!isDate(v)){e.push(`${w}: la fecha «${v}» debe ir como AAAA-MM-DD.`);return ''}return v};
  if(!a.nombre)e.push('Falta el nombre de la asignatura o proyecto.');
  const id=slug(a.id||a.nombre);
  const limArr=Array.isArray(a.fechas_limite)&&a.fechas_limite.length?a.fechas_limite.map((l,i)=>({id:slug(l.id||l.nombre||String(i+1)),nombre:String(l.nombre||l.id||('Fecha '+(i+1))),fecha:dt(l.fecha,'fechas_limite['+i+'].fecha'),empezarAntes:Math.max(0,+l.empezar_antes||0)})).filter(l=>l.fecha):[];
  const limFallback=dt(a.fecha_limite,'Fecha límite general');
  if(!limArr.length&&limFallback)limArr.push({id:'examen',nombre:'Fecha límite',fecha:limFallback,empezarAntes:Math.max(0,+a.empezar_antes||0)});
  const s={id,nombre:String(a.nombre||''),tipo:a.tipo==='proyecto'?'proyecto':'asignatura',limite:limArr[0]?.fecha||'',limites:limArr,prio:lv(a.prioridad,2),minDia:Math.max(0,+a.minimo_horas_dia||0),notas:String(a.notas||''),grupos:[]};
  if(a.grupos!==undefined&&!Array.isArray(a.grupos))e.push('«grupos» debe ser una lista.');
  const gids=new Set(),tids=new Set(),deps=[];
  (a.grupos||[]).forEach((g,gi)=>{
    const gn=g.nombre||('Grupo '+(gi+1)),gid=slug(g.id||gn);
    if(gids.has(gid))e.push(`Hay dos grupos con el identificador «${gid}».`);gids.add(gid);
    const tipo=['ejercicios','examen','bloque','recurrente','diaria'].includes(g.tipo)?g.tipo:'bloque';
    const G={id:gid,nombre:String(gn),tipo,prio:lv(g.prioridad,s.prio),freq:String(g.frecuencia||''),sim:!!g.simulacro,limite:dt(g.fecha_limite,`Grupo «${gn}»`),limiteId:g.limite_id?slug(g.limite_id):'',...links(g),tareas:[]};
    if(tipo==='recurrente'){
      G.minSem=+g.minutos_por_semana||0;G.bloque=+g.minutos_por_bloque||60;G.det=String(g.detalle||'');
      if(G.minSem<=0)e.push(`Grupo recurrente «${gn}»: falta «minutos_por_semana».`);
      if(tids.has(gid))e.push(`Identificador repetido: «${gid}».`);tids.add(gid);
    }else if(tipo==='diaria'){
      G.minDia=Math.max(0,+g.minutos_por_dia||0);G.det=String(g.detalle||'');
      if(G.minDia<=0)e.push(`Grupo diaria «${gn}»: falta «minutos_por_dia» mayor que 0.`);
      if(tids.has(gid))e.push(`Identificador repetido: «${gid}».`);tids.add(gid);
    }else{
      if(!Array.isArray(g.tareas)||!g.tareas.length)e.push(`Grupo «${gn}»: falta la lista «tareas».`);
      (g.tareas||[]).forEach((t,ti)=>{
        const tn=t.nombre||('Tarea '+(ti+1)),tid=slug(t.id||(gid+'-'+tn));
        if(tids.has(tid))e.push(`Identificador de tarea repetido: «${tid}».`);tids.add(tid);
        const pd=+t.minutos_por_dia||0,min=pd>0?0:+t.minutos;
        if(!(pd>0)&&!(min>0))e.push(`Tarea «${tn}» de «${gn}»: pon «minutos» (una vez) o «minutos_por_dia» (cada día hasta acabarla), mayor que 0.`);
        const T={id:tid,nombre:String(tn),det:String(t.detalle||''),min:min||0,limite:dt(t.fecha_limite,`Tarea «${tn}»`),limiteId:t.limite_id?slug(t.limite_id):'',...links(t),dep:(Array.isArray(t.depende_de)?t.depende_de:[]).map(slug)};
        if(pd>0){T.minDia=pd;const de=dt(t.desde,`Tarea «${tn}»`);if(de)T.desde=de}
        if(t.prioridad!==undefined)T.prio=lv(t.prioridad,G.prio);
        if(t.dep_ok)T.dep_ok=true;
        G.tareas.push(T);T.dep.forEach(x=>deps.push([tid,x,tn]));
      });
    }
    s.grupos.push(G);
  });
  deps.forEach(([t,x,tn])=>{if(!tids.has(x))e.push(`Tarea «${tn}»: depende de «${x}», que no existe en esta asignatura.`)});
  const g=new Map();deps.forEach(([t,x])=>{if(!g.has(t))g.set(t,[]);g.get(t).push(x)});
  const seen=new Set(),path=new Set(),cyc=n=>{if(path.has(n))return true;if(seen.has(n))return false;seen.add(n);path.add(n);const r=(g.get(n)||[]).some(cyc);path.delete(n);return r};
  if([...g.keys()].some(cyc))e.push('Las dependencias forman un círculo: ninguna tarea podría empezar.');
  return e.length?{ok:false,errors:e}:{ok:true,sub:s};
}
function emptyProgress(){return {lvl:{},mins:{},done:{},real:{},pin:{},later:{},norit:{},target:'',pct:0,activa:true}}
function emptySub(nombre,limite,tipo){
  const f=isDate(limite)?limite:'';
  if(tipo==='trabajo')return migrateSub({id:slug(nombre),nombre:String(nombre).trim(),tipo:'trabajo',prio:2,minDia:0,notas:'',grupos:[],creditos:0,materia:'',bloques:[],caminos:[],
    pruebas:[{id:'entrega',nombre:'Entrega',tipo:'entrega',semana:0,fecha:f,det:'',bloques:[],partes:[],peso:100,notaMin:null}],v:5});
  return migrateSub({id:slug(nombre),nombre:String(nombre).trim(),tipo:tipo==='proyecto'?'proyecto':'asignatura',limite:f,prio:2,minDia:0,notas:'',grupos:[],horasSem:0});
}
/* Materia: lo que no es proyecto ni trabajo. */
const isMateria=s=>!!s&&s.tipo!=='proyecto'&&s.tipo!=='trabajo';
/* Clases del horario cuya materia aún no está creada: {sid, nombre, cuat, clases}. */
function pendingFromCal(S){
  const out=new Map();
  for(const h of (S.app.cal&&S.app.cal.horarios)||[])for(const c of h.clases||[]){
    if(S.subs[c.sid]||matchSub(S,c.sid))continue;
    if(!out.has(c.sid))out.set(c.sid,{sid:c.sid,nombre:c.nombre||(c.sid.charAt(0).toUpperCase()+c.sid.slice(1).replace(/-/g,' ')),cuat:h.cuatrimestre||'',clases:[]});
    const o=out.get(c.sid);if(!o.clases.some(x=>x.dia===c.dia&&x.ini===c.ini))o.clases.push(c);
  }
  return [...out.values()];
}
function taskCount(s){return s.grupos.reduce((a,g)=>a+(g.tipo==='recurrente'||g.tipo==='diaria'?1:(g.tareas||[]).length),0)}
function subState(S,s,today){
  if(s.activa===false)return 'pausa';
  if(finished(S,s,today))return 'terminada';
  return taskCount(s)>0?'activa':'sin-tareas';
}
function addManual(S,sid,o,now){
  const s=S.subs[sid];let g=s.grupos.find(x=>x.manual);
  if(!g){g={id:'manuales',nombre:'Añadidas a mano',tipo:'bloque',prio:s.prio,freq:'',sim:false,limite:'',tareas:[],manual:true};s.grupos.push(g)}
  const id='m-'+now.toString(36),t={id,nombre:String(o.nombre||'Tarea').trim(),det:o.det||'',min:+o.min||0,limite:'',dep:[],prio:o.prio??s.prio,manual:true};
  if(o.prueba)t.prueba=o.prueba;if(o.tema)t.tema=o.tema;if(o.tipoT)t.tipoT=o.tipoT;
  if(o.extra)t.extra=true;
  if(+o.minDia>0){t.min=0;t.minDia=+o.minDia;if(isDate(o.desde))t.desde=o.desde}
  g.tareas.push(t);return sid+'/'+id;
}
function removeManual(S,key){
  const [sid,id]=key.split('/'),s=S.subs[sid],g=s&&s.grupos.find(x=>x.manual);if(!g)return;
  g.tareas=g.tareas.filter(t=>t.id!==id);delete s.done[key];delete s.real[key];delete s.mins[key];delete s.lvl[key];
  if(!g.tareas.length)s.grupos=s.grupos.filter(x=>x!==g);
}
function taskIndex(s){const m=new Map();s.grupos.filter(g=>!g.manual).forEach(g=>{if(g.tipo==='recurrente')m.set(g.id,{nombre:g.nombre,min:g.minSem,g:g.nombre});else if(g.tipo==='diaria')m.set(g.id,{nombre:g.nombre,min:g.minDia,g:g.nombre});else(g.tareas||[]).forEach(t=>m.set(t.id,{nombre:t.nombre,min:t.min||t.minDia,g:g.nombre}))});return m}
function diffSub(old,nw){
  const a=old?taskIndex(old):new Map(),b=taskIndex(nw),added=[],removed=[],changed=[];
  for(const [k,v] of b){const o=a.get(k);if(!o)added.push(v.nombre);else if(o.min!==v.min)changed.push(`${v.nombre}: ${o.min} → ${v.min} min`)}
  for(const [k,v] of a)if(!b.has(k)){const key=old.id+'/'+k;removed.push({nombre:v.nombre,done:!!(old.done&&old.done[key])})}
  return {added,removed,changed,keep:[...b.keys()].filter(k=>a.has(k)).length};
}
/* Al actualizar con un texto nuevo, lo que ya tiene trabajo no se pierde: las tareas hechas,
   con tiempo estudiado o con minutos reales que el texto nuevo ya no trae se quedan en su grupo
   (o en el suyo de antes si el grupo tampoco viene). Las diarias acabadas, igual. */
function keepWorked(S,old,grupos,all=false){
  if(!old)return grupos;
  const sid=old.id,st=segsByKey(S),worked=k=>all||!!((old.done||{})[k]||(old.real||{})[k]||(st[k]&&st[k].d+st[k].r>0)||Object.keys(st).some(x=>x.startsWith(k+'@')));
  const ng=grupos.map(g=>({...g,tareas:[...(g.tareas||[])]})),ids=new Set(ng.flatMap(g=>g.tareas.map(t=>t.id)).concat(ng.map(g=>g.id)));
  for(const g of old.grupos||[]){
    if(g.manual)continue;
    const n=ng.find(x=>x.id===g.id);
    if(g.tipo==='recurrente'||g.tipo==='diaria'){if(!n&&worked(sid+'/'+g.id)){ng.push({...g});ids.add(g.id)}continue}
    const kt=(g.tareas||[]).filter(t=>!ids.has(t.id)&&worked(sid+'/'+t.id));
    if(!kt.length)continue;
    if(n)n.tareas.push(...kt);else ng.push({...g,tareas:kt});
    kt.forEach(t=>ids.add(t.id));
  }
  return ng;
}
function applySub(S,nw,keepAll=false){
  const old=S.subs[nw.id],base=old?{lvl:old.lvl,mins:old.mins,done:old.done,real:old.real,pin:old.pin||{},later:old.later||{},norit:old.norit||{},target:old.target,pct:old.pct,activa:old.activa}:emptyProgress();
  if(old){const b=taskIndex(nw);for(const k of Object.keys(base.mins)){const id=k.split('/').slice(1).join('/');if(!b.has(id))delete base.mins[k]}}
  const man=old?old.grupos.filter(g=>g.manual):[];
  const n=migrateSub({...nw,...base,minH:nw.minDia||(old&&old.minH)||0,grupos:[...keepWorked(S,old,nw.grupos,keepAll),...man]});
  /* Si ya tenía ficha (texto nuevo), un texto antiguo solo cambia las tareas. */
  if(old&&old.v>=5&&((old.bloques||[]).length||(old.caminos||[]).some(c=>c.id!=='todas')))for(const f of ['pruebas','bloques','caminos','camino','creditos','cuat','codigo','profesores','notasP','fechas','hago','extraMax','horasSem'])if(old[f]!==undefined)n[f]=old[f];
  else if(old)for(const f of ['cuat','creditos','notasP','fechas','hago','horasSem','camino'])if(old[f]!==undefined&&(n[f]===undefined||n[f]===''||n[f]===0||(typeof n[f]==='object'&&!Object.keys(n[f]).length)))n[f]=old[f];
  S.subs[nw.id]=n;
  if(!S.app.order.includes(nw.id))S.app.order.push(nw.id);
}

/* ---------- Modelo nuevo (versión 3 de la app, datos v5) ----------
   Asignatura: ficha (créditos, cuatrimestre, profesores), temario en bloques y temas, pruebas,
   caminos (formas de aprobar) y el progreso de siempre. Además: camino elegido (camino), notas
   ({prueba: nota}), fechas reales ({prueba: AAAA-MM-DD}) y trabajos voluntarios que haces (hago).
   Proyecto: tipo 'proyecto', horas por semana (horasSem) e hitos (pruebas de tipo 'hito'). */
const MARGEN=3,REPASO_MIN=60,RESCATE=1.2,EXAM_TIPOS=['parcial','final','test','oral','examen'];
const PRUEBA_TIPOS=['parcial','final','trabajo','entrega','practicas','laboratorio','oral','test','hito'];
const num=(v,d=0)=>{const n=+String(v??'').replace(',','.');return Number.isFinite(n)?n:d};

/* Texto nuevo de la IA (hoja-carga/2): calendario, asignatura (ficha), tareas o proyecto. */
function parseV2(o){
  const t=o.tipo;
  if(t==='calendario')return normCal(o);
  if(t==='asignatura'||t==='proyecto'||t==='trabajo')return normFicha(o.asignatura||o.proyecto||o.trabajo||o,t);
  if(t==='tareas'){
    if(!o.asignatura)return {ok:false,errors:['Falta «asignatura»: el identificador de la asignatura de estas tareas.']};
    const r=normalize({nombre:String(o.asignatura),grupos:o.grupos});
    return r.ok?{ok:true,kind:'tareas',sid:slug(o.asignatura),grupos:r.sub.grupos}:r;
  }
  return {ok:false,errors:[`Tipo de texto desconocido: «${t}». Usa calendario, asignatura, proyecto, trabajo o tareas.`]};
}
function normFicha(a,tipo){
  const e=[],dt=(v,w)=>{if(!v)return '';if(!isDate(v)){e.push(`${w}: la fecha «${v}» debe ir como AAAA-MM-DD.`);return ''}return v};
  if(!a.nombre)e.push('Falta el nombre.');
  const s={id:slug(a.id||a.nombre),nombre:String(a.nombre||''),tipo:tipo==='proyecto'||tipo==='trabajo'?tipo:'asignatura',prio:2,notas:String(a.notas||a.resumen||''),grupos:[],v:5};
  if(s.tipo==='trabajo'){
    /* Trabajo: encargo corto con una entrega; sus tareas pueden venir en el mismo texto. */
    const en=a.entrega||{};s.creditos=0;s.materia=a.materia?slug(a.materia):'';s.bloques=[];s.caminos=[];
    s.pruebas=[{id:'entrega',nombre:String(en.nombre||'Entrega'),tipo:'entrega',semana:0,fecha:dt(en.fecha,'Entrega'),det:String(en.detalle||''),bloques:[],partes:[],peso:100,notaMin:null}];
    if(Array.isArray(a.tareas)&&a.tareas.length){const r=normalize({nombre:s.nombre||'Trabajo',grupos:[{id:'tareas',nombre:'Tareas',tipo:'bloque',prueba:'entrega',tareas:a.tareas}]});if(!r.ok)e.push(...r.errors);else s.grupos=r.sub.grupos}
    return e.length?{ok:false,errors:e}:{ok:true,kind:'ficha',subs:[s]};
  }
  if(s.tipo==='proyecto'){
    s.horasSem=Math.max(0,num(a.horas_semana));s.creditos=0;
    s.pruebas=(Array.isArray(a.hitos)?a.hitos:[]).map((h,i)=>({id:slug(h.id||h.nombre||'hito-'+(i+1)),nombre:String(h.nombre||'Hito '+(i+1)),tipo:'hito',fecha:dt(h.fecha,'Hito «'+(h.nombre||i+1)+'»'),det:String(h.detalle||''),final:!!h.final,bloques:[],peso:0}));
    s.bloques=[];s.caminos=[];
    if(Array.isArray(a.grupos)&&a.grupos.length){const r=normalize({nombre:s.nombre||'Clase',grupos:a.grupos});if(!r.ok)e.push(...r.errors);else s.grupos=r.sub.grupos}
    return e.length?{ok:false,errors:e}:{ok:true,kind:'ficha',subs:[s]};
  }
  Object.assign(s,{codigo:String(a.codigo||''),creditos:Math.max(0,num(a.creditos)),curso:a.curso??'',cuatN:a.cuatrimestre??'',caracter:String(a.caracter||''),
    profesores:(Array.isArray(a.profesores)?a.profesores:[]).map(p=>({nombre:String(p.nombre||''),correo:String(p.correo||''),despacho:String(p.despacho||'')})),
    extraMax:num(a.extra_max)});
  const bids=new Set();
  s.bloques=(Array.isArray(a.bloques)?a.bloques:[]).map((b,i)=>{const id=String(b.id||'b'+(i+1));bids.add(id);
    return {id,nombre:String(b.nombre||'Bloque '+(i+1)),temas:(Array.isArray(b.temas)?b.temas:[]).map((t,j)=>({id:String(t.id||id+'.'+(j+1)),nombre:String(t.nombre||'Tema '+(j+1)),semanas:(Array.isArray(t.semanas)?t.semanas:[]).map(Number).filter(Number.isFinite)}))}});
  const pids=new Set();
  s.pruebas=(Array.isArray(a.pruebas)?a.pruebas:[]).map((p,i)=>{
    const id=slug(p.id||p.nombre||'prueba-'+(i+1));if(pids.has(id))e.push(`Hay dos pruebas con el identificador «${id}».`);pids.add(id);
    const bl=(Array.isArray(p.bloques)?p.bloques:[]).map(String),partes=(Array.isArray(p.partes)?p.partes:[]).map(x=>({bloques:(x.bloques||[]).map(String),peso:num(x.peso_pct)}));
    [...bl,...partes.flatMap(x=>x.bloques)].forEach(b=>{if(bids.size&&!bids.has(b))e.push(`Prueba «${p.nombre||id}»: el bloque «${b}» no está en el temario.`)});
    const q={id,nombre:String(p.nombre||id),tipo:PRUEBA_TIPOS.includes(p.tipo)?p.tipo:'parcial',semana:+p.semana||0,fecha:dt(p.fecha,'Prueba «'+(p.nombre||id)+'»'),dur:+p.duracion_min||0,
      bloques:bl,partes,evaluacion:String(p.evaluacion||''),convocatoria:String(p.convocatoria||''),peso:p.peso_pct===undefined?(partes.length?partes.reduce((a,x)=>a+x.peso,0):100):num(p.peso_pct),
      notaMin:p.nota_minima===undefined?null:num(p.nota_minima),notaMedia:p.nota_media===undefined?null:num(p.nota_media)};
    if(p.libera)q.libera={nota:num(p.libera.nota,5),hasta:String(p.libera.hasta||'')};
    if(p.compensa)q.compensa={nota:num(p.compensa.nota,4),solo:String(p.compensa.solo||'')};
    if(p.voluntario){q.voluntario=true;q.puntos=num(p.puntos_extra);q.peso=0}
    if(p.entrega)q.fecha=dt(p.entrega,'Entrega de «'+(p.nombre||id)+'»')||q.fecha;
    return q;
  });
  s.caminos=(Array.isArray(a.caminos)?a.caminos:[]).map((c,i)=>{const id=slug(c.id||c.nombre||'camino-'+(i+1)),ps=(c.pruebas||[]).map(slug);
    ps.forEach(x=>{if(!pids.has(x))e.push(`Camino «${c.nombre||id}»: la prueba «${x}» no existe.`)});
    return {id,nombre:String(c.nombre||id),pruebas:ps,nota:String(c.nota||''),siNo:c.si_no_apruebas?slug(c.si_no_apruebas):''}});
  if(!s.pruebas.length)e.push('Falta la lista «pruebas».');
    if(Array.isArray(a.grupos)&&a.grupos.length){const r=normalize({nombre:s.nombre||'Clase',grupos:a.grupos});if(!r.ok)e.push(...r.errors);else s.grupos=r.sub.grupos}
  return e.length?{ok:false,errors:e}:{ok:true,kind:'ficha',subs:[s]};
}
function normCal(o){
  const e=[],dt=(v,w)=>{if(!v)return '';if(!isDate(v)){e.push(`${w}: la fecha «${v}» debe ir como AAAA-MM-DD.`);return ''}return v};
  const rg=(x,w)=>x?{desde:dt(x.desde,w),hasta:dt(x.hasta,w)}:null;
  const cuats=(Array.isArray(o.cuatrimestres)?o.cuatrimestres:[]).map((c,i)=>({id:String(c.id||(o.curso||'')+'-'+(i+1)),nombre:String(c.nombre||'Cuatrimestre '+(i+1)),
    semana1:dt(c.semana_1,'Cuatrimestre '+(i+1)),finClases:dt(c.fin_clases,'Cuatrimestre '+(i+1)),examenes:rg(c.examenes,'Exámenes'),extra:rg(c.extraordinarios,'Extraordinarios')}));
  if(!cuats.length)e.push('Falta la lista «cuatrimestres».');
  const DIAS=['lunes','martes','miercoles','jueves','viernes','sabado','domingo'],wd=x=>DIAS.indexOf(slug(x));
  const dias=(Array.isArray(o.dias)?o.dias:[]).map((d,i)=>{const r={tipo:String(d.tipo||''),nombre:String(d.nombre||'')};
    if(d.fecha)r.desde=r.hasta=dt(d.fecha,'Día '+(i+1));else{r.desde=dt(d.desde,'Día '+(i+1));r.hasta=dt(d.hasta,'Día '+(i+1))}
    if(d.dia!==undefined){r.dia=wd(d.dia);if(r.dia<0)e.push(`Día ${i+1}: «${d.dia}» no es un día de la semana.`)}
    if(d.asignatura)r.sid=slug(d.asignatura);if(d.inicio)r.ini=d.inicio;if(d.fin)r.fin=d.fin;if(d.aula)r.aula=String(d.aula);
    return r}).filter(d=>d.desde);
  const horarios=(Array.isArray(o.horarios)?o.horarios:[]).map((h,i)=>({cuat:String(h.cuatrimestre||cuats[0]?.id||''),desde:dt(h.desde,'Horario '+(i+1)),hasta:dt(h.hasta,'Horario '+(i+1)),
    clases:(Array.isArray(h.clases)?h.clases:[]).map((c,j)=>{const d=wd(c.dia);if(d<0)e.push(`Horario ${i+1}, clase ${j+1}: «${c.dia}» no es un día de la semana.`);if(toMin(c.inicio)===null||toMin(c.fin)===null)e.push(`Horario ${i+1}, clase ${j+1}: pon inicio y fin como HH:MM.`);
      return {sid:slug(c.asignatura),nombre:String(c.nombre||''),dia:d,ini:c.inicio,fin:c.fin,tipo:String(c.tipo||''),aula:String(c.aula||'')}})}));
  return e.length?{ok:false,errors:e}:{ok:true,kind:'cal',cal:{curso:String(o.curso||''),cuats,dias,horarios}};
}
/* Busca la asignatura de un identificador del calendario o de un texto de tareas: por id,
   por nombre y, si no, la que empieza igual. */
function matchSub(S,id){
  if(!id)return '';if(S.subs[id])return id;
  const all=Object.keys(S.subs),byName=all.find(k=>slug(S.subs[k].nombre)===id);if(byName)return byName;
  return all.find(k=>id.startsWith(k)||k.startsWith(id)||slug(S.subs[k].nombre).startsWith(id)||id.startsWith(slug(S.subs[k].nombre)))||'';
}
/* Ficha nueva: cambia la ficha y deja tareas y progreso. */
function applyFicha(S,f){
  const id=matchSub(S,f.id)||f.id,old=S.subs[id];
  const keep=old?{...old}:{...emptyProgress(),grupos:[],prio:2};
  const c=f.cuatN&&(S.app.cuats||[]).filter(x=>String(x.id).endsWith('-'+f.cuatN)).sort((a,b)=>a.id<b.id?1:-1)[0];
  const n={...keep,...f,id,grupos:keep.grupos&&keep.grupos.length?keep.grupos:(f.grupos||[]),prio:keep.prio??2,cuat:keep.cuat||(c?c.id:'')};
  if(old&&old.nombre)n.nombre=f.nombre||old.nombre;
  n.camino=old&&old.camino&&(f.caminos||[]).some(x=>x.id===old.camino)?old.camino:((f.caminos||[])[0]||{}).id||'';
  delete n.cuatN;
  S.subs[id]=migrateSub(n);if(!S.app.order.includes(id))S.app.order.push(id);
  return id;
}
/* Tareas por tema: añade o cambia solo los grupos que trae; el resto queda. */
function applyTareas(S,sid,grupos,keepAll=false){
  const s=S.subs[sid];if(!s)return false;
  const ids=new Set(grupos.map(g=>g.id)),man=s.grupos.filter(g=>g.manual),kept=s.grupos.filter(g=>!g.manual&&!ids.has(g.id));
  const pos=new Map(s.grupos.map((g,i)=>[g.id,i]));
  const back=keepWorked(S,{...s,grupos:s.grupos.filter(g=>ids.has(g.id))},grupos,keepAll);
  const all=[...kept,...back].sort((a,b)=>(pos.has(a.id)?pos.get(a.id):1e6)-(pos.has(b.id)?pos.get(b.id):1e6));
  const tids=new Set(all.flatMap(g=>(g.tareas||[]).map(t=>t.id)).concat(all.filter(g=>g.tipo==='recurrente'||g.tipo==='diaria').map(g=>g.id)));
  for(const k of Object.keys(s.mins||{})){const id=k.split('/').slice(1).join('/').split('@')[0];if(!tids.has(id)&&!man.some(g=>g.tareas.some(t=>t.id===id)))delete s.mins[k]}
  s.grupos=[...all,...man];return true;
}
/* Calendario: cuatrimestres (por id) y el calendario de clases del curso. */
function applyCal(S,cal){
  const cs=S.app.cuats||[];
  for(const c of cal.cuats){const i=cs.findIndex(x=>x.id===c.id);if(i>=0)cs[i]=c;else cs.push(c)}
  S.app.cuats=cs.sort((a,b)=>(a.semana1||'')<(b.semana1||'')?-1:1);
  S.app.cal={curso:cal.curso,dias:cal.dias,horarios:cal.horarios.map(h=>({...h,clases:h.clases.map(c=>({...c,sid:matchSub(S,c.sid)||c.sid}))}))};
  for(const sid of Object.keys(S.subs)){const s=S.subs[sid];if(s.tipo!=='proyecto'&&!s.cuat&&s.cuatN){const c=cs.filter(x=>String(x.id).endsWith('-'+s.cuatN)).pop();if(c)s.cuat=c.id}}
}
/* Asignatura de datos antiguos al modelo nuevo. Se puede ejecutar varias veces.
   - Las fechas límite pasan a pruebas; los grupos y tareas que apuntaban a una van a esa prueba.
   - «Mínimo al día» pasa de minDia a minH para no confundirlo con el rato al día de una tarea.
   - Sin caminos, uno con todas las pruebas. */
function migrateSub(s){
  if(!s||typeof s!=='object')return s;
  const maps=()=>{for(const f of ['notasP','fechas','hago','lvl','mins','done','real','pin','later','norit'])if(!s[f]||typeof s[f]!=='object')s[f]={};return s};
  if(s.v>=5&&Array.isArray(s.pruebas)&&Array.isArray(s.caminos))return maps();
  s.pruebas=Array.isArray(s.pruebas)?s.pruebas:[];s.bloques=Array.isArray(s.bloques)?s.bloques:[];s.caminos=Array.isArray(s.caminos)?s.caminos:[];
  const lims=Array.isArray(s.limites)&&s.limites.length?s.limites:(isDate(s.limite)?[{id:'examen',nombre:'Fecha límite',fecha:s.limite,empezarAntes:0}]:[]);
  for(const l of lims)if(!s.pruebas.some(p=>p.id===l.id))s.pruebas.push({id:l.id,nombre:l.nombre||'Fecha límite',tipo:'final',semana:0,fecha:l.fecha,bloques:[],partes:[],peso:100,notaMin:null,empezarAntes:+l.empezarAntes||0});
  const first=lims[0]&&lims[0].id;
  for(const g of s.grupos||[]){
    if(g.limiteId&&!g.prueba)g.prueba=g.limiteId;delete g.limiteId;
    for(const t of g.tareas||[]){if(t.limiteId&&!t.prueba)t.prueba=t.limiteId;delete t.limiteId}
    if(!g.prueba&&!g.tema&&!g.bloque&&first&&lims.length>1&&!g.manual)g.prueba=first;
  }
  if(s.minH===undefined){s.minH=+s.minDia||0}
  delete s.minDia;delete s.limite;delete s.limites;
  if(s.tipo!=='proyecto'&&!s.caminos.length&&s.pruebas.length>1)s.caminos=[{id:'todas',nombre:'Todas las pruebas',pruebas:s.pruebas.filter(p=>!p.voluntario).map(p=>p.id),nota:'',siNo:''}];
  if(!s.camino&&s.caminos[0])s.camino=s.caminos[0].id;
  s.creditos=+s.creditos||0;s.cuat=s.cuat||'';s.notas=s.notas||'';
  s.v=5;return maps();
}

/* Pruebas: fecha, camino y a qué prueba va cada tarea. */
function cuatOf(S,s){return (S.app.cuats||[]).find(c=>c.id===s.cuat)||null}
/* Fecha de una prueba: la real si la pusiste; si no, la de la ficha; si solo hay semana, el
   viernes de esa semana (aproximada); los finales sin fecha, el primer día de su periodo de
   exámenes (aproximada). */
function pDate(S,s,p){
  const f=s.fechas&&s.fechas[p.id];if(isDate(f))return {d:f,aprox:false};
  if(isDate(p.fecha))return {d:p.fecha,aprox:false};
  const c=cuatOf(S,s);
  if(c&&p.semana&&isDate(c.semana1))return {d:addDays(monday(c.semana1),(p.semana-1)*7+4),aprox:true};
  if(c&&p.tipo==='final'){const r=p.convocatoria==='extraordinaria'?c.extra:c.examenes;if(r&&isDate(r.desde))return {d:r.desde,aprox:true}}
  return {d:'',aprox:true};
}
function caminoOf(s){const cs=s.caminos||[];return cs.find(c=>c.id===s.camino)||cs[0]||null}
/* Pruebas por las que pasa tu camino, en orden: las del camino y luego, si no apruebas, las
   siguientes (si_no_apruebas, encadenado). Sin caminos: todas las no voluntarias. */
function pathOf(s){
  const ps=s.pruebas||[],cs=s.caminos||[],c=caminoOf(s);
  if(!c)return ps.filter(p=>!p.voluntario).map(p=>p.id);
  const out=[...c.pruebas];let nx=c.siNo,g=6;
  while(nx&&g--&&!out.includes(nx)){out.push(nx);const c2=cs.find(x=>x.pruebas.includes(nx));nx=c2?c2.siNo:''}
  return out;
}
const evalB=(p,b)=>!b||(p.bloques||[]).includes(b)||(p.partes||[]).some(x=>x.bloques.includes(b))||(!(p.bloques||[]).length&&!(p.partes||[]).length);
const pesoB=(p,b)=>{if(p.voluntario)return (p.puntos||0)*10;const x=b&&(p.partes||[]).find(y=>y.bloques.includes(b));return x?x.peso:(p.peso??100)};
/* ¿Con la nota de esa prueba liberas el bloque? true, false o null (sin nota). 'x' es «no lleva
   nota» (una entrega o una fecha límite ya cumplida): cuenta como superada. Con «compensa»,
   una nota entre compensa y libera vale si ya tienes todas las del camino y la media llega a 5. */
function passes(s,p){
  const n=s.notasP&&s.notasP[p.id];if(n===undefined||n===null||n==='')return null;if(n==='x')return true;
  const thr=p.libera?p.libera.nota:(p.notaMin??5);if(+n>=thr)return true;
  if(p.compensa&&+n>=p.compensa.nota){const c=caminoOf(s);if(!c)return false;const ps=c.pruebas.map(id=>(s.pruebas||[]).find(x=>x.id===id)).filter(Boolean);
    if(ps.some(x=>s.notasP[x.id]===undefined))return false;const w=ps.reduce((a,x)=>a+(x.peso||0),0);return w>0&&ps.reduce((a,x)=>a+(+s.notasP[x.id])*(x.peso||0),0)/w>=5}
  return false;
}
/* Trabajo voluntario entregado: puntos que suma con su nota (de 0 a 10, proporcional a sus
   puntos). null si aún no está entregado o no tiene nota. */
function extraPts(s,p){const n=s.notasP&&s.notasP[p.id];if(n===undefined||n===null||n===''||n==='x')return null;return Math.round((p.puntos||0)*(+n)/10*100)/100}
/* Recorre el camino para un bloque (o para toda la asignatura si no hay bloque): la primera
   prueba que no ha pasado es su objetivo; una aprobada lo libera; una pasada sin nota se pide. */
function walk(S,s,b,today){
  const ps=s.pruebas||[],asks=[];
  for(const id of pathOf(s)){
    const p=ps.find(x=>x.id===id);if(!p||p.voluntario||!evalB(p,b))continue;
    const r=passes(s,p);if(r===true)return {lib:true,asks};if(r===false)continue;
    const d=pDate(S,s,p);if(d.d&&d.d<today){asks.push(p);continue}
    return {p,d,asks};
  }
  return {asks};
}
/* Resolución de una tarea: devuelve límite (antes del margen), desde cuándo, prueba e
   importancia (créditos × % de esa prueba). out: liberada o voluntaria que no haces. */
function resolver(S,s,today){
  const cache=new Map(),cred=+s.creditos||6,bOf=t=>{for(const b of s.bloques||[])if((b.temas||[]).some(x=>x.id===t))return b.id;return ''};
  const res=(p,b,d)=>{const ex=EXAM_TIPOS.includes(p.tipo),mg=d.d&&ex?addDays(d.d,-MARGEN):'',lim=d.d?(ex&&!(today&&today>=mg)?mg:d.d):'',nb=d.d&&p.empezarAntes?addDays(d.d,-p.empezarAntes):'';
    return {lim,nb,date:d.d,aprox:d.aprox,pid:p.id,pName:p.nombre,ex,imp:cred*pesoB(p,b)/100}};
  return ref=>{
    const b=ref.bloque||bOf(ref.tema)||'',k=(ref.prueba||'')+'|'+b;if(cache.has(k))return cache.get(k);
    let r={lim:'',nb:'',pid:'',imp:cred};
    const ps=s.pruebas||[],dp=ref.prueba&&ps.find(x=>x.id===ref.prueba);
    if(dp){
      if(dp.voluntario&&!(s.hago&&s.hago[dp.id]))r={out:true,why:'voluntario'};
      else if(dp.voluntario&&passes(s,dp)!==null)r={out:true,why:'entregado'};
      else if(passes(s,dp)===true&&!dp.voluntario&&dp.tipo!=='hito')r={out:true,why:'liberado'};
      else r=res(dp,b,pDate(S,s,dp));
    }else if(ps.length){const w=walk(S,s,b,today);if(w.lib)r={out:true,why:'liberado'};else if(w.p)r=res(w.p,b,w.d)}
    cache.set(k,r);return r;
  };
}
/* Última fecha de las pruebas de tu camino que quedan (para saber hasta dónde planificar). */
function subEnd(S,s,today){let e='';for(const id of pathOf(s)){const p=(s.pruebas||[]).find(x=>x.id===id);const d=p&&pDate(S,s,p).d;if(d&&d>=today&&d>e&&passes(s,p)!==true)e=d}return e}
/* Pruebas ya pasadas sin nota en tu camino: la app te pide la nota. */
function pendingGrades(S,today){
  const out=[];
  for(const sid of S.app.order){
    const s=S.subs[sid];if(!s||!isMateria(s)||s.activa===false||!(s.pruebas||[]).length)continue;
    const bs=(s.bloques||[]).length?s.bloques.map(b=>b.id):[''],seen=new Set();
    for(const b of bs)for(const p of walk(S,s,b,today).asks)if(!seen.has(p.id)){seen.add(p.id);out.push({sid,p,d:pDate(S,s,p).d})}
  }
  return out;
}
/* Aprobada: todos los bloques liberados (o, sin bloques, todas las pruebas del camino). */
function passed(S,s,today){
  if(!(s.pruebas||[]).length)return false;
  if((s.bloques||[]).length)return s.bloques.every(b=>walk(S,s,b.id,today).lib);
  const c=caminoOf(s);return !!c&&c.pruebas.every(id=>{const p=s.pruebas.find(x=>x.id===id);return p&&passes(s,p)===true});
}
/* Terminada: a mano, o pasado su cuatrimestre (hasta la extraordinaria si aún no está aprobada). */
function finished(S,s,today){
  if(s.terminada)return true;
  if(s.tipo==='trabajo'){const p=(s.pruebas||[])[0],d=p?pDate(S,s,p).d:'';return !!d&&today>d}
  const c=cuatOf(S,s);if(!c)return false;
  const ok=passed(S,s,today),end=(!ok&&c.extra&&c.extra.hasta)||(c.examenes&&c.examenes.hasta)||c.finClases;
  return !!end&&today>end;
}

/* Unir asignaturas que son la misma (p. ej. «Diseño Gráfico Parcial 1» y «Diseño Gráfico
   Final»): propuesta por el nombre, y la unión con todo su progreso y sus tramos. */
const PART_WORDS=new Set('parcial final pei peis examen ex eo ordinaria extraordinaria extra prueba control entrega trabajo practica practicas laboratorio lab test global progresiva primer primera segundo segunda tercer'.split(' '));
/* Nombre sin la parte que dice qué prueba es: «Diseño Gráfico Parcial 1» → «Diseño Gráfico». */
function cutName(n){const w=String(n||'').trim().split(/\s+/),i=w.findIndex((x,j)=>j>0&&PART_WORDS.has(slug(x).replace(/\d+$/,'')));return i>0?w.slice(0,i).join(' '):w.join(' ')}
function baseName(n){return slug(cutName(n))}
function mergeProposal(S){
  const by=new Map();
  for(const id of S.app.order){const s=S.subs[id];if(!isMateria(s))continue;const b=baseName(s.nombre);if(!b)continue;if(!by.has(b))by.set(b,[]);by.get(b).push(id)}
  return [...by.entries()].filter(([,ids])=>ids.length>1).map(([b,ids])=>{
    const keep=ids.find(id=>cutName(S.subs[id].nombre)===S.subs[id].nombre.trim())||ids[0];
    return {keep,ids,nombre:cutName(S.subs[keep].nombre)};
  });
}
function mergeSubs(S,keep,ids,nombre){
  const K=S.subs[keep];if(!K)return;migrateSub(K);
  /* La prueba genérica de la que se queda toma el nombre de lo que la distinguía («Parcial 1»). */
  const ks=K.nombre.trim().slice(cutName(K.nombre).length).trim();
  if(ks)for(const p of K.pruebas)if(p.nombre==='Fecha límite')p.nombre=ks;
  const gnames=new Set(K.grupos.map(g=>g.nombre));
  const used=new Set([...K.grupos.map(g=>'g:'+g.id),...K.grupos.flatMap(g=>(g.tareas||[]).map(t=>t.id)),...K.pruebas.map(p=>'p:'+p.id)]);
  const uniq=(x,pre)=>{let v=x,i=2;while(used.has(pre+v))v=x+'-'+i++;used.add(pre+v);return v};
  const ren=new Map();
  const mapKey=k=>{const at=k.indexOf('@'),base=at<0?k:k.slice(0,at),rest=at<0?'':k.slice(at);return ren.has(base)?ren.get(base)+rest:k};
  for(const oid of ids){
    if(oid===keep)continue;const O=S.subs[oid];if(!O)continue;migrateSub(O);
    const suf=O.nombre.trim().slice(cutName(O.nombre).length).trim()||O.nombre;
    const pmap=new Map();
    for(const p of O.pruebas){const np=uniq(p.id==='examen'?slug(suf)||p.id:p.id,'p:');pmap.set(p.id,np);K.pruebas.push({...p,id:np,nombre:p.nombre==='Fecha límite'?suf:p.nombre})}
    const only=O.pruebas.length===1?pmap.get(O.pruebas[0].id):'';
    for(const g of O.grupos){
      const ng={...g,id:uniq(g.id,'g:'),nombre:gnames.has(g.nombre)&&!g.manual?g.nombre+' · '+suf:g.nombre,tareas:(g.tareas||[]).map(t=>{const nt={...t,id:uniq(t.id,'')};ren.set(oid+'/'+t.id,keep+'/'+nt.id);if(t.prueba)nt.prueba=pmap.get(t.prueba)||t.prueba;return nt})};
      ren.set(oid+'/g:'+g.id,keep+'/g:'+ng.id);if(g.tipo==='recurrente'||g.tipo==='diaria')ren.set(oid+'/'+g.id,keep+'/'+ng.id);
      ng.prueba=g.prueba?pmap.get(g.prueba)||g.prueba:(only&&!g.manual?only:g.prueba);
      if(ng.tareas)ng.tareas.forEach(t=>{t.dep=(t.dep||[]).map(d=>{const r=ren.get(oid+'/'+d);return r?r.split('/').slice(1).join('/'):d})});
      if(g.manual){const m=K.grupos.find(x=>x.manual);if(m){m.tareas.push(...ng.tareas);continue}}
      K.grupos.push(ng);
    }
    for(const f of ['lvl','mins','done','real','pin','later','norit']){K[f]=K[f]||{};for(const [k,v] of Object.entries(O[f]||{}))K[f][mapKey(k)]=v}
    for(const f of ['notasP','fechas','hago']){K[f]=K[f]||{};for(const [k,v] of Object.entries(O[f]||{}))K[f][pmap.get(k)||k]=v}
    if(!K.creditos&&O.creditos)K.creditos=O.creditos;
    for(const k of Object.keys(S.log))for(const x of S.log[k])if(x.a===oid){x.a=keep;x.k=mapKey(x.k||'')}
    for(const d of Object.keys(S.app.dord||{}))S.app.dord[d]=S.app.dord[d].map(mapKey);
    const r=S.app.run;if(r&&r.sid===oid){r.sid=keep;r.key=mapKey(r.key)}
    delete S.subs[oid];S.app.order=S.app.order.filter(x=>x!==oid);
  }
  if(nombre)K.nombre=nombre;
  if(K.pruebas.length>1){const all=K.pruebas.filter(p=>!p.voluntario).map(p=>p.id),c=K.caminos.find(x=>x.id==='todas');if(c)c.pruebas=all;else if(!K.caminos.length)K.caminos=[{id:'todas',nombre:'Todas las pruebas',pruebas:all,nota:'',siNo:''}];if(!K.camino)K.camino=K.caminos[0].id}
}

/* ---------- Clases, asistencia y créditos ----------
   app.cal = {curso, dias, horarios} viene del texto de calendario. Un día de clase sigue el
   horario de su semana salvo: festivo, sin_clases, escuela_abierta o solo_pei (sin clases),
   horario_de (las clases de otro día de la semana), sin_clase y clase_extra (cambios puntuales).
   Asistencia: app.asis[día][clave] = 0 si no fuiste; por defecto se cuenta que fuiste.
   app.asis[día]._ok = 1 cuando ya contestaste. */
const NO_CLASS=['festivo','sin_clases','escuela_abierta','solo_pei'];
function specialDays(S,d){const c=S.app.cal;return c?(c.dias||[]).filter(x=>x.desde<=d&&d<=(x.hasta||x.desde)):[]}
function classesOn(S,d){
  const cal=S.app.cal;if(!cal)return [];
  const sp=specialDays(S,d),off=sp.some(x=>NO_CLASS.includes(x.tipo));
  const hd=sp.find(x=>x.tipo==='horario_de'&&x.dia>=0),wd=hd?hd.dia:weekIdx(d);
  const inCuat=h=>{const c=(S.app.cuats||[]).find(x=>x.id===h.cuat);return !c||((!c.semana1||monday(c.semana1)<=d)&&(!c.finClases||d<=c.finClases))};
  let out=off?[]:(cal.horarios||[]).filter(h=>(!h.desde||h.desde<=d)&&(!h.hasta||d<=h.hasta)&&inCuat(h)).flatMap(h=>h.clases.filter(c=>c.dia===wd));
  for(const x of sp){
    if(x.tipo==='sin_clase')out=out.filter(c=>!(c.sid===x.sid&&(!x.ini||c.ini===x.ini)));
    if(x.tipo==='clase_extra'&&x.sid&&x.ini&&x.fin)out.push({sid:x.sid,dia:wd,ini:x.ini,fin:x.fin,tipo:'extra',aula:x.aula||''});
  }
  return out.map(c=>{const sid=matchSub(S,c.sid)||c.sid,m=Math.max(0,toMin(c.fin)-toMin(c.ini));return {...c,sid,key:sid+'@'+c.ini,mins:m}}).sort((a,b)=>toMin(a.ini)-toMin(b.ini));
}
function attended(S,d,c){const a=(S.app.asis||{})[d];return !(a&&a[c.key]===0)}
/* ¿Hay que preguntar la asistencia de ese día? Si tuvo clases y aún no contestaste. */
function askAsis(S,d){return classesOn(S,d).length>0&&!((S.app.asis||{})[d]||{})._ok}
/* Minutos de clase a los que fuiste por asignatura, de los días hasta «hasta» (incluido).
   desde opcional. Cuenta desde la semana 1 de cada cuatrimestre. */
function classMins(S,hasta,desde){
  const o={},cs=S.app.cuats||[];if(!S.app.cal||!cs.length)return o;
  const start=desde||cs.map(c=>c.semana1&&monday(c.semana1)).filter(Boolean).sort()[0];if(!start)return o;
  for(let d=start;d<=hasta;d=addDays(d,1))for(const c of classesOn(S,d))if(attended(S,d,c))o[c.sid]=(o[c.sid]||0)+c.mins;
  return o;
}
/* Créditos frente a horas dedicadas (clases a las que fuiste + estudio registrado), por
   asignatura. Teóricas = créditos × app.hCred (27 h por crédito por defecto). */
function creditHours(S,today){
  const k=+S.app.hCred||27,cl=classMins(S,today),st={};
  for(const x of allSegs(S))if(x.t==='d'||x.t==='r')st[x.a]=(st[x.a]||0)+(x.e-x.s)/60000;
  return S.app.order.filter(id=>isMateria(S.subs[id])).map(id=>{const s=S.subs[id],cred=+s.creditos||0,teo=cred*k*60,c=cl[id]||0,e=st[id]||0;return {sid:id,nombre:s.nombre,cred,teo,clase:c,estudio:e,total:c+e,pct:teo?(c+e)/teo:0}});
}

function exportSub(s){
  const lv=l=>({1:'alta',2:'media',3:'baja',0:'fuera'})[l];
  const pl=(s.pruebas||[]).map(p=>({id:p.id,nombre:p.nombre,fecha:(s.fechas||{})[p.id]||p.fecha||''})).filter(p=>p.fecha);
  const lims=pl.length>1?{fechas_limite:pl}:{fecha_limite:pl[0]?pl[0].fecha:null};
  return {formato:FORMATO,asignatura:{id:s.id,nombre:s.nombre,tipo:s.tipo,prioridad:lv(s.prio),...lims,notas:s.notas||undefined,minimo_horas_dia:s.minH||undefined,grupos:s.grupos.filter(g=>!g.manual).map(g=>{const gb={id:g.id,nombre:g.nombre,tipo:g.tipo,prioridad:lv(g.prio),...(g.prueba?{limite_id:g.prueba}:{})};if(g.tipo==='recurrente')return{...gb,minutos_por_semana:g.minSem,minutos_por_bloque:g.bloque,detalle:g.det||undefined};if(g.tipo==='diaria')return{...gb,minutos_por_dia:g.minDia,detalle:g.det||undefined};return{...gb,frecuencia:g.freq||undefined,simulacro:g.sim||undefined,fecha_limite:g.limite||undefined,tareas:(g.tareas||[]).map(t=>({id:t.id,nombre:t.nombre,detalle:t.det||undefined,...(t.minDia?{minutos_por_dia:+s.mins[s.id+'/'+t.id]||t.minDia,desde:t.desde||undefined}:{minutos:+s.mins[s.id+'/'+t.id]||t.min}),prioridad:t.prio===undefined?undefined:lv(t.prio),fecha_limite:t.limite||undefined,...(t.prueba?{limite_id:t.prueba}:{}),depende_de:t.dep.length?t.dep:undefined}))}})}};
}

/* Tareas */
function allSegs(S){return Object.keys(S.log).sort().flatMap(k=>S.log[k])}
function weeksOf(S){return [...new Set(S.app.days.map(x=>monday(x.d)))].sort()}
/* Minutos de estudio de cada tarea según el temporizador: {clave: {d, r}}. Los tramos «r» son
   de la antigua fase de revisión y cuentan como estudio de la tarea. */
function segsByKey(S){
  const o={};
  for(const x of allSegs(S)){if(x.t!=='d'&&x.t!=='r')continue;const v=o[x.k]||(o[x.k]={d:0,r:0});v[x.t]+=(x.e-x.s)/60000}
  return o;
}

/* Tiempo de las tareas
   Hay un solo tiempo por tarea en toda la app: el corregido con tu ritmo. Si está empezada,
   en todas partes se ve lo que le queda. Todo sale de times(), que usa buildItems:
   - est: el estimado (el de la IA o el que pusiste en la asignatura).
   - m: el corregido. Igual al estimado en tareas de tiempo fijo (bloques de la semana, tareas
     de cada día y diarias) y en las de fuera del plan.
   - spent: lo ya estudiado (todas las veces que la empezaste).
   - left: lo que queda. Si ya te pasaste del corregido y no está hecha, quedan OVER_LEFT. */
const OVER_LEFT=15;
function times(est,f,spent){
  est=Math.max(0,Math.round(+est||0));
  const m=!est||f===1?est:Math.max(5,Math.round(est*f/5)*5),q=Math.max(0,spent||0);
  const left=!q?m:q>=m?OVER_LEFT:Math.max(5,Math.round(m-q));
  return {est,m,spent:q,left};
}
/* Ritmo por tipo de tarea (ejercicios, examen, bloque y «mano» para las añadidas a mano):
   cuánto tardas de verdad frente al estimado. Siempre activo.
   - Cuentan las tareas de una vez acabadas con tiempo real. Se descartan las raras: menos de
     3 min reales, o un real menor que 0,3 o mayor que 3,5 veces el estimado (dejada en marcha…).
   - Lo reciente pesa más: el peso se reduce a la mitad cada RIT_HALF días antes de la última
     tarea acabada.
   - Con pocos datos se queda cerca de 1: el ritmo de un tipo en todas las asignaturas tira
     hacia 1 como si hubiera RIT_K0 tareas exactas, y el de una asignatura tira hacia el de su
     tipo como si hubiera RIT_K1 tareas a ese ritmo. Se trabaja con logaritmos (×2 y ×0,5 se
     compensan).
   - En tareas con tramos de la antigua revisión, solo cuenta el tiempo de hacer, porque su
     estimado no la incluía.
   - No cuentan las marcadas en norit: dadas por hechas sin acabar, o dejadas a medias cuando
     ya te habías pasado del tiempo corregido.
   Devuelve f(sid, tipo) → factor entre RIT_LO y RIT_HI, y la lista de muestras. */
const RIT_HALF=30,RIT_K0=2,RIT_K1=3,RIT_LO=0.5,RIT_HI=2.5;
function rhythm(S,segs){
  segs=segs||segsByKey(S);const smp=[];
  const realOf=(s,k)=>{const g=segs[k];if(g&&g.r>0)return g.d;return +(s.real||{})[k]||(g?g.d:0)};
  const add=(sid,tipo,k,est,real,day)=>{if(!(est>0)||!(real>=3))return;const r=real/est;if(r<0.3||r>3.5)return;smp.push({sid,tipo,k,est,real,r,day:isDate(day)?day:''})};
  for(const sid of Object.keys(S.subs)){
    const s=S.subs[sid];if(!s||!s.grupos)continue;const dn=s.done||{},mins=s.mins||{},nr=s.norit||{};
    for(const g of s.grupos){
      if(g.tipo==='recurrente'||g.tipo==='diaria')continue;
      const tipo=g.manual?'mano':g.tipo,ts=g.tareas||[];
      if(g.sim){const gk=sid+'/g:'+g.id,one=ts.filter(t=>!t.minDia);if(one.length&&!nr[gk]&&one.every(t=>dn[sid+'/'+t.id]))add(sid,tipo,gk,one.reduce((a,t)=>a+(+mins[sid+'/'+t.id]||t.min),0),realOf(s,gk),dn[sid+'/'+one[0].id]);continue}
      for(const t of ts){const k=sid+'/'+t.id;if(t.minDia||t.extra||!dn[k]||nr[k])continue;add(sid,tipo,k,+mins[k]||t.min,realOf(s,k),dn[k])}
    }
  }
  const last=smp.reduce((a,x)=>x.day>a?x.day:a,''),age=d=>last&&d?Math.max(0,(Date.parse(last)-Date.parse(d))/864e5):0;
  smp.forEach(x=>{x.w=Math.pow(0.5,age(x.day)/RIT_HALF)});
  const G={},L={};
  for(const x of smp){const g=G[x.tipo]||(G[x.tipo]={w:0,l:0});g.w+=x.w;g.l+=x.w*Math.log(x.r);const k=x.sid+'|'+x.tipo,l=L[k]||(L[k]={w:0,l:0});l.w+=x.w;l.l+=x.w*Math.log(x.r)}
  const gl=t=>G[t]?G[t].l/(G[t].w+RIT_K0):0;
  const f=(sid,tipo)=>{if(!G[tipo])return 1;const l=L[sid+'|'+tipo],v=l?(l.l+RIT_K1*gl(tipo))/(l.w+RIT_K1):gl(tipo);return Math.min(RIT_HI,Math.max(RIT_LO,Math.exp(v)))};
  return {f,samples:smp};
}
/* Peso de una tarea dentro de su prueba: frecuencia en exámenes × prioridad. */
const PRIO_F={1:1.5,2:1,3:0.6,0:0};
function freqOf(f){const x=/(\d+(?:[.,]\d+)?)\s*\/\s*(\d+)/.exec(f||'');if(x&&+x[2]>0)return Math.min(1,num(x[1])/+x[2]);const y=/(\d+(?:[.,]\d+)?)\s*%/.exec(f||'');return y?Math.min(1,num(y[1])/100):0.5}
function buildItems(S,today){
  const out=[],active=S.app.order.filter(id=>S.subs[id]&&S.subs[id].activa!==false&&!finished(S,S.subs[id],today));
  const segs=segsByKey(S),rit=rhythm(S,segs),sp=k=>segs[k]?segs[k].d+segs[k].r:0;
  /* tm: tiempos de la tarea; f = 1 para las de tiempo fijo. */
  const tm=(k,est,f)=>times(est,f,sp(k));
  /* Aplazada (a medias o saltada en la sesión): no vuelve hasta el día siguiente. */
  const aft=(s,k,nb)=>{const l=s.later&&s.later[k];if(!isDate(l)||l<today)return nb;const d=addDays(l,1);return !nb||nb<d?d:nb};
  const rank=[...active].sort((a,b)=>S.subs[a].prio-S.subs[b].prio||S.app.order.indexOf(a)-S.app.order.indexOf(b));
  for(const sid of active){
    const s=S.subs[sid],sr=rank.indexOf(sid),tg=resolver(S,s,today);
    /* Repaso de cada examen que viene: una tarea por día de estudio hasta su fecha. El plan
       la usa en los días de margen sin simulacros y en el tiempo que sobra. Sin cuenta atrás. */
    if(s.tipo!=='proyecto'){
      /* Solo las pruebas que ahora son objetivo de algún bloque (o enlazadas a mano): la final de
         recuperación no sale mientras puedas aprobar por parciales. */
      const bs=(s.bloques||[]).length?s.bloques.map(b=>b.id):[''];
      const seen=new Set(),ids=[...bs.map(b=>{const w=walk(S,s,b,today);return w.p&&w.p.id}).filter(Boolean),...s.grupos.map(g=>g.prueba).filter(Boolean)];
      for(const id of ids){
        const p=(s.pruebas||[]).find(x=>x.id===id);if(!p||seen.has(id)||p.voluntario||!EXAM_TIPOS.includes(p.tipo)||passes(s,p)===true)continue;seen.add(id);
        const dt=pDate(S,s,p).d;if(!dt||dt<=today)continue;
        for(const x of S.app.days){if(x.d<today||x.d>=dt||!(+x.h>0))continue;const key=`${sid}/rep-${id}@${x.d}`;
          out.push({sid,subName:s.nombre,gid:'rep-'+id,gName:'Repaso',gi:999,sr,key,ti:0,tipo:'repaso',repaso:true,crono:true,name:'Repaso · '+p.nombre,det:'Repasa lo que más te cueste o haz un examen de otros años.',...tm(key,REPASO_MIN,1),base:REPASO_MIN,lvl:3,limit:addDays(x.d,1),notBefore:x.d,deps:[],done:s.done&&s.done[key]||'',pid:id,pName:p.nombre,date:dt,ex:true,imp:0,w:0,tgt:sid+'|'+id})}
      }
    }
    /* Tareas «cada día hasta acabarla»: van en orden dentro de la clase (grupos y tareas tal como
       están). Solo sale la primera sin acabar; la siguiente, cuando la marques «Acabada». */
    let firstOpen='';
    for(const g of s.grupos){if(g.tipo==='recurrente'||g.tipo==='diaria'||g.sim)continue;const t=(g.tareas||[]).find(x=>x.minDia>0&&!s.done[sid+'/'+x.id]);if(t){firstOpen=sid+'/'+t.id;break}}
    s.grupos.forEach((g,gi)=>{
      const gT=tg({prueba:g.prueba,tema:g.tema,bloque:g.bloque}),lim=minDate(g.limite,gT.lim),gk=sid+'/g:'+g.id;
      const base={sid,subName:s.nombre,gid:g.id,gName:g.nombre,gi,sr};
      const pw=(r,pr)=>({pid:r.pid||'',pName:r.pName||'',imp:r.imp||0,w:freqOf(g.freq)*(PRIO_F[pr]??1),lib:!!r.out,tgt:sid+'|'+(r.pid||'')});
      if(g.tipo==='recurrente'){
        const notBef=gT.nb;
        for(const w of weeksOf(S)){
          if(notBef&&w<notBef)continue;
          const n=Math.max(1,Math.ceil(g.minSem/g.bloque));
          for(let k=0;k<n;k++){
            const key=`${sid}/${g.id}@${w}#${k+1}`,m=k<n-1?g.bloque:g.minSem-g.bloque*(n-1),done=s.done[key];
            const limit=minDate(addDays(w,7),lim);
            if(!done&&limit<=today)continue;
            out.push({...base,key,ti:k,tipo:'recurrente',name:`${g.nombre} · ${k+1} de ${n}`,det:g.det||'Bloque de la semana del '+w.slice(8)+'/'+w.slice(5,7),...tm(key,+s.mins[key]||m,1),base:m,lvl:s.lvl[gk]??g.prio,limit,notBefore:aft(s,key,w),deps:[],done:done||'',...pw(gT,s.lvl[gk]??g.prio)});
          }
        }
      }else if(g.tipo==='diaria'){
        const doneKey=sid+'/'+g.id;
        if(s.done&&s.done[doneKey])return;
        const notBef=gT.nb;
        for(const dayEntry of S.app.days){
          const d=dayEntry.d;
          if(d<today)continue;
          if(lim&&d>=lim)continue;
          if(notBef&&d<notBef)continue;
          const key=`${sid}/${g.id}@${d}`;
          const dayLim=lim?minDate(addDays(d,1),lim):addDays(d,1);
          out.push({...base,key,ti:0,tipo:'diaria',name:g.nombre,det:g.det||'',...tm(key,g.minDia,1),base:g.minDia,lvl:s.lvl[gk]??g.prio,limit:dayLim,notBefore:d,deps:[],done:s.done&&s.done[key]?s.done[key]:'',mandatory:true,...pw(gT,1)});
        }
      }else if(g.sim){
        const pend=g.tareas.filter(t=>!s.done[sid+'/'+t.id]),list=pend.length?pend:g.tareas,m=list.reduce((a,t)=>a+(+s.mins[sid+'/'+t.id]||t.min),0),tipo=g.manual?'mano':g.tipo;
        /* Simulacro: en los días de margen antes de su prueba, entero. */
        const sLim=minDate(g.limite,gT.date||''),sNb=gT.date&&gT.ex?addDays(gT.date,-MARGEN):gT.nb;
        out.push({...base,key:gk,ti:0,tipo,unit:true,sim:true,children:list.map(t=>sid+'/'+t.id),name:g.nombre+' · simulacro',det:list.length+' partes con un solo temporizador',...tm(gk,m,rit.f(sid,tipo)),base:m,lvl:s.lvl[gk]??g.prio,limit:sLim,notBefore:aft(s,gk,sNb),deps:[],done:pend.length?'':(s.done[sid+'/'+g.tareas[0].id]||'x'),...pw(gT,s.lvl[gk]??g.prio),tgt:sid+'|'+(gT.pid||'')+'|sim'});
      }else(g.tareas||[]).forEach((t,ti)=>{
        const key=sid+'/'+t.id;
        /* Tarea abierta: un rato cada día de estudio hasta que se marque acabada (s.done[key]).
           Cada día es su propia tarea, con clave key@AAAA-MM-DD; «Por hoy» marca solo esa. */
        if(t.minDia>0){
          if(s.done[key]||key!==firstOpen)return;
          const oT=tg({prueba:t.prueba||g.prueba,tema:t.tema||g.tema,bloque:t.bloque||g.bloque}),tLim=minDate(t.limite,oT.lim),from=t.desde||'';
          for(const {d} of S.app.days){
            if(d<today||(from&&d<from)||(tLim&&d>=tLim))continue;
            const k=key+'@'+d;
            out.push({...base,key:k,taskKey:key,open:true,ti,tipo:'abierta',name:g.manual?t.nombre:g.nombre+' · '+t.nombre,det:t.det,...tm(k,+s.mins[key]||t.minDia,1),base:t.minDia,lvl:s.lvl[key]??t.prio??g.prio,limit:addDays(d,1),notBefore:d,deps:[],done:s.done[k]||'',manual:!!t.manual,...pw(oT,s.lvl[key]??t.prio??g.prio)});
          }
          return;
        }
        const tT=tg({prueba:t.prueba||g.prueba,tema:t.tema||g.tema,bloque:t.bloque||g.bloque});
        const tLim=minDate(t.limite,tT.lim),notBef=tT.nb;
        const tipo=g.manual?'mano':g.tipo;
        out.push({...base,key,ti,tipo,whole:g.tipo==='examen',name:g.manual?t.nombre:g.nombre+' · '+t.nombre,det:t.det,...tm(key,+s.mins[key]||t.min,t.extra?1:rit.f(sid,tipo)),base:t.min,lvl:s.lvl[key]??t.prio??g.prio,limit:tLim,notBefore:aft(s,key,notBef),deps:t.dep.map(x=>sid+'/'+x),done:s.done[key]||'',libre:!!t.extra&&!t.min,extra:!!t.extra,manual:!!t.manual,...pw(tT,s.lvl[key]??t.prio??g.prio)});
      });
    });
  }
  return out;
}
function cmpItems(a,b){return a.lvl-b.lvl||(a.limit||FAR).localeCompare(b.limit||FAR)||a.sr-b.sr||a.gi-b.gi||a.ti-b.ti}

function allocate(S,today,opt){
  opt=opt||{};
  const app=S.app,src=opt.days||app.days,days=[...src].sort((a,b)=>a.d<b.d?-1:1).map(x=>({d:x.d,h:+x.h||0,closed:!!app.closed[x.d]||x.d<today}));
  const segs=allSegs(S),study={},studyBy={};
  const subDay={};
  for(const x of segs){if(x.t!=='d'&&x.t!=='r')continue;const m=(x.e-x.s)/60000;study[x.d]=(study[x.d]||0)+m;subDay[x.d+'|'+x.a]=(subDay[x.d+'|'+x.a]||0)+m;const b=studyBy[x.d]||(studyBy[x.d]={});b[x.a]=(b[x.a]||0)+m}
  const rem={},plan={};
  days.forEach(x=>{rem[x.d]=x.closed?0:Math.max(0,x.h*60-Math.round(study[x.d]||0));plan[x.d]=[]});
  const items=buildItems(S,today);
  for(const it of items){
    if(!it.done||!plan[it.done])continue;
    const s=S.subs[it.sid],m=+s.real[it.key]||it.m,row={it,m,part:0,parts:1,done:true};
    plan[it.done].push(row);const dd=days.find(x=>x.d===it.done);if(!dd.closed&&!study[it.done])rem[it.done]=Math.max(0,rem[it.done]-m);
  }
  const cap=Object.values(rem).reduce((a,b)=>a+b,0);
  /* Lo que queda de cada tarea sale de buildItems (tiempo corregido menos lo estudiado). */
  const pend=items.filter(i=>!i.done&&i.lvl>0&&!i.libre&&!i.lib&&!i.repaso).sort(cmpItems).map(it=>({it:{...it},total:it.left,left:it.left}));
  const byKey=new Map(pend.map(p=>[p.it.key,p]));
  for(let i=0,ch=true;ch&&i<pend.length;i++){ch=false;for(const p of pend)for(const k of p.it.deps){const q=byKey.get(k);if(q&&p.it.limit&&(!q.it.limit||p.it.limit<q.it.limit)){q.it.limit=p.it.limit;ch=true}}}
  pend.sort((a,b)=>cmpItems(a.it,b.it));
  const open=days.filter(x=>!x.closed).map(x=>x.d),chunks=new Map();
  const depsOk=p=>p.it.deps.every(k=>{const q=byKey.get(k);return !q||q.left===0});
  /* Las tareas van enteras. Si no caben en lo que queda del día, se parten (el resto va al
     día siguiente), salvo los simulacros y los exámenes, que esperan a un día con hueco.
     Un examen más largo que cualquier día se parte igualmente para que no se pierda. */
  const maxCap=Math.max(0,...open.map(d=>rem[d]));
  pend.forEach(p=>{p.it.whole=!!p.it.whole&&p.left<=maxCap});
  const elig=(p,d,r)=>p.left>0&&(!p.it.notBefore||p.it.notBefore<=d)&&(!p.it.limit||d<p.it.limit)&&depsOk(p)&&(p.it.unit||p.it.whole?r>=p.left:r>=Math.min(MIN_CHUNK,p.left));
  const take=(p,d,n)=>{plan[d].push({it:p.it,m:n,total:p.total,part:0,parts:1});p.left-=n;rem[d]-=n;if(!chunks.has(p.it.key))chunks.set(p.it.key,[]);chunks.get(p.it.key).push(plan[d][plan[d].length-1])};
  const srOf={},warn={},sids=app.order.filter(id=>S.subs[id]&&S.subs[id].activa!==false);
  items.forEach(i=>{srOf[i.sid]=i.sr});
  const ranked=[...sids].sort((x,y)=>(srOf[x]??99)-(srOf[y]??99));
  const fill=(sid,b,d,reserve)=>{
    let guard=300;
    while(b>=1&&guard--){
      const r=rem[d]-reserve,p=pend.find(x=>x.it.sid===sid&&elig(x,d,r));
      if(!p)break;
      const n=Math.min(p.left,r);if(n<=0)break;
      take(p,d,n);b-=n;
    }
  };
  /* Tareas fijadas a mano a un día: van primero a ese día. Si no caben enteras, lo que
     sobra se reparte a partir del día siguiente. Un día pasado o cerrado anula la fijación. */
  const pinOf=k=>{const s=S.subs[k.split('/')[0]];return s&&s.pin?s.pin[k]||'':''};
  for(const p of pend){
    const d=pinOf(p.it.key);if(!d||!open.includes(d))continue;
    p.it.pinned=d;
    const n=p.it.unit||p.it.whole?p.left:Math.min(p.left,Math.max(0,rem[d]));
    if(n>0){take(p,d,n);rem[d]=Math.max(0,rem[d])}
    if(p.left>0){const nb=addDays(d,1);if(!p.it.notBefore||p.it.notBefore<nb)p.it.notBefore=nb}
  }
  /* Reparto por peso (docs/peso-v2.md). Cada día:
     1. Las horas de los proyectos (sus tareas dentro de ese tiempo), las diarias y el rato de
        las tareas de cada día.
     2. Los mínimos al día de cada asignatura.
     3. Días de margen de un examen: un simulacro entero de esa prueba o, si no quedan, repaso.
     4. El resto, entre las pruebas según sus puntos = importancia × carga × cercanía, con
        rescate si alguna no llegaría. Dentro de cada prueba, por frecuencia × prioridad.
     5. Si sobra, repaso de la prueba más cercana. */
  const reps=new Map();for(const it of items)if(it.repaso&&!it.done&&it.lvl>0)reps.set(it.sid+'|'+it.pid+'|'+it.notBefore,it);
  const takeRep=(it,d,n)=>{n=Math.round(n);if(n<1)return 0;plan[d].push({it,m:n,total:n,part:0,parts:1,rep:true});rem[d]-=n;return n};
  const dayN=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
  const ord=(a,b)=>(b.it.w||0)-(a.it.w||0)||cmpItems(a.it,b.it);
  const isWork=p=>!p.it.mandatory&&!p.it.open&&!p.it.sim&&!p.it.repaso&&p.it.tipo!=='proyecto';
  const tests=new Map();for(const it of items)if(it.repaso&&it.date)tests.set(it.sid+'|'+it.pid,{sid:it.sid,pid:it.pid,date:it.date,ex:it.ex});
  open.forEach((d,oi)=>{
    /* 1. Proyectos, diarias y el rato de las tareas de cada día. */
    for(const p of pend.filter(x=>(x.it.mandatory||x.it.open)&&x.left>0&&elig(x,d,rem[d])).sort((a,b)=>(b.it.tipo==='proyecto')-(a.it.tipo==='proyecto'))){
      if(p.it.tipo==='proyecto'){
        let r=Math.min(p.left,rem[d]);
        for(const q of pend.filter(x=>x.it.sid===p.it.sid&&isWork(x)).sort(ord)){if(r<MIN_CHUNK)break;if(!elig(q,d,r))continue;const n=Math.min(q.left,r);take(q,d,n);r-=n}
        if(r>=1)take(p,d,r);p.left=0;
      }else take(p,d,Math.min(p.left,rem[d]));
    }
    /* 2. Mínimos al día. */
    const act=ranked.filter(id=>pend.some(p=>p.it.sid===id&&isWork(p)&&elig(p,d,rem[d])));
    let budget=act.map(id=>Math.max(0,(+S.subs[id].minH||0)*60-(subDay[d+'|'+id]||0)));
    const tot=budget.reduce((a,b)=>a+b,0);
    if(tot>rem[d]+.5){warn[d]={tot,cap:rem[d],subs:act.filter((_,i)=>budget[i]>0)};budget=act.map(()=>0)}
    act.forEach((id,i)=>fill(id,budget[i],d,budget.slice(i+1).reduce((a,b)=>a+b,0)));
    /* 3. Días de margen. */
    for(const t of [...tests.values()].sort((a,b)=>a.date<b.date?-1:1)){
      if(!t.ex||rem[d]<MIN_CHUNK||!(d>=addDays(t.date,-MARGEN)&&d<t.date))continue;
      const sim=pend.filter(x=>x.it.sim&&x.it.sid===t.sid&&x.it.pid===t.pid).sort(ord).find(x=>elig(x,d,rem[d]));
      if(sim)take(sim,d,sim.left);
      else{const r=reps.get(t.sid+'|'+t.pid+'|'+d);if(r)takeRep(r,d,Math.min(REPASO_MIN,rem[d]))}
    }
    /* 4. Peso. */
    for(let round=0;round<6&&rem[d]>=1;round++){
      const groups=new Map();
      for(const p of pend){if(!isWork(p)||p.left<=0||p.it.lvl<=0)continue;const k=p.it.tgt||p.it.sid;let g=groups.get(k);if(!g){g={k,items:[],imp:p.it.imp||((+S.subs[p.it.sid].creditos||6)),lim:'',pend:0,can:false};groups.set(k,g)}g.items.push(p);g.pend+=p.left;if(p.it.limit&&(!g.lim||p.it.limit<g.lim))g.lim=p.it.limit;if(elig(p,d,rem[d]))g.can=true}
      const live=[...groups.values()].filter(g=>g.can);if(!live.length)break;
      const R=rem[d];
      for(const g of live){
        let av=0;for(let j=oi;j<open.length;j++)if(!g.lim||open[j]<g.lim)av+=rem[open[j]];
        const dias=g.lim?Math.max(1,dayN(d,g.lim)):30;
        g.av=Math.max(av,1);g.pts=Math.max(1e-6,g.imp)*(g.pend/g.av)*Math.pow(1+7/dias,2);
        g.need=g.av<=g.pend?g.pend:Math.min(g.pend,RESCATE*g.pend*R/g.av);
      }
      const T=live.reduce((a,g)=>a+g.pts,0);live.forEach(g=>{g.q=R*g.pts/T});
      /* Rescate: la que no llegaría recibe lo mínimo, a costa de las demás. */
      for(const g of live)if(g.q<g.need){const extra=Math.min(g.need,R)-g.q,others=live.filter(x=>x!==g&&x.q>x.need),ot=others.reduce((a,x)=>a+x.q-x.need,0);if(ot<=0)continue;const k=Math.min(1,extra/ot);others.forEach(x=>{const cut=(x.q-x.need)*k;x.q-=cut;g.q+=cut})}
      const before=rem[d];
      for(const g of live.sort((a,b)=>b.pts-a.pts)){
        let q=Math.min(g.q,rem[d]);
        for(const p of g.items.sort(ord)){
          if(q<1||rem[d]<1)break;
          if(!elig(p,d,rem[d]))continue;
          if(p.it.unit||p.it.whole){if(p.left<=rem[d]){q-=p.left;take(p,d,p.left)}continue}
          const n=Math.min(p.left,Math.max(Math.min(MIN_CHUNK,p.left),Math.round(q)),rem[d]);if(n<1)continue;take(p,d,n);q-=n;
        }
      }
      if(rem[d]>=before-.5)break;
    }
    /* 5. Hueco: repaso de la prueba más cercana. */
    if(rem[d]>=MIN_CHUNK){const t=[...tests.values()].filter(x=>x.date>d).sort((a,b)=>a.date<b.date?-1:1).find(x=>reps.has(x.sid+'|'+x.pid+'|'+d));if(t)takeRep(reps.get(t.sid+'|'+t.pid+'|'+d),d,rem[d])}
  });
  const dayList=days.map(x=>x.d);
  for(const d of open){
    const first=[...new Set(plan[d].map(r=>r.it.sid))].sort((x,y)=>(srOf[x]??99)-(srOf[y]??99)),merged=[];
    for(const r of plan[d]){const o=merged.find(y=>y.it.key===r.it.key&&!y.done&&!r.done);if(o){o.m+=r.m;const c=chunks.get(r.it.key);if(c&&c.includes(r))c.splice(c.indexOf(r),1)}else merged.push(r)}
    plan[d]=first.flatMap(sid=>merged.filter(r=>r.it.sid===sid));
    /* Orden puesto a mano en ese día (app.dord[d]): lo que no aparece va detrás. */
    const ord=(app.dord||{})[d];
    if(ord&&ord.length){const ix=k=>{const i=ord.indexOf(k);return i<0?1e9:i};plan[d]=plan[d].map((r,i)=>({r,i})).sort((a,b)=>ix(a.r.it.key)-ix(b.r.it.key)||a.i-b.i).map(x=>x.r)}
  }
  for(const [,c] of chunks){c.sort((a,b)=>0);if(c.length>1)c.forEach((r,i)=>{r.part=i+1;r.parts=c.length;r.nextDay=null})}
  for(const d of dayList)for(const r of plan[d])if(r.part&&r.part<r.parts){const c=chunks.get(r.it.key),nx=c[r.part];r.nextDay=dayList.find(x=>plan[x].includes(nx))}
  const lost=pend.filter(p=>p.left>0).map(p=>({it:p.it,left:p.left,late:!!p.it.limit&&open.some(d=>d>=p.it.limit)}));
  const late=lost.filter(l=>l.late);
  return {days,plan,rem,cap,pend,lost,late,items,study,studyBy,byKey,warn};
}

/* Stress-O'meter: cuánto aprietan los exámenes que vienen.
   - Exámenes: los de tu camino (como el repaso de buildItems) con fecha después de hoy. Cuentan
     el más cercano y todos los que caen hasta STRESS_WIN días después de él.
   - Cada examen tiene su límite: la fecha menos MARGEN (o la fecha, si el margen ya empezó).
   - Para cada examen, por orden de límite: lo que queda de sus tareas y de las de los exámenes
     anteriores, frente a lo que queda de tus días marcados hasta su límite. Manda el más justo.
   - Un día vale la media de horas de tus días marcados desde hoy hasta el último examen
     (sin días marcados, «Horas si el día no tiene horario»).
   - Escala: sobran STRESS_DAYS días = 1, faltan STRESS_DAYS días = 10, en línea recta.
     Niveles en tercios: menos de 4 relajado, menos de 7 moderado y desde 7 alto.
   Devuelve null si no hay exámenes por delante. */
const STRESS_WIN=14,STRESS_DAYS=7;
function stress(S,today,items){
  items=items||buildItems(S,today);
  const app=S.app,exams=new Map();
  for(const sid of app.order){
    const s=S.subs[sid];if(!s||s.activa===false||finished(S,s,today)||s.tipo==='proyecto'||s.tipo==='trabajo')continue;
    const bs=(s.bloques||[]).length?s.bloques.map(b=>b.id):[''];
    const ids=[...bs.map(b=>{const w=walk(S,s,b,today);return w.p&&w.p.id}).filter(Boolean),...s.grupos.map(g=>g.prueba).filter(Boolean)];
    for(const id of ids){
      const p=(s.pruebas||[]).find(x=>x.id===id),k=sid+'|'+id;
      if(!p||exams.has(k)||p.voluntario||!EXAM_TIPOS.includes(p.tipo)||passes(s,p)===true)continue;
      const d=pDate(S,s,p).d;if(!d||d<=today)continue;
      const mg=addDays(d,-MARGEN);
      exams.set(k,{sid,pid:id,name:p.nombre,subName:s.nombre,date:d,lim:today>=mg?d:mg,need:0});
    }
  }
  if(!exams.size)return null;
  const first=[...exams.values()].map(x=>x.date).sort()[0],to=addDays(first,STRESS_WIN);
  const list=[...exams.values()].filter(x=>x.date<=to);
  for(const it of items){
    if(it.done||!(it.lvl>0)||it.libre||it.lib||it.repaso)continue;
    const e=exams.get(it.sid+'|'+it.pid);if(e&&e.date<=to)e.need+=it.left;
  }
  /* Lo que queda de cada día marcado: horas del día menos lo ya estudiado (las tareas ya
     descuentan lo estudiado en su «left»). */
  const studied={};for(const x of allSegs(S))if(x.t==='d'||x.t==='r')studied[x.d]=(studied[x.d]||0)+(x.e-x.s)/60000;
  const days=app.days.filter(x=>x.d>=today&&!app.closed[x.d]&&+x.h>0);
  const rem=x=>Math.max(0,(+x.h)*60-(x.d===today?studied[x.d]||0:0));
  const last=list.reduce((a,x)=>x.date>a?x.date:a,'');
  const inWin=days.filter(x=>x.d<last);
  const dayM=inWin.length?inWin.reduce((a,x)=>a+(+x.h)*60,0)/inWin.length:(+app.defH||4)*60;
  list.sort((a,b)=>a.lim<b.lim?-1:a.lim>b.lim?1:a.date<b.date?-1:1);
  let need=0,worst=null;
  for(const e of list){
    need+=e.need;
    const cap=days.filter(x=>x.d<e.lim).reduce((a,x)=>a+rem(x),0);
    e.cum=need;e.cap=cap;e.bal=cap-need;
    if(!worst||e.bal<worst.bal)worst=e;
  }
  const bal=worst.bal/dayM,score=Math.min(10,Math.max(1,1+9*(STRESS_DAYS-bal)/(2*STRESS_DAYS)));
  const level=score<4?'relajado':score<7?'moderado':'alto';
  return {score,level,bal,dayM,worst,exams:list,from:first,to};
}

/* Objetivos */
function ladder(S,sid,al){
  const list=al.pend.filter(p=>p.it.sid===sid).sort((a,b)=>cmpItems(a.it,b.it)),rows=[];let cum=0,miss=0;
  for(const p of list){
    const key=p.it.gid+':'+p.it.lvl;let r=rows[rows.length-1];
    if(!r||r.key!==key){r={key,gid:p.it.gid,name:p.it.gName,lvl:p.it.lvl,n:0,ok:0,m:0,cum:0,miss:0};rows.push(r)}
    r.n++;r.m+=p.total;cum+=p.total;r.cum=cum;if(p.left===0)r.ok++;miss+=p.left;r.miss=miss;
  }
  return rows;
}
function targetRow(s,rows){if(!rows.length)return null;return rows.find(r=>r.key===s.target)||[...rows].reverse().find(r=>r.lvl<=2)||rows[rows.length-1]}
function objectives(S,al){
  const out=[];let need=0,miss=0;
  for(const sid of S.app.order){
    const s=S.subs[sid];if(!s||s.activa===false)continue;
    const rows=ladder(S,sid,al),t=targetRow(s,rows),n=t?t.cum:0,m=t?t.miss:0;
    out.push({sid,s,rows,t,need:n,miss:m,ok:rows.filter(r=>r.ok===r.n).length});need+=n;miss+=m;
  }
  return {list:out,need,miss};
}
/* Cuántas horas añadir. Lo que falta con lo mejor posible (máximo de horas en todos los días,
   o todos los días libres añadidos) no tiene arreglo con más horas: queda fuera de la cuenta y se
   explica aparte (stuck). Las propuestas buscan lo mínimo para llegar a ese mejor caso. */
function missWith(S,today,days){return objectives(S,allocate(S,today,{days})).miss}
function okWith(S,today,days,tol=0){return missWith(S,today,days)<=tol}
function stuckWith(S,today,days){
  const al=allocate(S,today,{days}),o=objectives(S,al),by={};
  for(const x of o.list)if(x.miss>0){const lim=al.lost.filter(l=>l.it.sid===x.sid).map(l=>l.it.limit).filter(Boolean).sort()[0]||'';by[x.sid]={sid:x.sid,name:x.s.nombre,miss:x.miss,limit:lim}}
  return Object.values(by);
}
function changes(from,to){
  const ch=[];
  for(const x of [...to].sort((a,b)=>a.d<b.d?-1:1)){const o=from.find(y=>y.d===x.d);if(!o)ch.push({d:x.d,from:0,to:x.h});else if(o.h!==x.h)ch.push({d:x.d,from:o.h,to:x.h})}
  return ch;
}
function proposeStretch(S,today){
  const maxH=+S.app.maxH||8,base=S.app.days,can=x=>x.d>=today&&!S.app.closed[x.d];
  const at=L=>base.map(x=>can(x)&&x.h<maxH?withHours(S.app,x,Math.max(x.h,Math.min(maxH,L))):{...x});
  const now=missWith(S,today,base),rest=missWith(S,today,at(maxH));
  if(rest>=now)return {ok:false,useful:false,rest,days:base,changes:[]};
  let lo=0,hi=Math.round(maxH*4);
  while(hi-lo>1){const m=(lo+hi)>>1;if(okWith(S,today,at(m/4),rest))hi=m;else lo=m}
  const d=at(hi/4);return {ok:rest===0,useful:true,rest,level:hi/4,days:d,changes:changes(base,d)};
}
function proposeNew(S,today){
  const base=S.app.days,lims=S.app.order.map(i=>S.subs[i]&&S.subs[i].activa!==false&&subEnd(S,S.subs[i],today)).filter(Boolean).sort();
  const end=lims[lims.length-1]||addDays(today,60),free=[];
  for(let d=addDays(today,1);d<end&&free.length<90;d=addDays(d,1))if(!base.some(x=>x.d===d))free.push(d);
  const now=missWith(S,today,base);
  if(!free.length)return {ok:false,useful:false,rest:now,days:base,changes:[]};
  /* Se prueban dos órdenes (desde mañana y desde la última fecha hacia atrás) y se queda el que
     pide menos horas: a veces lo que falta solo cabe en los días de antes de un examen. */
  const best=list=>{
    const at=(k,lastH)=>[...base.map(x=>({...x})),...list.slice(0,k).map((d,i)=>{const n=makeDay(S.app,d);return i===k-1&&lastH?withHours(S.app,n,Math.min(lastH,n.h)):n})];
    const rest=missWith(S,today,at(list.length));if(rest>=now)return null;
    let lo=0,hi=list.length;
    while(hi-lo>1){const m=(lo+hi)>>1;if(okWith(S,today,at(m),rest))hi=m;else lo=m}
    let a=0,b=Math.round(makeDay(S.app,list[hi-1]).h*4);
    while(b-a>1){const m=(a+b)>>1;if(okWith(S,today,at(hi,m/4),rest))b=m;else a=m}
    const d=at(hi,b/4),ch=changes(base,d);return {ok:rest===0,useful:true,rest,days:d,changes:ch,gain:ch.reduce((n,x)=>n+x.to-x.from,0)};
  };
  const r=[best(free),best([...free].reverse())].filter(Boolean).sort((x,y)=>x.rest-y.rest||x.gain-y.gain)[0];
  return r||{ok:false,useful:false,rest:now,days:base,changes:[]};
}
/* Lo que no llega ni con el máximo de horas en todos tus días. */
function proposeStuck(S,today){
  const maxH=+S.app.maxH||8,days=S.app.days.map(x=>x.d>=today&&!S.app.closed[x.d]&&x.h<maxH?withHours(S.app,x,maxH):{...x});
  return stuckWith(S,today,days);
}

/* Sesión */
/* Cambiar de tarea: de qué tipo es cada tarea (examen, práctica, trabajo…), a qué bloque va y
   los filtros de la lista: por clase y, dentro, por tipo, por prueba y por bloque (o por grupo
   de tareas si la asignatura no tiene bloques). */
const KIND_OF={practicas:'practica',laboratorio:'practica',trabajo:'trabajo',entrega:'trabajo',hito:'hito'};
const KINDS=[['examen','Examen'],['practica','Práctica'],['trabajo','Trabajo'],['hito','Hito'],['otra','Otras']];
const kindOfP=p=>p?(EXAM_TIPOS.includes(p.tipo)?'examen':KIND_OF[p.tipo]||'otra'):'';
function taskRef(S,it){
  const s=S.subs[it.sid],g=s&&(s.grupos||[]).find(x=>x.id===it.gid);
  if(!g)return {s,g:null,t:{}};
  const tid=(it.taskKey||it.key).slice(it.sid.length+1).split('@')[0];
  return {s,g,t:(g.tareas||[]).find(x=>x.id===tid)||{}};
}
function taskBlock(S,it){
  const {s,g,t}=taskRef(S,it);if(!s||!(s.bloques||[]).length)return '';
  if(!g){const p=it.pid&&(s.pruebas||[]).find(x=>x.id===it.pid);return p&&(p.bloques||[]).length===1?p.bloques[0]:''}
  const b=t.bloque||g.bloque,tema=t.tema||g.tema;
  if(b)return s.bloques.some(x=>x.id===b)?b:'';
  const hit=tema&&s.bloques.find(x=>(x.temas||[]).some(y=>y.id===tema));if(hit)return hit.id;
  /* Sin tema ni bloque: el de su prueba, si esa prueba es de un solo bloque. */
  const pid=t.prueba||g.prueba||it.pid,p=pid&&(s.pruebas||[]).find(x=>x.id===pid);
  return p&&(p.bloques||[]).length===1&&s.bloques.some(x=>x.id===p.bloques[0])?p.bloques[0]:'';
}
function taskKind(S,it){
  const {s,g,t}=taskRef(S,it);if(!s)return 'otra';
  const pid=t.prueba||(g&&g.prueba)||it.pid,p=pid&&(s.pruebas||[]).find(x=>x.id===pid);
  if(p)return kindOfP(p);
  return (g&&(g.tipo==='examen'||g.sim))||it.whole||it.repaso?'examen':'otra';
}
/* Bloque de la tarea para el filtro: el bloque, o el grupo si la asignatura no tiene bloques;
   '-' si no tiene. */
function blockKey(S,it){const s=S.subs[it.sid];if(s&&(s.bloques||[]).length)return taskBlock(S,it)||'-';return 'g:'+it.gid}
function switchFilters(S,items){
  const out=[],by={},ix=(l,id)=>{const i=(l||[]).findIndex(x=>x.id===id);return i<0?1e9:i};
  for(const it of items){
    const s=S.subs[it.sid];if(!s)continue;
    let c=by[it.sid];
    if(!c){
      const hasB=(s.bloques||[]).length>0;
      c=by[it.sid]={sid:it.sid,name:it.subName,tipo:s.tipo||'asignatura',n:0,pruebas:[],bLabel:hasB?'Bloque':'Grupo',
        kinds:KINDS.map(([id,name])=>({id,name,n:0})),bloques:hasB?s.bloques.map(b=>({id:b.id,name:b.nombre||b.id,n:0})):[]};
      for(const p of s.pruebas||[]){const k=kindOfP(p);c.kinds.find(x=>x.id===k).seen=true}
      out.push(c);
    }
    c.n++;
    const k=c.kinds.find(x=>x.id===taskKind(S,it));k.n++;
    if(it.pid){let p=c.pruebas.find(x=>x.id===it.pid);if(!p){const pr=(s.pruebas||[]).find(x=>x.id===it.pid);c.pruebas.push(p={id:it.pid,name:it.pName||(pr&&pr.nombre)||it.pid,kind:kindOfP(pr),n:0})}p.n++}
    const bk=blockKey(S,it);let x=c.bloques.find(y=>y.id===bk);
    if(!x)c.bloques.push(x={id:bk,name:bk==='-'?'Sin bloque':it.gName,n:0});
    x.n++;
  }
  for(const c of out){
    const s=S.subs[c.sid];
    /* Tipos: los que tienen tareas o alguna prueba de la asignatura; «Otras» solo con tareas. */
    c.kinds=c.kinds.filter(k=>k.n||(k.seen&&k.id!=='otra')).map(({id,name,n})=>({id,name,n}));
    c.pruebas.sort((a,b)=>ix(s.pruebas,a.id)-ix(s.pruebas,b.id));
    if(c.bLabel==='Bloque'){const sb=c.bloques.findIndex(x=>x.id==='-');if(sb>=0)c.bloques.push(...c.bloques.splice(sb,1))}
    else c.bloques.sort((a,b)=>ix(s.grupos,a.id.slice(2))-ix(s.grupos,b.id.slice(2)));
  }
  return out;
}
/* f = {sid, k, p, b}: clase, tipo, prueba y bloque; vacío = todos. */
function filterSwitch(S,items,f){
  return items.filter(it=>(!f.sid||it.sid===f.sid)&&(!f.k||taskKind(S,it)===f.k)&&(!f.p||it.pid===f.p)&&(!f.b||blockKey(S,it)===f.b));
}
function findItem(S,key,today){return buildItems(S,today).find(i=>i.key===key)||null}
function nextKey(S,today,prev,skip){
  const al=allocate(S,today),rows=(al.plan[today]||[]).filter(r=>!r.done&&r.it.key!==skip),cur=prev&&rows.find(r=>r.it.sid===prev);
  if(cur)return cur.it;
  if(rows[0])return rows[0].it;

  const p=al.pend.find(x=>x.it.key!==skip&&(!x.it.notBefore||x.it.notBefore<=today)&&(!x.it.limit||today<x.it.limit));
  return p?p.it:null;
}
function pushSeg(S,seg){const k=seg.d.slice(0,7);(S.log[k]=S.log[k]||[]).push(seg)}
function closeSeg(S,now){
  const r=S.app.run;if(!r||!['do','break','pause'].includes(r.phase))return;
  const e=Math.max(now,r.since);
  if(e>r.since)pushSeg(S,{t:{do:'d',break:'b',pause:'p'}[r.phase],k:r.key,a:r.sid,d:r.day,s:r.since,e});
}
function startDay(S,day,now){
  if(S.app.run)return;
  if(!S.app.days.some(x=>x.d===day))S.app.days.push(makeDay(S.app,day));
  delete S.app.closed[day];
  const it=nextKey(S,day,null);
  S.app.run={day,phase:it?'do':'free',key:it?it.key:'',sid:it?it.sid:'',since:now,back:null};
}
function goBreak(S,now){const r=S.app.run;if(!r||r.phase==='break'||r.phase==='free'||r.phase==='pause')return;closeSeg(S,now);r.back=r.phase;r.phase='break';r.since=now}
function resumeWork(S,now){const r=S.app.run;if(!r||r.phase!=='break')return;closeSeg(S,now);r.phase=r.back;r.back=null;r.since=now}
function goPause(S,now){const r=S.app.run;if(!r||r.phase==='pause')return;closeSeg(S,now);r.pb={phase:r.phase,back:r.back};r.phase='pause';r.back=null;r.since=now}
function unpause(S,now){const r=S.app.run;if(!r||r.phase!=='pause')return;closeSeg(S,now);r.phase=r.pb.phase;r.back=r.pb.back;r.pb=null;r.since=now}
function carryOver(S,today,now){
  const r=S.app.run;if(!r)return;
  if(!S.app.days.some(x=>x.d===today))S.app.days.push(makeDay(S.app,today));
  S.app.closed[r.day]=true;delete S.app.closed[today];r.day=today;
  if(r.phase==='pause'||r.phase==='break'){const b=r.pb?r.pb.phase:r.back;r.phase=b&&b!=='break'?b:(r.pb&&r.pb.back)||'do';r.back=null;r.pb=null}
  r.since=now;
}
function freeLog(S,r){return allSegs(S).filter(x=>x.k===r.key&&(x.t==='d'||x.t==='r')).reduce((a,x)=>a+(x.e-x.s)/60000,0)}
function closeLibre(S){const r=S.app.run;if(!r||!r.key)return;const it=findItem(S,r.key,r.day);if(it&&it.libre&&!it.done){const m=freeLog(S,r);if(m>0)markDone(S,it,r.day,m);else removeManual(S,r.key)}}
function startExtra(S,sid,nombre,now){
  const r=S.app.run;if(!r)return;closeSeg(S,now);closeLibre(S);
  const key=addManual(S,sid,{nombre,extra:true},now);
  r.key=key;r.sid=sid;r.phase='do';r.back=null;r.pb=null;r.since=now;
}
function markDone(S,it,day,mins){
  const s=S.subs[it.sid];
  if(it.unit){const keys=it.children,t=keys.reduce((a,k)=>a+(+s.mins[k]||0),0);keys.forEach(k=>{s.done[k]=day;if(mins)s.real[k]=Math.max(1,Math.round(mins/keys.length))});if(mins)s.real[it.key]=Math.max(1,Math.round(mins))}
  else{s.done[it.key]=day;if(mins)s.real[it.key]=Math.max(1,Math.round(mins))}
}
/* Fijar una tarea a un día (o soltarla con d vacío). */
function pinTask(S,key,d){const s=S.subs[key.split('/')[0]];if(!s)return;s.pin=s.pin||{};if(d){s.pin[key]=d;if(s.later)delete s.later[key]}else delete s.pin[key]}
/* Guarda el orden de las tareas de un día tal como lo deja el usuario. */
function setDayOrder(S,d,keys){S.app.dord=S.app.dord||{};if(keys&&keys.length)S.app.dord[d]=[...keys];else delete S.app.dord[d]}
function unmarkDone(S,it){const s=S.subs[it.sid];(it.unit?it.children:[it.key]).forEach(k=>{delete s.done[k]});delete s.real[it.key];if(it.open)delete s.done[it.taskKey];if(s.norit&&s.norit[it.key]==='dada')delete s.norit[it.key]}
/* Tarea abierta acabada del todo: cuenta lo de hoy y ya no sale más días. */
function closeOpen(S,it,day,mins){markDone(S,it,day,mins);S.subs[it.sid].done[it.taskKey]=day}
function finishOpen(S,now){
  const r=S.app.run;if(!r)return;
  if(r.phase==='break'){closeSeg(S,now);r.phase=r.back;r.back=null;r.since=now}
  const it=findItem(S,r.key,r.day);if(!it||!it.open)return nextStep(S,now);
  closeSeg(S,now);closeOpen(S,it,r.day,freeLog(S,r));
  const n=nextKey(S,r.day,r.sid);r.key=n?n.key:'';r.sid=n?n.sid:'';r.phase=n?'do':'free';r.back=null;r.since=now;
}
/* Desde la sesión: nueva tarea abierta y empezar ya con ella. */
function startOpen(S,sid,nombre,minDia,now){const r=S.app.run;if(!r)return;const k=addManual(S,sid,{nombre,minDia,desde:r.day},now);switchTask(S,k+'@'+r.day,now)}
/* Sesión: dejar a medias, dar por hecha o saltar por ahora. Las tres pasan a la siguiente tarea.
   - A medias y saltar: la tarea sale del plan de hoy y vuelve desde mañana (later). Si al dejarla
     a medias ya te habías pasado del tiempo corregido, no cuenta para el ritmo (norit).
   - Dar por hecha: se cierra con lo estudiado y no cuenta para el ritmo.
   No se aplican a las tareas de cada día ni a las de fuera del plan. */
function postpone(S,key,day){const s=S.subs[key.split('/')[0]];if(!s)return;(s.later=s.later||{})[key]=day;if(s.pin&&s.pin[key]&&s.pin[key]<=day)delete s.pin[key]}
function leaveTask(S,now,mode){
  const r=S.app.run;if(!r)return;
  if(r.phase==='break'){closeSeg(S,now);r.phase=r.back;r.back=null;r.since=now}
  if(r.phase!=='do')return;
  const it=findItem(S,r.key,r.day);
  closeSeg(S,now);
  if(it&&!it.open&&!it.libre&&!it.done){
    const s=S.subs[it.sid],q=freeLog(S,r),nr=v=>{(s.norit=s.norit||{})[it.key]=v};
    if(mode==='dada'){markDone(S,it,r.day,q);nr('dada')}
    else{postpone(S,it.key,r.day);if(mode==='medias'&&q>=it.m)nr('pasada')}
  }
  const n=nextKey(S,r.day,r.sid);r.key=n?n.key:'';r.sid=n?n.sid:'';r.phase=n?'do':'free';r.back=null;r.since=now;
}
function finishTask(S,now){
  const r=S.app.run,it=findItem(S,r.key,r.day);
  if(it){const total=freeLog(S,r);markDone(S,it,r.day,total)}
  const n=nextKey(S,r.day,r.sid);
  r.key=n?n.key:'';r.sid=n?n.sid:'';r.phase=n?'do':'free';r.back=null;r.since=now;
}
function nextStep(S,now){
  const r=S.app.run;if(!r)return;
  if(r.phase==='break'){closeSeg(S,now);r.phase=r.back;r.back=null;r.since=now}
  if(r.phase==='do'){closeSeg(S,now);finishTask(S,now)}
}
function endDay(S,now){const r=S.app.run;if(!r)return;closeSeg(S,now);closeLibre(S);S.app.closed[r.day]=true;S.app.lastDay=r.day;S.app.run=null}
function discardRun(S){const r=S.app.run;if(!r)return;closeLibre(S);S.app.closed[r.day]=true;S.app.lastDay=r.day;S.app.run=null}
function switchTask(S,key,now){const r=S.app.run;if(!r)return;closeSeg(S,now);closeLibre(S);r.pb=null;r.key=key;r.sid=key.split('/')[0];r.phase='do';r.back=null;r.since=now}
function trimRun(S,mins,now){const r=S.app.run;if(r)r.since=Math.min(now,r.since+mins*60000)}
/* Reloj de la sesión. doM: todo lo estudiado en la tarea (cualquier día). left: lo que queda
   (negativo si te pasas): el left de la tarea al empezar este tramo menos lo hecho desde
   entonces. Así, una tarea ya pasada de tiempo cuenta atrás sus 15 min, como en el plan. La tarea en curso se puede pasar ya buscada
   (it) para no rehacer la lista de tareas en cada tic. */
function clock(S,now,today,it){
  const r=S.app.run,cur=r?Math.max(0,now-r.since):0;let doM=0,sDay=0,bDay=0;
  for(const x of allSegs(S)){
    const ms=x.e-x.s;
    if(r&&x.k===r.key&&(x.t==='d'||x.t==='r'))doM+=ms;
    if(r&&x.d===r.day){if(x.t==='b')bDay+=ms;else if(x.t!=='p')sDay+=ms}
  }
  if(r){if(r.phase==='do'){doM+=cur;sDay+=cur}if(r.phase==='break')bDay+=cur}
  if(it===undefined)it=r&&r.key?findItem(S,r.key,r.day):null;
  return {cur,doM,sDay,bDay,left:it?(it.spent+it.left)*60000-doM:0,it};
}
/* Avisos de la sesión para la pantalla de bloqueo. Cada 50 min de estudio seguido toca un
   descanso de 10. Una pausa o un hueco de 10 min o más cuenta como descanso. Devuelve los
   avisos que quedan por llegar en la fase actual; solo depende del estado, no de la hora. */
const BRK_EVERY=50,BRK_LEN=10;
function stint(S){
  const r=S.app.run,segs=allSegs(S).filter(x=>x.d===r.day&&x.e<=r.since).sort((a,b)=>a.s-b.s);let t=0,last=null;
  for(const x of segs){
    if(last!==null&&x.s-last>=BRK_LEN*60000)t=0;
    if(x.t==='b'||(x.t==='p'&&x.e-x.s>=BRK_LEN*60000))t=0;else if(x.t==='d'||x.t==='r')t+=x.e-x.s;
    last=x.e;
  }
  if(last!==null&&r.since-last>=BRK_LEN*60000)t=0;
  return t;
}
function alerts(S){
  const r=S.app.run;if(!r)return [];
  const out=[],it=r.key?findItem(S,r.key,r.day):null,add=(kind,at,title,body)=>out.push({id:kind+'-'+Math.round(at/1000),kind,at,title,body});
  const what=it?it.subName+' · '+it.name:'';
  if(r.phase==='do'){
    const st=stint(S);
    if(st<BRK_EVERY*60000)add('brk',r.since+BRK_EVERY*60000-st,'Toca descanso','Llevas '+BRK_EVERY+' min estudiando sin parar. Descansa '+BRK_LEN+' min.');
  }
  if(r.phase==='do'&&it&&!it.libre&&it.m>0){
    const left=clock(S,r.since,r.day,it).left;
    if(left>0)add('tarea',r.since+left,'Tiempo cumplido',what+': ya llevas los '+fmt(it.m)+' previstos.');
  }
  if(r.phase==='break')add('fin',r.since+BRK_LEN*60000,'Se acabó el descanso',what?'Vuelve a '+what+'.':'Vuelve al estudio.');
  return out.sort((a,b)=>a.at-b.at);
}
function fmtClock(ms){
  const a=Math.floor(Math.abs(ms)/1000),h=Math.floor(a/3600),m=Math.floor(a/60)%60,x=a%60,p=n=>String(n).padStart(2,'0');
  return (ms<0&&a>0?'−':'')+(h?h+':'+p(m):p(m))+':'+p(x);
}

/* Resumen de un día: estudio real, previsto, descansos, pausas, bloque más
   largo sin parar, reparto por asignatura y tareas hechas ese día con lo que tardaste. */
function dayStats(S,d,now){
  const c={log:{},app:{run:S.app.run&&{...S.app.run}}};
  for(const k of Object.keys(S.log))c.log[k]=[...S.log[k]];
  if(c.app.run&&now)closeSeg(c,now);
  const segs=allSegs(c).filter(x=>x.d===d).sort((a,b)=>a.s-b.s),m=x=>(x.e-x.s)/60000;
  let study=0,brk=0,paus=0,nBreaks=0,cur=0,maxStint=0;const bySub={},byKey={};
  for(const x of segs){
    if(x.t==='p'){paus+=m(x);maxStint=Math.max(maxStint,cur);cur=0;continue}
    if(x.t==='b'){brk+=m(x);nBreaks++;maxStint=Math.max(maxStint,cur);cur=0;continue}
    study+=m(x);cur+=m(x);bySub[x.a]=(bySub[x.a]||0)+m(x);byKey[x.k]=(byKey[x.k]||0)+m(x);
  }
  maxStint=Math.max(maxStint,cur);
  const day=S.app.days.find(y=>y.d===d),plan=day?(+day.h||0)*60:0;
  const tasks=buildItems(S,'0000-00-00').filter(i=>i.done===d).map(i=>({key:i.key,sid:i.sid,name:i.name,subName:i.subName,est:i.est,m:i.m,real:byKey[i.key]||+(S.subs[i.sid].real||{})[i.key]||0}));
  return {d,plan,study,brk,nBreaks,paus,maxStint,bySub,tasks};
}

/* Datos */
/* Lista de tareas para contarlas: las de una vez (cada parte de un simulacro cuenta) y las de
   cada día una sola vez, hechas el día que se acaban. No cuentan los bloques de la semana, las
   diarias ni las de fuera del plan. lvl 0 es «fuera». */
function taskList(S,scope){
  const out=[],ids=scope?[scope]:Object.keys(S.subs);
  for(const sid of ids){
    const s=S.subs[sid];if(!s||!s.grupos)continue;const dn=s.done||{},lv=s.lvl||{};
    for(const g of s.grupos){
      if(g.tipo==='recurrente'||g.tipo==='diaria')continue;
      for(const t of g.tareas||[]){const k=sid+'/'+t.id;if(t.extra)continue;out.push({key:k,sid,active:s.activa!==false,lvl:g.sim?lv[sid+'/g:'+g.id]??g.prio:lv[k]??t.prio??g.prio,done:dn[k]||''})}
    }
  }
  return out;
}
/* Estadísticas. rng = {from, to} (AAAA-MM-DD, ambos incluidos) limita a ese periodo:
   tramos del temporizador, días con su previsto y tareas acabadas en él.
   Estudio = tramos de hacer (y los de la antigua revisión). */
function stats(S,today,now,scope,rng){
  const inR=d=>!rng||(d>=rng.from&&d<=rng.to);
  const c={log:{},app:{run:S.app.run&&{...S.app.run}}};
  for(const k of Object.keys(S.log))c.log[k]=[...S.log[k]];
  if(c.app.run)closeSeg(c,now);
  let log=allSegs(c).sort((a,b)=>a.s-b.s);
  if(scope)log=log.filter(x=>x.a===scope);
  if(rng)log=log.filter(x=>inR(x.d));
  const dmap={},day=d=>dmap[d]||(dmap[d]={d,plan:0,study:0,brk:0,tasks:0,logged:false,bySub:{},tasksBy:{}});
  if(!scope)for(const x of S.app.days)if(inR(x.d))day(x.d).plan=(+x.h||0)*60;
  const stints=[],breaks=[];let cur=0,pd=null,paus=0;const m=x=>(x.e-x.s)/60000;
  for(const x of log){
    const o=day(x.d);o.logged=true;
    if(x.t==='p'){paus+=m(x);continue}
    if(x.t==='b'){o.brk+=m(x);breaks.push(m(x));if(cur)stints.push(cur);cur=0}
    else{if(pd&&pd!==x.d&&cur){stints.push(cur);cur=0}cur+=m(x);o.study+=m(x);o.bySub[x.a]=(o.bySub[x.a]||0)+m(x)}
    pd=x.d;
  }
  if(cur)stints.push(cur);
  for(const t of taskList(S,scope))if(isDate(t.done)&&inR(t.done)){const o=day(t.done);o.tasks++;o.tasksBy[t.sid]=(o.tasksBy[t.sid]||0)+1}
  const items=buildItems(S,'0000-00-00').filter(i=>!scope||i.sid===scope);
  const sum=(l,f)=>l.reduce((a,x)=>a+f(x),0),rows={},byK={};let over=0,nt=0,estT=0,realT=0,extraMin=0,extraN=0;
  for(const x of log)if(x.t==='d'||x.t==='r')byK[x.k]=(byK[x.k]||0)+m(x);
  for(const it of items){
    if(!it.done||!inR(it.done)||it.open||it.repaso||it.proyecto||!byK[it.key])continue;
    const real=byK[it.key];
    if(it.extra){extraMin+=real;extraN++;continue}
    const nm=scope?it.gName:it.subName,o=rows[nm]||(rows[nm]={name:nm,n:0,est:0,real:0});
    o.n++;o.est+=it.est;o.real+=real;nt++;estT+=it.est;realT+=real;if(real>it.est)over++;
  }
  const days=Object.values(dmap).sort((a,b)=>a.d<b.d?-1:1),counted=days.filter(o=>o.d<today||S.app.closed[o.d]||o.logged);
  const study=sum(days,o=>o.study),brk=sum(days,o=>o.brk),bySub={},tasksBy={};
  for(const x of log)if(x.t==='d'||x.t==='r')bySub[x.a]=(bySub[x.a]||0)+m(x);
  for(const o of days)for(const k in o.tasksBy)tasksBy[k]=(tasksBy[k]||0)+o.tasksBy[k];
  return {days,brk,paus,extraMin,extraN,study,planned:sum(counted,o=>o.plan),stints,breaks,rows:Object.values(rows),over,nt,estT,realT,bySub,tasksBy,tasks:sum(days,o=>o.tasks),
    meanStint:stints.length?sum(stints,x=>x)/stints.length:0,maxStint:stints.length?Math.max(...stints):0,meanBreak:breaks.length?sum(breaks,x=>x)/breaks.length:0};
}
/* Minutos por hora de un día (hora local), por asignatura y de descanso, para la gráfica diaria.
   Incluye el tramo abierto de la sesión. Las pausas no cuentan. */
function hourly(S,d,now,scope){
  const c={log:{},app:{run:S.app.run&&{...S.app.run}}};
  for(const k of Object.keys(S.log))c.log[k]=[...S.log[k]];
  if(c.app.run)closeSeg(c,now);
  const H=Array.from({length:24},()=>({bySub:{},brk:0,tot:0}));
  for(const x of allSegs(c)){
    if(x.d!==d||x.t==='p'||(scope&&x.a!==scope))continue;
    for(let t=x.s;t<x.e;){
      const dt=new Date(t),h=dt.getHours(),nb=new Date(dt.getFullYear(),dt.getMonth(),dt.getDate(),h+1).getTime(),e=Math.min(x.e,nb),m=(e-t)/60000;
      if(x.t==='b')H[h].brk+=m;else{H[h].bySub[x.a]=(H[h].bySub[x.a]||0)+m;H[h].tot+=m}
      t=e;
    }
  }
  return H;
}
function fmt(m){m=Math.round(Math.abs(m));const h=Math.floor(m/60),n=m%60;return h&&n?h+' h '+String(n).padStart(2,'0'):h?h+' h':n+' min'}
function dec(x,d){return x.toLocaleString('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d})}
function nh(x){return x%1?dec(x,2).replace(/0$/,''):String(x)}
function hh(x){return nh(x)+' h'}


export {taskBlock,taskKind,switchFilters,filterSwitch,extraPts,stress,STRESS_WIN,STRESS_DAYS,keepWorked,EXAM_TIPOS,isMateria,pendingFromCal,proposeStuck,missWith,REPASO_MIN,RESCATE,specialDays,classesOn,attended,askAsis,classMins,creditHours,subEnd,freqOf,FORMATO2,MARGEN,parseV2,normFicha,normCal,matchSub,applyFicha,applyTareas,applyCal,migrateSub,cuatOf,pDate,caminoOf,pathOf,passes,walk,resolver,pendingGrades,passed,finished,cutName,mergeProposal,mergeSubs,postpone,leaveTask,OVER_LEFT,times,rhythm,segsByKey,taskList,hourly,closeOpen,finishOpen,startOpen,alerts,BRK_EVERY,BRK_LEN,dayStats,pinTask,setDayOrder,DAY_START,DAY_END,FAR,FORMATO,LVIN,LV,MIN_CHUNK,addDays,addManual,allSegs,allocate,applySub,brkK,buildItems,carryOver,changes,cleanSlots,clock,clockAt,closeLibre,closeSeg,cmpItems,dayBlocks,dec,diffSub,discardRun,emptyProgress,emptySub,endDay,exportSub,findItem,finishTask,fmt,fmtClock,freeLog,goBreak,goPause,hh,isDate,ladder,makeDay,markDone,migrateApp,minDate,monday,newState,nextKey,nextStep,nh,normalize,objectives,okWith,parseText,proposeNew,proposeStretch,pushSeg,removeManual,resumeWork,schedSlots,slotsHours,slug,startDay,startExtra,stats,studyHours,subState,switchTask,targetRow,taskCount,taskIndex,toClock,toMin,toTime,trimRun,unmarkDone,unpause,weekIdx,weeksOf,withHours};
