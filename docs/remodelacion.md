# Remodelación de La Hoja (versión 3)

Plan acordado con el usuario el 9 de diciembre de 2026. Primero se concretan todos los puntos; después se construye por partes, cada una en su rama y con su solicitud de cambios. Cuando una parte se construya, sus decisiones pasan a `decisiones.md`.

Estado: puntos 1 a 6 concretados (quedan detalles abajo); punto 7 (estilo) se hará al final. Construido: partes 1 a 5 (puntos 1 a 6). Falta el estilo.

## 1. Revisión: incoherencias encontradas

### Tiempo de una tarea

No hay una sola función que diga cuánto dura una tarea y cuánto le queda; cada pantalla hace su cuenta. Ejemplo con Cortadura Ej 2 (55 min, revisión reservada 5 %, empezada otro día con 20 min haciendo y 10 revisando):

| Dónde | Muestra | Cálculo actual |
|---|---|---|
| Asignatura › Prioridades y tiempos | 55 min | `s.mins[k] \|\| t.min` |
| Plan y ventana del día | 28 min | `allocate`: `m × (1 + revPct) × ritmo − (hacer + revisar)` |
| Sesión y aviso «Tiempo cumplido» | 35 min | `clock`: `m − hacer` |
| Plan con ritmo activado | 60 min | Igual que el plan, con ritmo ×1,55 |
| «Quedan X» del grupo | Suma de estimados | No resta lo empezado |
| «Hasta dónde llegas» | `p.total` del plan | Con % de revisión y ritmo |
| Mis datos › Estimado frente a real | Estimado frente a solo hacer | Sin revisión |

### Otras incoherencias

- Hoy en la versión completa: la ventana del día y la tarjeta de Plan dicen «X planificadas de 5 h» (solo lo pendiente); el móvil y Mis datos, el estudio real. El gráfico de días no enseña lo hecho: un día terminado sale vacío.
- Plan enseña «×ritmo» aunque la corrección esté apagada.
- «Tareas hechas 3/57» cuenta cada día de una tarea de cada día y cada bloque semanal como una tarea.
- Con varias fechas límite, las fechas no se pueden cambiar desde la app.
- Formatos de tiempo mezclados: «4,75 h», «4 h 45», «1:47:25».
- Dos campos `minDia` con significados distintos: horas mínimas al día de la asignatura y minutos al día de una tarea abierta.

### Código sin enlazar

- `notas` de la asignatura: se leen y se exportan, no se ven.
- `orphan` de `allocate` (tareas hechas en días fuera del calendario): se calcula y no se usa.
- `spent` de `allocate`: se devuelve y no se usa.
- `standby` («Fecha cercana»): solo cambia una etiqueta.
- `clock` llama a `findItem` (que rehace todas las tareas) en cada tic de la sesión, dos veces por segundo.

## 2. Tiempo de las tareas y su corrección

Decidido:

- **Un único tiempo por tarea en toda la app**: el tiempo corregido. Si la tarea está empezada, en todas partes pone lo que queda (corregido menos lo hecho). En la asignatura se ve además el estimado original. Una sola función en `logic.js` lo calcula y todas las pantallas la usan.
- **Se quita la fase de revisión.** Las tareas solo tienen «hacer»; revisar forma parte de hacerla. Desaparecen `revDef`, `revPct`, `rev` y la fase `review` de la sesión (los tramos `r` ya guardados cuentan como estudio de la tarea).
- **Corrección automática por tipo de tarea**, siempre activa. Un ritmo por tipo (ejercicios, examen, bloque…), dando más peso a lo reciente y descartando tareas raras (dejadas en marcha, muy cortas). Solo cuentan las tareas acabadas enteras. Se quita el interruptor «Corregir con mi ritmo».

Problemas del cálculo actual que esto resuelve: el real incluía revisar y el estimado no (ritmo inflado y revisión contada dos veces con el %), un solo ritmo por asignatura, todas las tareas pesaban igual, y solo afectaba al plan.

## 3. Tareas flexibles

Decidido. En la sesión, además de «Hecha»:

- **Dejar a medias**: sigue pendiente con lo que le falta, que se calcula solo (tiempo corregido menos lo hecho). Va donde toque por prioridad y fecha, como cualquier pendiente.
- **Dar por hecha**: se cierra aunque no esté entera.
- **Saltar por ahora**: vuelve al plan sin más.

Las tareas a medias o dadas por hechas sin acabar no cuentan para el ritmo.

Si ya te pasaste del tiempo corregido y la dejas a medias, le quedan 15 min y no cuenta para el ritmo.

## 4. Móvil en horizontal

Decidido: solo la pantalla de sesión de la versión simplificada. En horizontal, dos columnas: a la izquierda la tarea y el cronómetro grande; a la derecha los botones uno encima de otro. Todo sin bajar, también a pantalla completa.

## 5. Asignaturas a largo plazo

Decidido:

- **Asignatura → bloques y temas → tareas.** La asignatura dura todo su cuatrimestre. Su temario va en bloques y temas (como en la guía de aprendizaje) y las tareas cuelgan de un tema.
- **Pruebas.** Cada prueba (parcial, final, extraordinaria, entrega, trabajo, prácticas, laboratorio) tiene fecha o semana, duración, % de la nota, nota mínima y los bloques que evalúa. Una tarea va a la siguiente prueba de tu camino que evalúe su tema.
- **Formas de aprobar.** En cada asignatura eliges tu camino (p. ej. progresiva o solo final). Al pasar la fecha de una prueba, la app te pide la nota. Si con ella liberas el bloque (según las reglas de la guía), sus tareas salen del plan del final; si no, siguen para la siguiente prueba que lo evalúe.
- **Semanas de los temas:** se guardan y se ven (qué tema toca cada semana), pero el plan no las usa.
- **Fechas de las pruebas:** las guías dan la semana. La app pone el último día de esa semana como fecha aproximada y te pide la real cuando se sepa.
- **Trabajos voluntarios** (p. ej. los TIV de Diseño Gráfico): opcionales. Los que marques como «los hago» entran en el plan con su peso según los puntos que dan.
- **Festivos y vacaciones:** días de estudio normales; solo cambian las clases.
- **Cuatrimestres con fechas** (p. ej. septiembre–enero y febrero–junio). Cada asignatura pertenece a uno o es anual. Al acabar el cuatrimestre, sus asignaturas pasan a terminadas con todos sus datos y salen del plan.
- **Proyectos** (Control y Estabilidad, TFG, EuRoC…): sin fin obligatorio, con objetivo de horas por semana y entregas o hitos opcionales con fecha.
- **Asistencia**: al acabar el día la app pregunta a qué clases fuiste. Las asistidas cuentan en las horas de la asignatura.
- **Datos actuales**: se pasan al modelo nuevo uniendo las que son la misma asignatura («Diseño Gráfico Parcial 1» pasa a Diseño Gráfico con su prueba Parcial 1). Se enseña antes de aplicarlo y se guarda copia.

### Los textos de la IA

Todo entra en la app con textos generados por una IA, como ahora. Habrá tres:

1. **Calendario** (a partir del calendario y el horario de la escuela):
   - Cuatrimestres: inicio y fin de clases, semana 1, periodo de exámenes.
   - Festivos y días sin clase.
   - Días que siguen el horario de otro día (p. ej. «el martes 9 se da horario de lunes»).
   - Clases semanales de cada asignatura: día, horas, tipo (teoría, problemas, laboratorio), aula y grupo.
   - Cambios puntuales: clases movidas o recuperadas.
2. **Ficha de la asignatura** (a partir de la guía de aprendizaje):
   - Código, créditos, curso, semestre, carácter, profesores y recursos.
   - Temario en bloques y temas, con la semana en que se da cada tema.
   - Pruebas: nombre, tipo, semana o fecha, duración, ponderación, nota mínima, bloques que evalúa y en qué evaluación entra (progresiva, global, extraordinaria).
   - Formas de aprobar: caminos posibles y sus reglas (liberar un bloque con 5, compensar con 4, fórmula de la nota, qué se guarda para la extraordinaria).
3. **Tareas** (a partir de hojas de problemas, exámenes de otros años, etc.): por tema. Se puede pegar un bloque o la asignatura entera; lo pegado añade o actualiza solo lo suyo.

A la IA hay que darle el PDF de la guía, no el texto copiado: la tabla de semanas va dibujada con puntos y al copiar el texto se pierde en qué semana cae cada cosa.

Formato propuesto, con ejemplos de tus documentos: `formato-ia-v2.md`.

Documentos de ejemplo ya revisados:
- Estructuras 2026-27: progresiva con PEI1 (67 %, semana 10) y PEI2 (33 %, semana 15), bloques liberables con 5 y compensables con 4, final y extraordinaria por partes.
- Mecánica de Fluidos II 2026-27: un único examen del 100 %.
- Diseño Gráfico 2026-27: dos partes (Diseño 65 %, Información Técnica 35 %) con mínimo de 3 para hacer media, PEI que solo libera Información Técnica (semana 13) y trabajos voluntarios que suman hasta 1,5 puntos.
- Calendario escolar 2026-27 de la ETSIAE y horarios del primer cuatrimestre de tercero (hasta el 23 de octubre y desde el 26), con una columna por especialidad.

Decidido: el formato nuevo es `hoja-carga/2`, y la app sigue leyendo `hoja-carga/1`.

## 6. Créditos y pesos

Decidido:

- **Créditos ECTS** en cada asignatura. Horas teóricas = créditos × 27 h (la UPM recomienda 26–27 h por crédito; ajustable).
- **Horas dedicadas** = clases asistidas + estudio registrado. En Mis datos se compara con las horas teóricas.
- **Peso automático** en orden y reparto: cada prueba pesa créditos × % de la nota. A, M y B quedan como ajuste fino.
- **Peso de cada tarea**: importancia en la nota (créditos × % de la prueba), cercanía de la fecha y margen, frecuencia en exámenes (p. ej. «8/10») y la prioridad A, M, B.

- El peso de la prueba sale del camino elegido: en Estructuras por progresiva, el Tema 1 pesa 6 × 67 % (PEI1); si vas al final, pesa la parte del final que lo evalúa.
- El modo «Porcentajes» desaparece: lo sustituye el peso automático.

Fórmula y reparto con un ejemplo de tus asignaturas: `peso-v2.md`. Decidido: adelantar y luego simulacros y repaso de la prueba más cercana, temario acabado 3 días antes de cada prueba, cercanía fuerte y horas de los proyectos reservadas primero. Falta probarla con las fechas y horas pendientes reales.

Prompts de los tres textos de la IA (calendario, ficha de asignatura y tareas): `prompts-v2.md`.

## 7. Estilo

En prueba: tres direcciones en `css/estilos.css` (Nítido, Directo y Papel), elegibles por dispositivo en Configuración › General › Estilo. Cuando elijas una, pasa a ser el estilo de la app. Propuesta de proceso original: cuando lo demás esté construido o encarrilado, preparar tres direcciones visuales distintas de las mismas pantallas (día, sesión y Mis datos) para elegir. Referencias que ya gustaron: Tiempo de uso del iPhone (gráficas) y la Actividad en directo de Symmetry (sesión).

## Orden de construcción propuesto

1. Tiempo único de las tareas, sin revisión, corrección por tipo (puntos 1 y 2) y arreglos de la revisión. **Hecho.** Quedan para la parte 3, porque el modelo nuevo los sustituye: editar varias fechas límite, la «fecha cercana» (`standby`) y los dos `minDia`.
2. Tareas flexibles en la sesión (punto 3) y sesión en horizontal (punto 4). **Hecho.**
3. Modelo nuevo: cuatrimestres, asignaturas con pruebas, proyectos, migración de datos (punto 5). Sube `app.v`. **Hecho** (`app.v` 5).
4. Clases y asistencia (punto 5) y créditos (punto 6). **Hecho.**
5. Peso de las tareas (punto 6). **Hecho.**
6. Estilo nuevo (punto 7). **En prueba:** falta elegir una de las tres direcciones.
