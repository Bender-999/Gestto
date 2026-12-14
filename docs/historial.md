# Historial

## 3.2.11 (14 de diciembre de 2026)

- Sesión en el ordenador: más separación entre los botones (24 px en la fila pequeña), que se pegaban al crecer con el ratón.

## 3.2.10 (14 de diciembre de 2026)

- Sesión en el ordenador: al quitar el ratón, los botones esperan 2,5 segundos antes de esconderse (y el cronómetro, antes de crecer).

## 3.2.9 (14 de diciembre de 2026)

- Sesión: hacia la derecha solo salen tareas pendientes; las hechas (o dadas por hechas) de hoy quedan hacia atrás. Una dada por hecha se marca así.
- Sesión en el ordenador: con los botones escondidos, el cronómetro es más grande y encoge a la vez que suben los botones. «Volver a la actual» y «Reabrir» también salen al pasar el ratón.
- Móvil: sin flechas en la sesión, solo se desliza el dedo. Versión simplificada: los botones de la sesión llevan signos en vez de texto (✓ hecha, taza de descanso, ■ parar, ▶ reanudar…), con el nombre al mantener o con el lector de pantalla. En horizontal vuelve a caber todo en una pantalla: cronómetro a la izquierda y botones a la derecha.

## 3.2.8 (14 de diciembre de 2026)

- Sesión en el ordenador: los botones de control (Tarea acabada, Descanso, Parar y la fila de Dejar a medias, Dar por hecha y Saltar por ahora) solo salen al pasar el ratón por su sitio. Suben desde abajo, primero la fila grande y luego la pequeña. La fila más cerca del ratón crece y la otra se hace más pequeña y transparente. Sin ratón (iPhone) se ven siempre.

## 3.2.7 (14 de diciembre de 2026)

- Sesión: fuera la barra de Estudio hoy, Descanso hoy, Esta tarea y Después cambias a.
- Sesión: flechas para mirar las tareas anteriores y siguientes del día sin dar la actual por acabada. En el ordenador salen al pasar el ratón por los laterales del recuadro, con un degradado desde el borde; también van con ← y →. Sin ratón (iPhone) hay flechas finas siempre a la vista y se puede deslizar el dedo, también en la versión simplificada. Mientras miras otra, la tarea en curso queda arriba en pequeño con su reloj; tocarla te devuelve. Una pendiente se puede empezar con «Empezar esta» y una hecha, reabrir. Abajo, unos puntos marcan en qué tarea del día estás.

## 3.2.6 (14 de diciembre de 2026)

- Cambiar de tarea: dentro de una clase salen siempre los filtros que tiene. Tipo (examen, práctica, trabajo), prueba y bloque del temario. Antes solo salían si las tareas iban a dos pruebas o dos bloques distintos. Una tarea sin tema toma el bloque de su prueba si esa prueba es de un solo bloque. Si la asignatura no tiene bloques, se filtra por grupo de tareas. Los bloques sin tareas pendientes salen apagados.

## 3.2.5 (14 de diciembre de 2026)

- Cambiar de tarea en la sesión: el desplegable trae filtros arriba. Primero la clase (materia o proyecto) y, dentro, el examen (o hito) y el bloque. La lista de abajo solo enseña lo que encaja, sin el tope de 80 tareas de antes en la clase elegida.

## 3.2.4 (14 de diciembre de 2026)

- Trabajos voluntarios: con «Lo hago» activado sale el botón «Entregado». Entregado, el trabajo sale del plan y se le puede poner la nota de 0 a 10; la app enseña los puntos que suma (un 8 en uno de 0,2 puntos: +0,16 de 0,2). «Deshacer» lo vuelve a poner como no entregado.
- La casilla de la nota vuelve a su ancho (se estiraba a 220 px).

## 3.2.3 (12 de diciembre de 2026)

- Versión simplificada: el Stress-O'meter sale en la pantalla de hoy, debajo de la fecha, como barra horizontal (azul, naranja y rojo de izquierda a derecha) con la cifra, el nivel y el mismo icono de ayuda.

## 3.2.2 (11 de diciembre de 2026)

- Stress-O'meter a la izquierda del gráfico de días: de 1 a 10 según cuánto aprietan los exámenes de las dos próximas semanas (desde el más cercano). Azul relajado, naranja moderado y rojo alto. El icono explica qué exámenes cuentan y cuál es el más justo.
- Las explicaciones ya no ocupan sitio: cada una pasa a un icono «i» junto a su título, etiqueta o botón, y se lee en una burbuja al pasar el cursor o al tocarlo (en el iPhone se cierra tocando fuera). Afecta a Tu horario habitual, Tus días, la ventana del día, Pruebas, Hitos, Entrega, Tareas, Hasta dónde llegas, Créditos y horas, Estimado frente a real, las gráficas de Mis datos, Añadir (qué adjuntar a la IA), Añadir tareas (adónde irán), la tarea a mano y la tarea extra de la sesión, entre otras. En la barra vacía del horario queda solo «Libre».

## 3.2.1 (11 de diciembre de 2026)

- Fuera las «Horas de proyecto»: los proyectos ya no reservan horas a la semana (los bloques diarios sumaban tiempo aparte de sus tareas). Un proyecto ocupa solo el tiempo de sus tareas, repartidas hasta cada hito; para asegurar un rato diario, su «Mínimo al día». `horasSem` se queda en los datos guardados pero no se usa.

- Las tareas «cada día hasta acabarla» van en orden dentro de cada clase, también entre grupos: solo sale la primera sin acabar y la siguiente aparece al marcarla «Acabada». En la lista, las que esperan dicen «sale al acabar la anterior».

## Versión 3.2 (10 de diciembre de 2026)

- Actualizar: un solo texto para la IA con toda la información de la clase (pruebas, fechas, temario) y sus tareas, para que corrija la configuración y reorganice las tareas conservando sus id. La ficha puede traer `grupos`. La vista previa dice qué pruebas entran, se quitan o cambian de fecha.

- «Actualizar con texto nuevo» se abre dentro de la clase y acepta ficha, tareas o el texto completo. Lo hecho, con tiempo estudiado o con minutos reales no se borra aunque el texto nuevo no lo traiga (`keepWorked`); antes de aplicar se ve qué se conserva y qué entra. Las pendientes que el texto nuevo no trae se mantienen por defecto («Mantenerlas» o «Quitarlas»). El texto para pedir las tareas otra vez lleva las que ya tienes, para que la IA las reorganice conservando sus id.

- Tres tipos de clase: Materia, Proyecto y Trabajo (encargo corto con una entrega; `tipo: 'trabajo'`, `materia` opcional y una prueba `entrega`). Se archiva solo al pasar la entrega.
- «+ Añadir» prepara el curso: pestañas «Nueva clase» (tipo, cuál, lo que ya sabe La Hoja y texto para la IA) y «Calendario y horario». Las materias del horario que aún no están creadas salen para crearlas con su horario dentro del texto.
- Las tareas se añaden dentro de cada clase con «+ Añadir tareas»: se elige a qué prueba, entrega, hito o tema van (o toda la clase) y se añaden con la IA o a mano.
- Proyecto: hitos en una línea de tiempo; el hito final puede no tener fecha.
- Formato de la IA: tipo `trabajo`; `hitos[].final` y `hitos[].detalle` en proyecto; `clases[].nombre` en el calendario.

## Versión 3.1 (9 de diciembre de 2026)

Nueva distribución, diseñada antes en un lienzo y revisada con el usuario.

- Columna a la izquierda: General arriba, luego asignaturas y proyectos, y + Añadir. Se ordenan arrastrando (o con ↑ ↓ en los ajustes de cada una).
- Fuera el texto grande de arriba y la pestaña Plan. Lo de cada día se ve tocando un día del gráfico. Las notas por poner salen arriba en General.
- Fuera la tarjeta «Reparto»: prioridad, mínimo al día y «Activa» están en los ajustes de cada asignatura.
- «Tus días» vuelve a ser el calendario del mes, ahora con festivos, días sin clases, cambios de clase y pruebas, más una lista «En <mes>».
- «Cuántas horas añadir» en pequeño, debajo de Tus días: una línea si todo cabe, dos propuestas como mucho si falta y, si no llega ni con el máximo, quién y por qué.
- Arreglo: cuando ya han empezado los 3 días de margen de un examen, sus tareas cuentan hasta el día de la prueba en vez de quedarse sin sitio (y las propuestas ya no piden horas de más por ellas).
- Las tareas hechas se archivan: salen de la lista de la asignatura y se ven con «Archivadas», con «Reabrir».

## Versión 3.0, parte 6 (9 de diciembre de 2026)

- Estilo nuevo «Papel», elegido entre tres direcciones: crema y terracota, títulos en Fraunces, sin sombras en las tarjetas. Icono y colores del sistema a juego.

## Versión 3.0, parte 5 (9 de diciembre de 2026)

Peso de las tareas (`remodelacion.md`, punto 6, y `peso-v2.md`).

- `allocate` reparte cada día por el peso de cada prueba: proyectos y diarias primero, mínimos, días de margen con simulacros o repaso, reparto por puntos con rescate y repaso en el tiempo que sobra.
- Tareas de repaso por examen (`repaso`, `crono`): en la sesión cuentan hacia arriba.
- Fuera los modos «Prioridad y fecha» y «Porcentajes».

## Versión 3.0, parte 4 (9 de diciembre de 2026)

Clases, asistencia y créditos (`remodelacion.md`, puntos 5 y 6).

- Clases de cada día desde el calendario (`classesOn`), con festivos, días con horario de otro día y cambios puntuales.
- Asistencia: se pregunta al acabar el día, marcadas por defecto (`app.asis`).
- Mis datos: créditos frente a horas dedicadas (`creditHours`).

## Versión 3.0, parte 3 (9 de diciembre de 2026)

Modelo nuevo de asignaturas (`remodelacion.md`, punto 5). `app.v` pasa a 5.

- Textos nuevos de la IA (`hoja-carga/2`): calendario, ficha de asignatura, tareas por tema y proyecto. Los prompts están en «+ Añadir».
- Asignatura con créditos, cuatrimestre, temario (bloques y temas con sus semanas), pruebas y caminos. Cada tarea va a la siguiente prueba de tu camino que evalúa su tema (`resolver`, `walk`).
- Notas: al pasar una prueba, la app la pide. Liberar, compensar y «No lleva nota».
- Cuatrimestres y asignaturas terminadas. Proyectos con horas por semana e hitos.
- Conversión de los datos antiguos (`migrateSub`) y «Unir asignaturas» con copia descargada.

## Versión 3.0, parte 2 (9 de diciembre de 2026)

Segunda parte de la remodelación (`remodelacion.md`, puntos 3 y 4).

- Sesión: «Dejar a medias», «Dar por hecha» y «Saltar por ahora» (`leaveTask`). Las aplazadas vuelven desde mañana (`later`); las que no cuentan para el ritmo quedan en `norit`.
- Aviso con «Deshacer» al acabar o dejar una tarea desde la sesión.
- Una tarea ya pasada de tiempo cuenta atrás sus 15 min en la sesión, igual que en el plan.
- Móvil en horizontal: la sesión simplificada en dos columnas.

## Versión 3.0, parte 1 (9 de diciembre de 2026)

Primera parte de la remodelación (`remodelacion.md`, puntos 1 y 2).

- Un solo tiempo por tarea en toda la app, calculado en `times()` de `logic.js`: asignatura, plan, ventana del día, sesión, avisos y «Hasta dónde llegas» dicen lo mismo. Si la tarea está empezada, sale lo que queda.
- Corrección automática del tiempo por tipo de tarea (`rhythm()`), siempre activa. Se quitan «Corregir con mi ritmo» y el % para revisar.
- Se quita la fase de revisión de la sesión. Los tramos de revisión guardados cuentan como estudio de su tarea. `app.v` pasa a 4: una sesión abierta en revisión sigue como estudio.
- Gráfico de días, ventana del día y tarjetas del plan: estudiado y lo que queda.
- «Tareas hechas» cuenta cada tarea una vez (`taskList()`).
- Arreglos de la revisión: tiempos siempre como «4 h 45»; se ven las notas de la asignatura; la sesión ya no rehace la lista de tareas en cada tic; fuera `pace`, `orphan` y `spent`.
- Mis datos: estimado frente a real sin columna de revisión.

## Versión 2.9.1 (26 de noviembre de 2026)

- Corregido: en la versión simplificada, la pantalla del día sumaba lo estimado de las tareas (también las hechas) en lugar del estudio real. Hoy y los días pasados enseñan ahora el estudio real, como el resumen.

## Versión 2.9 (26 de noviembre de 2026)

- Versión simplificada: el resumen del día lleva las gráficas de Mis datos (semana y día por horas) y las cifras debajo. Se quita la lista de tareas hechas.
- `stChart` en `ui.js`: la tarjeta de gráficas, compartida por Mis datos y el resumen del móvil.

## Versión 2.8 (26 de noviembre de 2026)

- Mis datos con gráficas al estilo de Tiempo de uso: la semana arriba, el día por horas abajo y la leyenda por asignatura. Las cifras pasan debajo.
- `hourly` en la lógica: minutos por hora de un día, con prueba.

## Versión 2.7 (26 de noviembre de 2026)

- Mis datos: Día, Semana o Todo, con flechas para cambiar. Toda la página sigue al periodo. Ya no salen los días que no han llegado (en la semana, solo su previsto).
- Detalle al pasar el cursor por la gráfica: asignatura, horas dedicadas y tareas hechas.
- `stats` acepta un periodo y cuenta tareas por asignatura (`tasksBy`).

## Versión 2.6 (26 de noviembre de 2026)

- En la sesión ya no sale la fila de asignaturas.
- Al tocar el cronómetro, el recuadro de la sesión pasa a pantalla completa con sus botones. Se sale tocándolo otra vez o con Esc.

## Versión 2.5 (26 de noviembre de 2026)

- Las tareas hechas salen de las listas y del gráfico. Aviso con «Deshacer» y sección «Hechas» plegada al final de cada día.
- Tareas de cada día: un rato al día hasta marcarlas acabadas. Se crean desde Plan, la ventana del día, la sesión y el texto de la IA (`minutos_por_dia`, `desde`). En la sesión, «Por hoy» y «Acabada».
- «Añadir tarea a este día» en la ventana del día y en el móvil.
- `docs/formato-ia.md` lista todas las propiedades de asignaturas, grupos y tareas.
- Corregido: el plan partía cada tarea en trozos pequeños repartidos hasta su fecha límite (un examen de 150 min salía como 15 min durante 10 días). Ahora va entera; solo se parte si no cabe en el día, y los exámenes nunca.
- Corregido: en la asignatura, «Prioridades y tiempos» no enseñaba las tareas hechas. Ahora cada grupo dice cuántas lleva y cada tarea tiene su casilla.

## Origen (noviembre de 2026)

Empezó el 3 de noviembre de 2026 como un plan para preparar el examen de Estructuras (Tema 1, ETSIAE) y acabó siendo un planificador general para varias asignaturas y proyectos, publicado como artefacto en Claude.

1. Estimación de 25 ejercicios y balance frente a 4 tardes de 4 h 30 y un día de 8 h.
2. Configuración de días con calendario, prioridades y propuestas de cuántas horas añadir y dónde.
3. Sesión con temporizador (hacer, revisar, descanso) y página de datos.
4. Hoja genérica: asignaturas cargadas desde un JSON que genera una IA, con sección por asignatura y una general.
5. Horario habitual, mínimos diarios, bloques sin intercalar, pausa, tareas manuales y asignaturas en espera.
6. Gráfico de cabecera con una columna por día y el reparto por asignatura.

## Versión 2.4 (25 de noviembre de 2026)

- La cuenta pasa a Configuración › General › Cuenta. El mensaje de arriba solo sale si falta entrar.
- Barra de la sesión flotante: en las demás pantallas, con la tarea, el tiempo y los botones Descanso o Reanudar y Hecha. Tocarla abre la sesión.
- Avisos con La Hoja abierta: «Toca descanso» a los 50 min seguidos, «Se acabó el descanso» a los 10 min y «Tiempo cumplido» al llegar a lo estimado. Salen dentro de la app y, en Windows, también como notificación del sistema con la app minimizada.
- `alerts` en la lógica, con prueba.

## Versión 2.3 (25 de noviembre de 2026)

- Versión simplificada para el móvil, activable por dispositivo: un día por página con botón grande para empezar, sesión mínima con menú «Más» y resumen del día al acabar.
- `dayStats` en la lógica, con prueba.

## Versión 2.2 (25 de noviembre de 2026)

- Gráfico de días nuevo: 3, 7, 10 o 14 días, botones con animación, meses separados, hoy y fines de semana visibles, hueco libre rayado y nombres en los tramos.
- Ventana del día al tocar una columna: marcar hecha eligiendo el día, reordenar arrastrando y mover a otro día (la tarea queda fija).
- Al arrastrar, la tarea sigue al cursor y un hueco punteado marca dónde caerá.
- Selección múltiple con cabeceras por asignatura y grupo: marcar hechas, mover, soltar y arrastrar en bloque.
- Datos: `app.v` 3 con `app.dord`, y `pin` en cada asignatura.

## Publicación (25 de noviembre de 2026)

- Firebase configurado (proyecto `la-hoja-15712`): datos sincronizados con la cuenta de Google.
- Publicación automática en https://la-hoja-15712.web.app al subir a `main` y dirección de pruebas para cada solicitud de cambios.

## Versión 2.0.1 (16 de noviembre de 2026)

- La app pasa a llamarse **La Hoja**. El formato de la IA (`hoja-carga/1`) y la clave de los datos no cambian.

## Versión 2.0.0 (16 de noviembre de 2026)

- Repositorio propio: código separado en módulos (`logic`, `ui`, `controls`, `storage`), pruebas con `node --test` y documentación.
- App instalable (PWA) en Windows y en el iPhone, con service worker para funcionar sin conexión.
- Guardado preparado para Firebase (Firestore y Google) para sincronizar dispositivos. Sin configurar, guarda en el navegador.
- Estética redondeada y controles propios en lugar de desplegables, campos numéricos y selectores de hora nativos: botones − y +, barras de opciones, fichas, bloques, interruptores, un calendario y un desplegable.
- Horario con varias franjas por día: se añaden con doble clic, se arrastran y se estiran por los bordes, y sus horas de estudio se escriben en hh:mm. Los días del calendario también tienen franjas, que se editan en una ventana con doble clic.
- «Tus días» sin lista: calendario grande con ficha de cada día al dejar el cursor encima o mantenerlo pulsado.
- Migración automática de los datos de la v1 (una sola franja por día).

## Puntos débiles conocidos

- El temporizador sigue contando con la página cerrada. Si se apaga sin pulsar Parar, ese tiempo cuenta como estudio. Se corrige con «Quitar 5 min» o cerrando la sesión sin el último tramo.
- La revisión no reserva tiempo, así que el plan se queda corto al revisar. Se compensa con «Corregir lo que queda con mi ritmo real» o con el % de revisión por asignatura.
- Las dependencias solo funcionan dentro de una asignatura.
- Una tarea que desaparece del texto al reimportar deja de salir en el plan aunque estuviera hecha.
- Sin fecha límite, la propuesta de añadir días mira 60 días hacia delante.
- No se ha probado a fondo el guardado con muchas sesiones. Conviene revisar Mis datos tras los primeros días de uso.
