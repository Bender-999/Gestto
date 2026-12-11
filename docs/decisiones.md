# Decisiones tomadas

Estas respuestas las dio el usuario. No se cambian sin preguntarle.

| Tema | Decisión |
|---|---|
| Revisión | Desde la versión 3 no hay fase de revisión: revisar forma parte de hacer la tarea. Lo que se guardó como revisión cuenta como estudio de la tarea |
| Tiempo agotado | La cuenta atrás sigue en negativo, sin sonido |
| Exámenes | Problema a problema, salvo los marcados como simulacro, que van enteros con un solo temporizador |
| Entrada de la IA | Copiar y pegar un JSON con formato fijo (`hoja-carga/1`) |
| Reparto | Desde la versión 3, uno solo: por peso (ver la parte 5 abajo y `peso-v2.md`). Se quitaron «Prioridad y fecha» y «Porcentajes». Las tareas se ordenan dentro de cada prueba por frecuencia × prioridad |
| Mínimos diarios | Se cubren primero y el resto va según el modo. Si no caben en un día, solo se avisa y ese día no se aplican |
| Bloques | Una asignatura por bloque al día, las más importantes antes, sin intercalar salvo cambio manual |
| Fin de bloque | Si una tarea queda a medias y queda día, el bloque se alarga hasta acabarla |
| Tareas enteras | Cada tarea va entera a un día. Solo se parte si no cabe en lo que queda del día, y el resto va al siguiente. Los exámenes (grupos de tipo examen) y los simulacros nunca se parten: esperan a un día con hueco, salvo que duren más que cualquier día. Antes el plan repartía cada tarea entre todos los días hasta su fecha (150 min en 10 días eran 15 min al día) y se quitó |
| Horario | Se rellenan los días que se marcan, editables uno a uno. Se descuentan minutos de descanso por hora de estudio |
| Botón de parada | Parar abre Pausa o Acabar día. La pausa no cuenta como estudio ni como descanso |
| En espera | Una asignatura entra en el plan si tiene tareas o si su fecha está a menos de 30 días (editable). Con fecha cercana y sin tareas, avisa |
| Tareas manuales | Desde la asignatura o la ventana del día, con minutos aproximados. Desde Sesión, sin minutos: cuenta lo que tardes como estudio de esa asignatura |
| Reimportar | Actualiza conservando el progreso por id de tarea y no toca las tareas manuales |
| Uso | Solo para el usuario, sincronizado entre sus dispositivos (Windows e iPhone) |
| Sesión con varias asignaturas | Primero una asignatura y luego otra, sin saltar entre ellas |

## Añadidas en la versión 2 (16 de noviembre de 2026)

| Tema | Decisión |
|---|---|
| Plataforma | App web instalable (PWA) en Windows y en el iPhone, con los datos sincronizados |
| Sincronización | Firebase (Firestore y cuenta de Google). Se descartaron Google Drive y OneDrive porque guardan archivos enteros y el móvil y el PC se pisarían |
| Estética | Se mantienen la paleta y las tipografías. Todo redondeado: «tan cuadrado se ve antiguo» |
| Controles | Nada de desplegables, campos numéricos ni selectores de hora nativos. Se usan botones − y +, fichas, bloques, interruptores, un calendario y un desplegable propios |
| Horario | Varias franjas por día. Doble clic en un hueco añade una franja, arrastrar la mueve y los bordes la alargan. Doble clic sobre una franja abre sus horas de estudio en hh:mm, donde también se borra. Sin botones de inicio y fin |
| Marcar hecha a mano | Desde la ventana del día se elige qué día se hizo: hoy, el día planificado, ayer u otro día |
| Mover tareas | «Mover» fija la tarea en otro día de estudio: el plan la respeta y reparte lo demás alrededor; si no cabe entera, lo que sobra va al siguiente hueco. «Soltar» la devuelve al reparto automático. Dentro de un día se reordena arrastrando, y se puede intercalar asignaturas |
| Selección múltiple | En la ventana del día, la lista lleva cabeceras por asignatura y por grupo con su casilla. Se entra en selección con «Seleccionar» o manteniendo pulsada una tarea. Con varias seleccionadas: marcarlas hechas (eligiendo el día), moverlas a otro día, soltar su fijación o arrastrarlas juntas como un bloque |
| Versión simplificada | Para el móvil, con un interruptor manual por dispositivo («Usar la versión simplificada en este dispositivo» / «Versión completa»). Muestra un solo día por página (‹ ›, deslizar, «Volver a hoy»), en general y sin separar por asignaturas en la navegación, con un botón grande «Empezar sesión». Desde el día se marcan, mueven y reordenan tareas como en la ventana del día del PC |
| Sesión simplificada | Tarea actual, temporizador grande y botones grandes: Tarea hecha, Descanso y Parar. Tarea fuera del plan, Quitar 5 min y Cambiar de tarea van en «Más» |
| Resumen del día | Al acabar el día: estudio real frente a previsto, descansos y pausas, bloque más largo, reparto por asignatura y tareas hechas con lo que tardaste frente a lo estimado. También se abre desde cualquier día pasado |
| Gráfico de días | 3, 7, 10 o 14 días (se recuerda en cada dispositivo), botones ‹ Hoy › con animación y sin barra de desplazamiento. Meses separados con su nombre, hoy remarcado, fines de semana sombreados, hueco libre rayado, nombre de la asignatura en cada tramo y una sola cifra por día. Tocar un día abre su ventana |
| Barra de la sesión | Fija abajo en todas las pantallas menos la de sesión, mientras hay una sesión abierta. Lleva el estado, la tarea, el tiempo y dos botones: Descanso o Reanudar, y Hecha (A revisar, Revisada). Tocarla abre la sesión. Sustituye a «Volver a la sesión» |
| Avisos | Se descartó una Actividad en directo como la de Symmetry: solo la pueden tener las apps nativas (Mac, Xcode y cuenta de desarrollador). También se descartaron los avisos con la app cerrada (Web Push): necesitan un servidor, el plan Blaze de Firebase con tarjeta y una clave secreta. Los avisos salen solo con La Hoja abierta |
| Qué avisa | «Tiempo cumplido» cuando la tarea llega a lo estimado, «Toca descanso» tras 50 min de estudio seguido y «Se acabó el descanso» a los 10 min. Una pausa o un hueco de 10 min o más cuenta como descanso. En pausa no avisa. Sin aviso de pausa olvidada |
| Cómo avisa | Si la estás mirando, un aviso arriba dentro de la app (y vibración donde se pueda). En Windows, con permiso, notificación del sistema si la app está detrás o minimizada; se activa desde el pie de la página. En el iPhone no: la app se para en segundo plano. Si vuelves a la app en los 10 min siguientes, el aviso sale al abrirla |
| Cuenta | En Configuración › General › Cuenta: con quién está sincronizado y el botón Salir. Arriba de la página solo sale un aviso si falta entrar con Google |
| Tareas hechas | Al marcarla hecha sale de las listas (ventana del día, móvil, asignatura: pasa a «Archivadas») y del gráfico; sigue contando en el resumen del día y en Datos. Durante unos segundos sale un aviso con «Deshacer», y al final de cada día hay una sección «Hechas» plegada para desmarcarla |
| Asignatura › Prioridades y tiempos | Cada grupo dice cuántas tareas lleva hechas y cuánto queda. Cada tarea tiene su casilla: se marca hecha hoy o se desmarca desde ahí |
| Tareas de cada día | Una tarea puede no tener tiempo total: lleva un rato al día y sale cada día de estudio hasta que la marques acabada (o llegue su fecha límite). En la sesión: «Por hoy» (cuenta el rato y sigue mañana) y «Acabada». En la ventana del día: «Hecha por hoy» o «Acabada del todo». Desmarcarla la reabre |
| Dónde se crean | La asignatura («Una vez» o «Cada día hasta acabarla»), la ventana del día o la lista del móvil (una de una vez queda fija en ese día; una de cada día empieza ese día), la sesión («Tarea fuera del plan»: «Solo ahora» o «Varios días») y el texto de la IA (`minutos_por_dia`) |
| Pantalla de sesión | Sin la fila de asignaturas: solo las pestañas y la sesión |
| Sesión a pantalla completa | Al tocar el cronómetro, el recuadro de la sesión ocupa toda la pantalla con sus botones (reanudar, descanso, parar…). Lo de debajo (estudio de hoy, tarea fuera del plan, cambiar de tarea) no sale. Se sale tocando otra vez el cronómetro o con Esc. El cronómetro tiene puntero de botón, no de lupa. En el iPhone la barra de Safari solo se quita con la app en la pantalla de inicio |
| Mis datos por periodo | Arriba se elige Día (hoy por defecto), Semana (lunes a domingo) o Todo, con flechas para ir hacia atrás y «Hoy» para volver. No se avanza más allá del periodo actual. Toda la página (cifras, gráfica y tablas) se calcula para ese periodo. En la semana, los días que no han llegado solo enseñan lo previsto. «Todo» solo enseña hasta hoy |
| Gráficas de Mis datos | Al estilo de Tiempo de uso del iPhone, en una tarjeta: arriba el total del periodo; luego la semana (barras verticales por día apiladas por asignatura, lo previsto como contorno discontinuo y la línea de la media); debajo el día elegido por horas (0–24, escala de 60 min); y la leyenda con el tiempo de cada asignatura. En la vista de día, el día elegido va en color y los demás en gris. Tocar un día de la semana lo elige. Las cifras van debajo de las gráficas |
| Total del día en el móvil | En la pantalla del día, hoy (en cuanto hay estudio) y los días pasados enseñan el estudio real «de X previstas», igual que el resumen. Los días futuros y hoy antes de empezar enseñan las horas previstas. La barra es de tareas hechas sobre las del día |
| Resumen del móvil | En la versión simplificada, el resumen del día lleva: el total con su barra de progreso, las mismas gráficas que Mis datos (semana y día por horas, con la leyenda por asignatura) y debajo las cifras (descanso, bloque más largo, pausa). Sin lista ni cifra de tareas hechas. Tocar un día de la semana abre su resumen |
| Detalle en la gráfica de Mis datos | Al pasar el cursor (o tocar en el móvil) por una barra: asignatura, horas dedicadas y tareas hechas ese día; en la gráfica por horas, los minutos de esa hora. También en el descanso y en lo previsto |
| Nombre | La app se llama **La Hoja**. El repositorio es Gestto |
| Tus días | Sin lista de días: solo el calendario. Un clic añade o quita el día, dejar el cursor encima (o mantener pulsado en el móvil) muestra su ficha (horas, franjas, plan por asignatura y fechas límite) y doble clic abre una ventana para editar sus franjas |
| Día con franjas | El nombre del día se rellena en oscuro. Si se quitan todas las franjas, el día pasa a «Libre» |

## Remodelación, parte 1 (9 de diciembre de 2026)

| Tema | Decisión |
|---|---|
| Tiempo de una tarea | Un solo tiempo en toda la app: el corregido con tu ritmo. Si la tarea está empezada, en todas partes sale lo que queda (corregido menos lo estudiado, contando todos los días). En la asignatura se ve además el estimado, que es lo que se edita |
| Pasarse del tiempo | Si ya estudiaste más que el tiempo corregido y la tarea no está hecha, le quedan 15 min |
| Corrección del tiempo | Automática y siempre activa, por tipo de tarea (ejercicios, examen, bloque y las añadidas a mano). Pesa más lo reciente, descarta lo raro y con pocos datos se queda cerca del estimado. Se quitó «Corregir con mi ritmo» y el % para revisar |
| Dónde se ve el ritmo | Solo en los tiempos de las tareas: no hay cifras de ritmo en pantalla |
| Lo estudiado en el gráfico | Cada barra lleva abajo el estudio real del día (color lleno) y encima lo que queda (color claro). La ventana del día y las tarjetas del plan dicen «2 h 27 estudiadas · queda 1 h 30 de 5 h» |
| Contar tareas | Cuenta cada tarea de una vez (también cada parte de un simulacro) y cada tarea de cada día una sola vez, al acabarla. No cuentan los bloques de la semana, las diarias ni las de fuera del plan |
| Formato de tiempos | Siempre «4 h 45». El formato de reloj («1:47:25») queda solo para los cronómetros en marcha |

## Remodelación, parte 2 (9 de diciembre de 2026)

| Tema | Decisión |
|---|---|
| Dejar a medias, dar por hecha, saltar | En la sesión, en una fila pequeña bajo los botones grandes (también en el móvil). No salen en las tareas de cada día ni en las de fuera del plan |
| Al dejar a medias o saltar | La tarea sale del plan de hoy y vuelve desde mañana, con lo que le falta. Se puede elegir hoy con «Cambiar de tarea» o fijarla con «Mover» |
| Dar por hecha | Se cierra con lo estudiado y no cuenta para el ritmo. Al desmarcarla vuelve a contar |
| Pasada de tiempo | Si la dejas a medias cuando ya te pasaste del tiempo corregido, le quedan 15 min y no cuenta para el ritmo. La sesión cuenta atrás esos 15 min, como el plan |
| Deshacer en la sesión | «Tarea hecha», «Acabada», «Dar por hecha», «Dejar a medias» y «Saltar» llevan aviso con «Deshacer», que vuelve a la misma tarea con el cronómetro como estaba |
| Móvil en horizontal | Solo la sesión de la versión simplificada: a la izquierda la tarea y el cronómetro; a la derecha los botones uno encima de otro. Todo sin bajar, también a pantalla completa |

## Remodelación, parte 3 (9 de diciembre de 2026)

| Tema | Decisión |
|---|---|
| Formato de los textos nuevos | `hoja-carga/2`, con `tipo`: calendario, asignatura, tareas o proyecto. La app sigue leyendo `hoja-carga/1` |
| A qué prueba va una tarea | A la siguiente prueba de tu camino que evalúe su tema. Una prueba aprobada (o compensada) libera el bloque y sus tareas salen del plan. Pasada sin nota, la app la pide y mientras las tareas van a la siguiente |
| Margen | El temario de un examen (parcial, final, test, oral) debe estar hecho 3 días antes. Los simulacros van en esos 3 días. Las entregas y los hitos no llevan margen |
| Sin créditos | El plan cuenta la asignatura como de 6 ECTS y lo avisa en su ficha |
| Fechas aproximadas | Si la guía solo da la semana, el viernes de esa semana. Un final sin fecha, el primer día de su periodo de exámenes. Se cambian a mano en la ficha |
| Sin nota | «No lleva nota» cierra una prueba (entregas o fechas límite antiguas) como superada |
| Datos antiguos | Las fechas límite pasan a pruebas. «Unir asignaturas» propone las que parecen la misma por el nombre; al unir, descarga antes una copia de todos los datos |
| Terminada | Pasado su cuatrimestre (hasta la extraordinaria si no está aprobada) o a mano. Sale del plan y conserva sus datos |
| Proyectos | Horas por semana repartidas entre los días de estudio de cada semana, como una tarea de cada día. Hitos con fecha |

## Remodelación, parte 4 (9 de diciembre de 2026)

| Tema | Decisión |
|---|---|
| Clases | Salen del texto de calendario: cada día sigue el horario de su semana, salvo festivos y días sin clase, días con horario de otro día y cambios puntuales. Se ven en la ventana del día y en el día del móvil |
| Clases y estudio | Son aparte: no se descuentan de las franjas de estudio |
| Asistencia | Al acabar el día, la app pregunta a qué clases fuiste, con todas marcadas como que fuiste. Sin contestar, cuentan como asistidas. Se puede cambiar en la ventana de cualquier día pasado |
| Créditos y horas | En Mis datos: clases a las que fuiste + estudio, frente a créditos × 27 h (ajustable), desde el inicio del cuatrimestre |

## Remodelación, parte 5 (9 de diciembre de 2026)

| Tema | Decisión |
|---|---|
| Orden de cada día | Proyectos (sus tareas dentro de sus horas), tareas diarias y de cada día, mínimos al día, días de margen (un simulacro entero o 1 h de repaso), el reparto por peso y, si sobra, repaso de la prueba más cercana |
| Puntos de una prueba | Importancia (créditos × % de la nota) × carga (lo que queda ÷ horas hasta su límite) × cercanía (1 + 7 ÷ días)². Rescate: la que no llegaría recibe su parte proporcional al tiempo que queda, más un 20 % |
| Repaso | Una tarea por día para cada examen que es objetivo ahora (la final de recuperación no sale mientras puedas aprobar por parciales). En la sesión va con cronómetro, sin cuenta atrás |

## Remodelación, parte 6 (9 de diciembre de 2026)

| Tema | Decisión |
|---|---|
| Estilo | «Papel», elegido entre tres direcciones (Nítido, Directo y Papel): fondo crema, terracota, títulos y cifras grandes en Fraunces, texto en IBM Plex Sans y datos en IBM Plex Mono. Modo oscuro en marrón cálido. Icono en terracota |

## Distribución (3.1)

| Tema | Decisión |
|---|---|
| Navegación | Columna a la izquierda con General arriba; en pantallas estrechas pasa a una fila arriba |
| Plan | Se quita. Lo de cada día, en la ventana del día desde el gráfico |
| Reparto | Se quita la tarjeta. Prioridad, mínimo al día y «Activa» van en cada asignatura; el orden, arrastrando en la columna |
| Notas por poner | Arriba en General, solo cuando hay alguna (y en el día del móvil) |
| Gráfico de días | Solo en General |
| Tus días | Calendario del mes de siempre, con festivos, días sin clases, cambios de clase y pruebas marcados en cada día y una lista del mes al lado |
| Cuántas horas añadir | Debajo de Tus días. Dos propuestas como mucho. Lo que no llega ni con el máximo no cuenta para las propuestas y se explica aparte |
| Margen de examen ya empezado | Las tareas de ese examen cuentan hasta el día de la prueba |
| Tareas hechas | Se archivan en la asignatura; botón «Archivadas» con «Reabrir» |
| Stress-O'meter | Barra vertical a la izquierda del gráfico de días, con tres tramos: relajado (azul, 1–4), moderado (naranja, 4–7) y alto (rojo, 7–10), y una marca en la puntuación. Cuentan el examen más cercano y los que caen hasta dos semanas después. Para cada uno, lo que queda de sus tareas y de las de los anteriores frente a tus días marcados hasta 3 días antes; manda el más justo. Un día vale la media de tus días marcados hasta esos exámenes. Sobran 7 días = 1; faltan 7 días = 10 |
| Explicaciones | Nunca como párrafo a la vista: un icono «i» junto al título, la etiqueta o el botón, con la explicación en una burbuja al pasar el cursor (o al tocarlo en el móvil). Los datos, los avisos y las pantallas vacías siguen a la vista |
