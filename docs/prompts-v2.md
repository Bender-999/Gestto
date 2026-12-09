# Prompts de la IA, versión 2 (propuesta)

Los tres prompts que la app copiará para generar los textos de `formato-ia-v2.md`. Mientras no estén en la app, se pueden copiar de aquí para probarlos: se adjuntan los PDF y se pega el prompt.

En el prompt de tareas, la app rellenará `{{ASIGNATURA}}` y `{{TEMAS}}` con los datos de la asignatura elegida.

## 1. Calendario

```text
Actúa como asistente de planificación de un estudiante. Te adjunto el calendario escolar y los horarios de clase en PDF. Léelos como imagen: los colores del calendario y las celdas del horario son la información.

Mi especialidad o grupo: {{GRUPO, p. ej. CTA}}
Mis asignaturas este curso: {{LISTA, p. ej. Estructuras; Mecánica de Fluidos II; Diseño Gráfico; Mecánica Analítica; Ampliación de Matemáticas}}

Genera un único bloque JSON, sin texto alrededor, con esta estructura:

{
  "formato": "hoja-carga/2",
  "tipo": "calendario",
  "curso": "2026-27",
  "cuatrimestres": [
    {
      "id": "2026-27-1",
      "nombre": "Primer cuatrimestre",
      "semana_1": "AAAA-MM-DD",
      "fin_clases": "AAAA-MM-DD",
      "examenes": {"desde": "AAAA-MM-DD", "hasta": "AAAA-MM-DD"},
      "extraordinarios": {"desde": "AAAA-MM-DD", "hasta": "AAAA-MM-DD"}
    }
  ],
  "dias": [
    {"fecha": "AAAA-MM-DD", "tipo": "festivo", "nombre": "Nombre"},
    {"fecha": "AAAA-MM-DD", "tipo": "horario_de", "dia": "lunes"},
    {"desde": "AAAA-MM-DD", "hasta": "AAAA-MM-DD", "tipo": "sin_clases", "nombre": "Nombre"}
  ],
  "horarios": [
    {
      "cuatrimestre": "2026-27-1",
      "desde": "AAAA-MM-DD",
      "hasta": "AAAA-MM-DD",
      "clases": [
        {"asignatura": "id-de-la-asignatura", "nombre": "Nombre de la asignatura", "dia": "lunes", "inicio": "HH:MM", "fin": "HH:MM", "aula": "A-013", "tipo": "teoria"}
      ]
    }
  ]
}

Reglas:
- semana_1 es el lunes de la semana 1 de clases de ese cuatrimestre.
- Tipos de día: festivo (escuela cerrada), horario_de (ese día se da el horario de otro día de la semana; pon cuál en "dia"), sin_clases (lectivo sin clases), solo_pei (sin clase, solo pruebas intermedias), escuela_abierta (sin clases ni exámenes), sin_pei (hay clase pero no pruebas). Usa "desde" y "hasta" para varios días seguidos.
- No pongas los fines de semana ni los días de los periodos de exámenes en "dias": ya van en cada cuatrimestre.
- Si hay varios horarios por fechas (p. ej. «hasta el 23 de octubre» y «desde el 26 de octubre»), pon uno por cada tramo con su "desde" y "hasta".
- Solo las clases de mi grupo y de mis asignaturas. Si una asignatura cambia de aula según el día, pon el aula en cada clase.
- Las clases duran 55 min y el horario indica la hora de comienzo. Varias clases seguidas de la misma asignatura van en una sola entrada: dos clases a las 8:30 y 9:30 son de 08:30 a 10:25.
- El id de la asignatura va en minúsculas, sin tildes y con guiones (Mecánica de Fluidos II: mecanica-de-fluidos-ii).
- tipo de clase: teoria, problemas, laboratorio u otra. Si el horario no lo dice, teoria.
- Si algo no se lee bien, no lo inventes: déjalo fuera y avísame después del JSON en una línea.
- Devuelve JSON válido, sin comentarios.
```

## 2. Ficha de la asignatura

```text
Actúa como asistente de planificación de un estudiante. Te adjunto la guía de aprendizaje de una asignatura en PDF. Léela como imagen: la semana de cada actividad está marcada con puntos en la tabla de planificación semanal.

Genera un único bloque JSON, sin texto alrededor, con esta estructura:

{
  "formato": "hoja-carga/2",
  "tipo": "asignatura",
  "asignatura": {
    "id": "id-corto",
    "nombre": "Nombre de la asignatura",
    "codigo": "145005506",
    "creditos": 6,
    "curso": 3,
    "cuatrimestre": 1,
    "caracter": "obligatoria",
    "profesores": [{"nombre": "Nombre", "correo": "correo@upm.es", "despacho": "C-110"}],
    "bloques": [
      {"id": "b1", "nombre": "Nombre del bloque", "temas": [
        {"id": "1.2", "nombre": "Nombre del tema", "semanas": [1, 2, 3]}
      ]}
    ],
    "pruebas": [
      {
        "id": "pei1",
        "nombre": "Prueba de Evaluación Intermedia 1",
        "tipo": "parcial",
        "semana": 10,
        "duracion_min": 180,
        "bloques": ["b1"],
        "evaluacion": "progresiva",
        "peso_pct": 67,
        "nota_minima": 5,
        "libera": {"nota": 5, "hasta": "extraordinaria"},
        "compensa": {"nota": 4, "solo": "progresiva"}
      },
      {
        "id": "final",
        "nombre": "Prueba de Evaluación Final",
        "tipo": "final",
        "convocatoria": "ordinaria",
        "duracion_min": 240,
        "partes": [{"bloques": ["b1"], "peso_pct": 67}, {"bloques": ["b2"], "peso_pct": 33}],
        "nota_minima": 5
      },
      {
        "id": "tiv1",
        "nombre": "Trabajo voluntario 1",
        "tipo": "trabajo",
        "voluntario": true,
        "puntos_extra": 0.2
      }
    ],
    "extra_max": 1.5,
    "caminos": [
      {"id": "progresiva", "nombre": "Evaluación progresiva", "pruebas": ["pei1", "pei2"], "nota": "(2/3)·PEI1 + (1/3)·PEI2", "si_no_apruebas": "final"},
      {"id": "global", "nombre": "Solo prueba final", "pruebas": ["final"], "si_no_apruebas": "extra"}
    ],
    "resumen": "Las reglas de aprobar en dos o tres frases."
  }
}

Reglas:
- bloques y temas siguen el temario de la guía. Si el temario no tiene bloques, cada tema principal es un bloque. semanas son las semanas en que se da ese tema en clase, según la tabla de planificación.
- Una prueba por cada actividad evaluable de la guía, también la extraordinaria. tipo: parcial, final, trabajo, entrega, practicas, laboratorio, oral o test.
- semana: la semana de la prueba (1 a 15). Para las del periodo de exámenes, omite semana y pon "convocatoria": "ordinaria" o "extraordinaria".
- bloques: los bloques que evalúa. Si una prueba se divide en partes con su propio peso, usa "partes" en lugar de "bloques" y "peso_pct".
- evaluacion: progresiva, global, "progresiva y global" o extraordinaria, como dice la guía.
- peso_pct: el porcentaje de la nota final que vale esa prueba en su camino.
- nota_minima: la mínima para aprobar esa prueba. nota_media: la mínima de esa parte para que se haga la media con las demás (si la guía la da).
- libera: con qué nota se libera el bloque y hasta qué convocatoria se guarda (ordinaria o extraordinaria). compensa: con qué nota se puede compensar y en qué camino.
- Trabajos voluntarios que suben nota: "voluntario": true y "puntos_extra" con los puntos máximos. "extra_max": el máximo que pueden sumar entre todos.
- caminos: las formas de aprobar que permite la guía, con sus pruebas, la fórmula de la nota tal como la da la guía y adónde se va si no se aprueba.
- Los id van en minúsculas, sin tildes y con guiones. El id de la asignatura es su nombre así (Mecánica de Fluidos II: mecanica-de-fluidos-ii).
- No inventes nada que la guía no diga. Si un dato no está, omite el campo.
- Devuelve JSON válido, sin comentarios.
```

## 3. Tareas

```text
Actúa como planificador de estudio. Con los materiales que te adjunto (hojas de problemas, exámenes de otros años, apuntes, enunciados), genera la lista de tareas para estudiar {{ASIGNATURA}}.

Estos son los bloques y temas de la asignatura. Usa exactamente estos id:
{{TEMAS}}

Genera un único bloque JSON, sin texto alrededor, con esta estructura:

{
  "formato": "hoja-carga/2",
  "tipo": "tareas",
  "asignatura": "{{ID}}",
  "grupos": [
    {
      "id": "torsion",
      "nombre": "Torsión",
      "tema": "1.2",
      "tipo": "ejercicios",
      "prioridad": "alta",
      "frecuencia": "10/14 exámenes",
      "tareas": [
        {"id": "tor1", "nombre": "Ej 1", "detalle": "Qué hay que hacer, en una línea", "minutos": 30}
      ]
    },
    {
      "id": "x26ene",
      "nombre": "Examen de enero de 2026",
      "bloque": "b1",
      "tipo": "examen",
      "simulacro": false,
      "tareas": [
        {"id": "x26enep1", "nombre": "P1", "tema": "1.2", "detalle": "Sección cerrada: flujos y centro de cortadura", "minutos": 36}
      ]
    },
    {
      "id": "lectura",
      "nombre": "Leer el capítulo 3",
      "tema": "1.4",
      "tipo": "bloque",
      "tareas": [
        {"id": "lect-c3", "nombre": "Leer el capítulo 3", "minutos_por_dia": 30, "desde": "AAAA-MM-DD"}
      ]
    }
  ]
}

Reglas:
- Cada grupo o cada tarea dice a qué tema ("tema") o bloque ("bloque") pertenece, con los id de la lista. Una tarea hereda el tema o bloque de su grupo si no lleva el suyo. En un examen de otros años, cada problema lleva su tema.
- tipo de grupo: ejercicios, examen o bloque.
- minutos: el tiempo de hacer la tarea una vez, a mano, con la teoría ya vista y revisando el resultado. Sé realista y usa múltiplos de 5.
- Una tarea lleva minutos (se hace una vez) o minutos_por_dia (sin tiempo total: sale cada día con ese rato hasta que se marque acabada), nunca los dos. desde es opcional.
- frecuencia: cuántos exámenes de otros años traen algo de ese grupo, si lo puedes contar con los materiales (p. ej. "8/10 exámenes").
- prioridad (alta, media o baja) solo si hay un motivo claro; si no, omítela.
- simulacro true: todas las tareas del grupo se hacen juntas el mismo día con un solo temporizador, en los días justo antes de la prueba. Solo para exámenes completos: marca así dos o tres de los más recientes y deja el resto en false (se harán por problemas, como ejercicios).
- depende_de: lista de id de tareas de esta asignatura que hay que hacer antes. Nunca en círculo. Omítelo si no hay.
- Los id van en minúsculas, números y guiones, no se repiten y no cambian entre versiones: si actualizas, conserva los id de lo que siga.
- Ordena grupos y tareas en el orden lógico de trabajo.
- Si solo te paso material de un bloque, genera solo las tareas de ese bloque: se añadirán sin tocar el resto.
- Devuelve JSON válido, sin comentarios.
```
