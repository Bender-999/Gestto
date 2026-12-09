# Remodelación de La Hoja (versión 3)

Plan acordado con el usuario el 9 de diciembre de 2026. Primero se concretan todos los puntos; después se construye por partes, cada una en su rama y con su solicitud de cambios. Cuando una parte se construya, sus decisiones pasan a `decisiones.md`.

Estado: puntos 1 a 6 concretados; punto 7 (estilo) pendiente.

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

Por concretar: qué queda si ya te pasaste del tiempo corregido y la dejas a medias (propuesta: 15 min y el ritmo no la usa).

## 4. Móvil en horizontal

Decidido: solo la pantalla de sesión de la versión simplificada. En horizontal, dos columnas: a la izquierda la tarea y el cronómetro grande; a la derecha los botones uno encima de otro. Todo sin bajar, también a pantalla completa.

## 5. Asignaturas a largo plazo

Decidido:

- **Asignatura con sus pruebas.** La asignatura dura todo su cuatrimestre. Dentro tiene sus pruebas (parciales, final, entregas, prácticas), cada una con fecha, % de la nota y «empezar antes». Las tareas cuelgan de cada prueba.
- **Al pasar una prueba**, la app pregunta qué hacer con sus tareas sin hacer: pasarlas a la siguiente prueba o archivarlas.
- **Cuatrimestres con fechas** (p. ej. septiembre–enero y febrero–junio). Cada asignatura pertenece a uno o es anual. Al acabar el cuatrimestre, sus asignaturas pasan a terminadas con todos sus datos y salen del plan.
- **Proyectos** (Control y Estabilidad, TFG, EuRoC…): sin fin obligatorio, con objetivo de horas por semana y entregas o hitos opcionales con fecha.
- **Horario de clases** en cada asignatura: sus clases semanales (día y horas) durante el cuatrimestre. Se ven en el día y el estudio no se coloca encima.
- **Asistencia**: al acabar el día la app pregunta a qué clases fuiste. Las asistidas cuentan en las horas de la asignatura.
- **Texto de la IA**: se puede pegar una prueba (añade o actualiza solo sus tareas) o la asignatura entera.
- **Datos actuales**: se pasan al modelo nuevo uniendo las que son la misma asignatura («Diseño Gráfico Parcial 1» pasa a Diseño Gráfico con su prueba Parcial 1). Se enseña antes de aplicarlo y se guarda copia.

Por concretar: excepciones del horario de clases (festivos, recuperaciones); asignaturas con evaluación continua o solo final.

## 6. Créditos y pesos

Decidido:

- **Créditos ECTS** en cada asignatura. Horas teóricas = créditos × 27 h (la UPM recomienda 26–27 h por crédito; ajustable).
- **Horas dedicadas** = clases asistidas + estudio registrado. En Mis datos se compara con las horas teóricas.
- **Peso automático** en orden y reparto: cada prueba pesa créditos × % de la nota. A, M y B quedan como ajuste fino.
- **Peso de cada tarea**: importancia en la nota (créditos × % de la prueba), cercanía de la fecha y margen, frecuencia en exámenes (p. ej. «8/10») y la prioridad A, M, B.

Por concretar: la fórmula exacta del peso, con ejemplos con tus asignaturas, para validarla antes de construirla. Qué pasa con el modo «Porcentajes» (lo sustituye el peso automático).

## 7. Estilo

Pendiente. Propuesta de proceso: cuando lo demás esté construido o encarrilado, preparar tres direcciones visuales distintas de las mismas pantallas (día, sesión y Mis datos) para elegir. Referencias que ya gustaron: Tiempo de uso del iPhone (gráficas) y la Actividad en directo de Symmetry (sesión).

## Orden de construcción propuesto

1. Tiempo único de las tareas, sin revisión, corrección por tipo (puntos 1 y 2) y arreglos de la revisión.
2. Tareas flexibles en la sesión (punto 3) y sesión en horizontal (punto 4).
3. Modelo nuevo: cuatrimestres, asignaturas con pruebas, proyectos, migración de datos (punto 5). Sube `app.v`.
4. Clases y asistencia (punto 5) y créditos (punto 6).
5. Peso de las tareas (punto 6).
6. Estilo nuevo (punto 7).
