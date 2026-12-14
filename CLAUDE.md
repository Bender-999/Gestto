# CLAUDE.md

Guía para trabajar en este repositorio con Claude Code.

## Qué es

La Hoja (antes «Hoja de carga de estudio») es un planificador personal de un único usuario, estudiante de Ingeniería Aeroespacial. Lo usa en Windows y en el iPhone y quiere los datos sincronizados entre los dos. Toda la interfaz está en español de España.

## Cómo trabajar

- **Remodelación en curso (versión 3):** el plan y lo ya decidido están en `docs/remodelacion.md`. Léelo antes de tocar tiempos de tareas, asignaturas, pruebas o pesos.
- **Pregunta antes de construir** si algo no está claro o toca una decisión de `docs/decisiones.md`. El usuario prefiere responder preguntas antes que rehacer trabajo.
- Prueba los cambios: `npm test` para la lógica y `npm start` para verla en `http://localhost:5173`.
- **Subir a `main` publica la app** en https://la-hoja-15712.web.app (GitHub Actions + Firebase Hosting). La versión de `sw.js` se pone sola en cada publicación. Trabaja en una rama y abre una solicitud de cambios: tendrá su propia dirección de pruebas. Detalles en `docs/despliegue.md`.
- `firestore.rules` no se publica sola: tras cambiarla, `npx firebase-tools deploy --only firestore:rules`.
- El identificador del formato de la IA (`hoja-carga/1`) y la clave de `localStorage` (`hoja-carga`) se quedan como están aunque la app se llame La Hoja: cambiarlos rompería los datos y los textos ya generados.
- No añadas dependencias ni paso de compilación sin hablarlo. La app es HTML, CSS y módulos ES servidos tal cual.

## Arquitectura

- `js/logic.js` es lógica pura, sin DOM ni `window`: parseo del JSON de la IA (`parseText`), reparto por peso (`allocate`, ver `docs/peso-v2.md`), objetivos (`objectives`, `ladder`), propuestas (`proposeStretch`, `proposeNew`), Stress-O'meter (`stress`), sesión (`startDay`, `nextStep`, `goBreak`…) y estadísticas (`stats`). Todo lo nuevo de este tipo va aquí y con prueba en `tests/`.
  - **Tiempo de las tareas:** hay uno solo. `buildItems` da a cada tarea `est` (estimado), `m` (corregido con el ritmo), `spent` (lo estudiado) y `left` (lo que queda), todo con `times()`. El ritmo por tipo sale de `rhythm()`. Cualquier pantalla que enseñe un tiempo de tarea usa esos campos; no hagas cuentas propias.
  - Para contar tareas, `taskList()`.
- `js/ui.js` pinta con `render()` desde el estado `S` usando plantillas de texto y gestiona los eventos por delegación en `document`.
  - Pantallas (versión completa): columna `#scopes` (`renderScopes`: General, asignaturas, proyectos; se ordenan arrastrando con `data-sdrag`) y pestañas Sesión, Mis datos y Configuración. Al cambiar de pantalla, la píldora de la pestaña se desliza (`placePill`), lo de antes se apaga (`leaveScreen`, copia con `.sale`), las tarjetas nuevas suben una tras otra (`enterScreen`, clase `.entra`, `--dur-pant`) y en Sesión la columna se pliega (`body.foc`). No hay pestaña Plan: lo de cada día está en la ventana del día (`dayViewModal`) desde el gráfico, que solo sale en General.
  - Gráfico de días (`renderChart`): a su izquierda, el Stress-O'meter (`stressMeter`, con `L.stress`).
  - General (`renderGeneral`): notas por poner (`gradesCard`), `daysBlock` (calendario con lo de `app.cal`: `calInfo`, `monthEvents`), `hoursCard` (Cuántas horas añadir: `proposeStretch`, `proposeNew`, `proposeStuck`), `moreCard` y `scheduleBlock`.
  - Asignatura (`renderSubject`): las tareas hechas se archivan y se ven con el botón «Archivadas» (`showArch`). «+ Añadir tareas» abre `addTasksPanel` (a qué van: `tTgt`; con la IA: `taskPrompt`, `tCheck`; a mano: `manualForm` con el enlace).
  - Añadir (`renderAdd`): pestañas Nueva clase (`known()` arma lo que ya se sabe y va en `promptText`) y Calendario y horario.
  - Un control que cambia un valor lleva `data-set="<clave>"`, `data-id` opcional y `data-val` ya calculado. Lo procesa `applySet(key, id, val, el)`. Para un ajuste nuevo, añade un `case` ahí.
  - `touch()` pinta y guarda con un pequeño retardo. `commit()` pinta y guarda al momento.
  - Escapa siempre el texto del usuario con `esc()`.
- `js/controls.js` tiene los controles propios: `stepper`, `seg`, `chips`, `blocks`, `toggle`, `datePick`, `menu`, `slotsTrack` (franjas horarias con arrastre y doble clic, enlazadas con `bindSlots`) e `info` (icono de ayuda; en `ui.js` se importa como `ayuda` y lo enlaza `bindInfo`). **No uses controles nativos** (`select`, `input type=number/time/date`) en pantallas nuevas: al usuario no le encajan con la estética. Los textos libres (`input type=text`, `textarea`) sí valen.
- `js/storage.js` decide dónde se guarda. Las tres opciones exponen la misma interfaz: `db.doc(ruta).set/delete/onSnapshot` y `db.collection(nombre).onSnapshot`.

## Datos

Estado en memoria: `S = {app, subs, log}` (`app.v` = 5). Se guarda en documentos:

| Ruta | Contenido |
|---|---|
| `app/estado` | `S.app`: días, horario, ajustes, sesión en curso (`run`) |
| `asig/<id>` | Una asignatura con su progreso (`done`, `real`, `mins`, `lvl`…) |
| `log/<AAAA-MM>` | `{segs: [...]}`, tramos del temporizador de ese mes |

En Firebase, todo cuelga de `users/<uid>/`.

Plan a mano (versión 3 de `app`):
- `asig/<id>.pin[claveTarea] = 'AAAA-MM-DD'`: tarea fijada a un día con «Mover». `allocate` la coloca ahí antes que nada; si el día ya pasó o está cerrado, se ignora. Funciones: `pinTask`.
- `app.dord['AAAA-MM-DD'] = [claves]`: orden puesto a mano dentro de un día. Funciones: `setDayOrder`.
- Al marcar una tarea hecha desde la ventana del día, el usuario elige qué día la hizo (`markDone` con ese día).
- Gráfico de días: cuántos días se ven se guarda por dispositivo en `localStorage` (`la-hoja-ui`).

Tareas de cada día (abiertas):
- Una tarea con `minDia` (y `desde` opcional) en vez de `min`. En el texto de la IA: `minutos_por_dia` y `desde`.
- `buildItems` saca una tarea por día de estudio con clave `<sid>/<id>@AAAA-MM-DD`, `open: true` y `taskKey: '<sid>/<id>'`. «Por hoy» marca `done` de la del día; «Acabada» (`closeOpen`, `finishOpen`) marca también `done[taskKey]` y deja de salir. `unmarkDone` la reabre. `startOpen` la crea desde la sesión.
- Van en orden dentro de la clase (orden de grupos y de tareas): `buildItems` solo saca la primera sin acabar (`firstOpen`).
- Campo nuevo y opcional: no hace falta conversión ni subir `app.v`.

Tareas flexibles (sesión):
- `leaveTask(S, now, modo)` con `'medias'`, `'dada'` o `'saltar'`. Pasa a la siguiente tarea.
- `asig/<id>.later[clave] = 'AAAA-MM-DD'`: aplazada ese día; `buildItems` le pone `notBefore` al día siguiente. `pinTask` lo borra.
- `asig/<id>.norit[clave] = 'dada' | 'pasada'`: no cuenta para el ritmo. `unmarkDone` borra `'dada'`.
- Deshacer en la sesión: `sesSnap()` en `ui.js` guarda la sesión, el progreso de la asignatura y cuántos tramos había.
- Campos opcionales: sin conversión ni cambio de `app.v`. `applySub` los conserva al reimportar.

Modelo de asignaturas (versión 5 de `app`):
- `app.cuats` (cuatrimestres), `app.cal` (días especiales y horarios de clase), `app.asis`, `app.hCred`. Vienen del texto de calendario (`applyCal`).
- Asignatura: `creditos`, `cuat`, `bloques[{id, nombre, temas[{id, nombre, semanas}]}]`, `pruebas[{id, nombre, tipo, semana, fecha, bloques, partes, peso, libera, compensa, voluntario, puntos}]`, `caminos[{id, pruebas, siNo}]`. Progreso nuevo: `camino`, `notasP` (`'x'` = no lleva nota; en un voluntario, entregado sin nota todavía, y con nota suma `extraPts`), `fechas` (fecha real), `hago`, `terminada`. `minH` es el mínimo de horas al día.
- Grupos y tareas enlazan con `tema`, `bloque` o `prueba`. `resolver(S, s, hoy)` da su límite (fecha de la prueba menos `MARGEN` si es examen), prueba e importancia; `out` si está liberada. `pendingGrades`, `finished`, `subEnd`.
- `migrateSub` pasa los datos antiguos (fechas límite → pruebas) y se aplica al cargar. `mergeProposal` y `mergeSubs` unen asignaturas.
- Tipos de clase: materia (`tipo: 'asignatura'`, usa `isMateria`), proyecto y trabajo.
- Proyecto: `tipo: 'proyecto'` y pruebas de tipo `hito` (`final` para el último; puede ir sin fecha). Sin horas reservadas: solo el tiempo de sus tareas (el `horasSem` antiguo se ignora).
- Trabajo: `tipo: 'trabajo'`, `materia` (id, opcional) y una sola prueba `entrega` (sin margen). `finished` lo da por terminado al pasar la entrega. Sale de la columna salvo con «Entregados».
- `pendingFromCal(S)`: clases del horario cuya materia no está creada (para «Nueva clase»).
- Reparto: cada tarea lleva `tgt` (asignatura|prueba), `imp` (créditos × %), `w` (frecuencia × prioridad) y `pid`. `buildItems` saca también tareas de repaso por día (`repaso`, `crono`: la sesión cuenta hacia arriba), que no van en `pend`: `allocate` las usa en los días de margen y en el tiempo que sobra.
- Clases: `classesOn(S, día)` (clave `<sid>@HH:MM`). Asistencia en `app.asis[día][clave] = 0` si no fuiste y `_ok` cuando contestaste (`askAsis`). Horas: `classMins`, `creditHours`.

Versión simplificada (móvil):
- Se activa por dispositivo con `uiPref.simple` (también en `la-hoja-ui`). El botón para activarla y los avisos del sistema están en General › «Este dispositivo» (`moreCard`, `deviceBlock`); el pie `#modeSwitch` solo sale en la simplificada, con «Versión completa». `render()` llama a `renderSimple` y oculta la versión completa.
- Pantallas según `sp`: `'dia'` (`renderSimpleDay`, usa `dayView` y la lista de `dayViewModal(al, true)`; en hoy, el Stress-O'meter en horizontal con `stressMeterH`, que comparte el cálculo y la ayuda con `stressMeter` vía `stressData`), `'sesion'` (`renderSimpleSession`, mismos `data-act` que la sesión completa) y `'resumen'` (`renderSimpleSummary`, con `dayStats` de `logic.js` y las gráficas de `stChart`).
- Cambiar de día: `spGo`, botones `data-spgo` y deslizar (eventos táctiles).

Sesión y avisos:
- Moverse por las tareas del día (`navState`, `navZones`, `navBody`, `navDots`, `navStep` en `ui.js`): lista de `al.plan[r.day]` más la tarea en curso. `sesNav` es la clave que se mira (null: la actual); botones `data-sesnav`, teclas ← → y deslizar en `[data-sesswipe]`. Mirar no cambia la sesión; «Empezar esta» usa `switchTask`. Orden: hechas de hoy, la actual y las pendientes. Zonas `.sz` con degradado que solo se ven con `:hover`; sin ratón no hay flechas (solo deslizar). En la versión simplificada los botones de la sesión van con signos (`ICON`, `ICONS`) y no hay flechas.
- Botones de control de la sesión completa en `.ctl` (`data-ctl`): con ratón (`hover:hover`) salen al pasar por encima; un `mousemove` en `ui.js` pone `--sa/--oa/--sb/--ob` para que la fila más cercana crezca.
- Cambiar de tarea (`taskPicker` en `ui.js`): desplegable con filtros por clase y, dentro, tipo (examen, práctica, trabajo), prueba y bloque, o grupo si no hay bloques (`swF`, botones `data-swf`). Los filtros salen de `switchFilters` y `filterSwitch`; el tipo de cada tarea, de `taskKind`, y su bloque, de `taskBlock`.
- `#runbar` (`renderRunbar` en `ui.js`): barra fija abajo mientras hay `S.app.run` y no se está en la pantalla de sesión. Usa los mismos `data-act`; `data-runbar` abre la sesión. `tick()` actualiza `#rbT`.
- `alerts(S)` en `logic.js` calcula los avisos que vienen en la fase actual (`BRK_EVERY` 50 min, `BRK_LEN` 10 min). Solo depende del estado.
- Los avisos salen solo con la app abierta: `tick()` llama a `checkAlerts`, que muestra `showToast` y, si la app no está a la vista y hay permiso (`uiPref.notif`), la notificación del sistema. No hay servidor: se descartó Web Push por necesitar el plan Blaze.
- `sw.js` abre la app al tocar una notificación.

Horario (versión 2 de `app`):
- `app.sched[0..6]` (lunes = 0) es `{slots: [{ini: 'HH:MM', fin: 'HH:MM'}]}`.
- Un día del calendario es `{d, h, slots?, auto?}`. Si tiene franjas, `h` se calcula de ellas.
- Las horas de estudio descuentan `app.brkH` minutos de descanso por hora: `studyHours`.

**Si cambias la forma de los datos guardados**, sube `app.v`, añade la conversión en `migrateApp` (que debe poder ejecutarse dos veces sin cambiar nada) y una prueba. La v1 tenía una sola franja por día (`sched[i] = {on, ini, fin}` y `day.ini/fin`). La v4 quitó la fase de revisión (`review`) y `useRitmo`; los tramos `t: 'r'` del registro siguen contando como estudio de su tarea. La v5 trae cuatrimestres, calendario y asistencia, y quita `standby`; las asignaturas se convierten con `migrateSub`.

## Estilo

- Las variables de color, tipografía y radio están en `:root` de `css/styles.css` y hay modo oscuro automático. Usa siempre las variables.
- Estilo «Papel»: fondo crema, terracota de acento, bordes finos y sin sombras en las tarjetas.
- Radios: `--r-s` 6 px, `--r` 10 px, `--r-l` 14 px y `--r-xl` 20 px. Píldoras con 999 px. Nada cuadrado.
- Tipografías: Fraunces (con serifa) para títulos y cifras grandes, IBM Plex Sans para el texto e IBM Plex Mono para los datos.
- Zonas táctiles de 40 a 44 px como mínimo. Comprueba la pantalla a 390 px de ancho.
- Textos: frases cortas, sin jerga, en español de España.
- **Las explicaciones no van a la vista:** cómo se usa una pantalla, qué hace un ajuste o qué pasará con lo elegido va en `ayuda(texto)`, un icono junto al título (o a la etiqueta o el botón al que se refiere) que la enseña en una burbuja al pasar el cursor o al tocarlo. Sí van a la vista los datos, los avisos que piden hacer algo y los mensajes de pantalla vacía.
