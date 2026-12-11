/* Prompt que la hoja copia para que una IA genere el JSON con formato hoja-carga/1. */
export const PROMPT=`Actúa como planificador de estudio. Con los materiales que te adjunto (temario, enunciados, exámenes o descripción del proyecto), genera un único bloque JSON con esta estructura exacta y sin texto alrededor.

{
  "formato": "hoja-carga/1",
  "asignatura": {
    "id": "identificador-corto",
    "nombre": "Nombre visible",
    "tipo": "asignatura o proyecto",
    "prioridad": "alta, media o baja",

    "fecha_limite": "AAAA-MM-DD o null",
    "empezar_antes": 14,

    "fechas_limite": [
      { "id": "parcial1", "nombre": "Parcial 1", "fecha": "AAAA-MM-DD", "empezar_antes": 21 },
      { "id": "final",    "nombre": "Final",     "fecha": "AAAA-MM-DD", "empezar_antes": 30 }
    ],

    "minimo_horas_dia": 0,
    "grupos": [
      {
        "id": "tema-1",
        "nombre": "Tema 1",
        "tipo": "ejercicios, examen o bloque",
        "prioridad": "alta",
        "frecuencia": "opcional, por ejemplo 8/10 exámenes",
        "simulacro": false,
        "limite_id": "parcial1",
        "tareas": [
          {
            "id": "t1-ej1",
            "nombre": "Ej 1",
            "detalle": "Qué hay que hacer, en una línea",
            "minutos": 30,
            "prioridad": "opcional, si difiere del grupo",
            "fecha_limite": "opcional",
            "limite_id": "parcial1",
            "depende_de": ["id de otra tarea"]
          },
          {
            "id": "t1-lectura",
            "nombre": "Leer el capítulo 3",
            "detalle": "Sin tiempo total: un rato cada día hasta acabarla",
            "minutos_por_dia": 30,
            "desde": "opcional, AAAA-MM-DD"
          }
        ]
      },
      {
        "id": "seguimiento",
        "nombre": "Trabajo semanal",
        "tipo": "recurrente",
        "minutos_por_semana": 120,
        "minutos_por_bloque": 60,
        "limite_id": "final"
      },
      {
        "id": "repaso-diario",
        "nombre": "Repasar apuntes",
        "tipo": "diaria",
        "minutos_por_dia": 20,
        "detalle": "Leer y repasar los apuntes del día",
        "limite_id": "final"
      }
    ]
  }
}

Reglas:
- Usa fecha_limite (una sola fecha) o fechas_limite (varias). No uses las dos a la vez.
- fecha_limite y fechas_limite[].fecha es el día del examen o la entrega; el trabajo tiene que acabar antes.
- empezar_antes indica cuántos días antes de la fecha límite empieza a planificarse esa materia o grupo. 0 = desde ya.
- limite_id apunta al id de una de las fechas_limite. Si lo omites, se usa la primera fecha límite de la asignatura.
- Cada tarea lleva minutos (se hace una vez) o minutos_por_dia (tarea abierta), nunca los dos.
- minutos_por_dia es para tareas sin tiempo total claro: salen cada día de estudio con ese rato hasta que se marquen acabadas o llegue su fecha límite. desde, opcional, es el primer día. No llevan depende_de.
- Las tareas con minutos_por_dia van en orden: de cada clase solo sale una a la vez y la siguiente aparece cuando se acaba la anterior, también entre grupos. Ponlas en el orden en que se harán. Úsalas cuando no se sepa cuánto llevará algo (lo normal en proyectos); si se sabe, usa minutos.
- minutos es el tiempo de hacer la tarea una vez, a mano, con la teoría ya vista y revisando el resultado. Sé realista y usa múltiplos de 5. La hoja lo corrige sola con lo que tardas de verdad.
- Cada id usa minúsculas, números y guiones. No se repite y no cambia entre versiones: si actualizas una asignatura, conserva los id de las tareas que sigan.
- depende_de solo apunta a tareas de esta misma asignatura y nunca forma un círculo. Quita el campo si no hay dependencias.
- simulacro true hace que todas las tareas del grupo se hagan juntas el mismo día con un solo temporizador. Úsalo solo para exámenes completos.
- Usa el grupo recurrente solo para trabajo sin lista cerrada, y no le pongas tareas.
- El grupo diaria genera una tarea mínima cada día hasta que se marque como acabada o llegue su fecha límite. Es ideal para repasos diarios, práctica constante o proyectos con trabajo diario obligatorio.
- Ordena grupos y tareas en el orden lógico de trabajo.
- minimo_horas_dia es opcional: horas que quieres dedicarle cada día que estudies.
- Para definir varias asignaturas de golpe usa {"asignaturas": [ ... ]} en lugar de "asignatura". Una asignatura sin "grupos" queda en espera hasta que tenga tareas o una fecha cercana.
- Devuelve JSON válido, sin comentarios.`;

/* Textos nuevos (hoja-carga/2). Los mismos que docs/prompts-v2.md. La app rellena los huecos
   entre llaves dobles: en el calendario, la lista de asignaturas; en las tareas, la
   asignatura, su id y sus temas. */
export const PROMPT_CAL = "Actúa como asistente de planificación de un estudiante. Te adjunto el calendario escolar y los horarios de clase en PDF. Léelos como imagen: los colores del calendario y las celdas del horario son la información.\n\nMi especialidad o grupo: {{GRUPO, p. ej. CTA}}\nMis asignaturas este curso: {{LISTA, p. ej. Estructuras; Mecánica de Fluidos II; Diseño Gráfico; Mecánica Analítica; Ampliación de Matemáticas}}\n\nGenera un único bloque JSON, sin texto alrededor, con esta estructura:\n\n{\n  \"formato\": \"hoja-carga/2\",\n  \"tipo\": \"calendario\",\n  \"curso\": \"2026-27\",\n  \"cuatrimestres\": [\n    {\n      \"id\": \"2026-27-1\",\n      \"nombre\": \"Primer cuatrimestre\",\n      \"semana_1\": \"AAAA-MM-DD\",\n      \"fin_clases\": \"AAAA-MM-DD\",\n      \"examenes\": {\"desde\": \"AAAA-MM-DD\", \"hasta\": \"AAAA-MM-DD\"},\n      \"extraordinarios\": {\"desde\": \"AAAA-MM-DD\", \"hasta\": \"AAAA-MM-DD\"}\n    }\n  ],\n  \"dias\": [\n    {\"fecha\": \"AAAA-MM-DD\", \"tipo\": \"festivo\", \"nombre\": \"Nombre\"},\n    {\"fecha\": \"AAAA-MM-DD\", \"tipo\": \"horario_de\", \"dia\": \"lunes\"},\n    {\"desde\": \"AAAA-MM-DD\", \"hasta\": \"AAAA-MM-DD\", \"tipo\": \"sin_clases\", \"nombre\": \"Nombre\"}\n  ],\n  \"horarios\": [\n    {\n      \"cuatrimestre\": \"2026-27-1\",\n      \"desde\": \"AAAA-MM-DD\",\n      \"hasta\": \"AAAA-MM-DD\",\n      \"clases\": [\n        {\"asignatura\": \"id-de-la-asignatura\", \"nombre\": \"Nombre de la asignatura\", \"dia\": \"lunes\", \"inicio\": \"HH:MM\", \"fin\": \"HH:MM\", \"aula\": \"A-013\", \"tipo\": \"teoria\"}\n      ]\n    }\n  ]\n}\n\nReglas:\n- semana_1 es el lunes de la semana 1 de clases de ese cuatrimestre.\n- Tipos de día: festivo (escuela cerrada), horario_de (ese día se da el horario de otro día de la semana; pon cuál en \"dia\"), sin_clases (lectivo sin clases), solo_pei (sin clase, solo pruebas intermedias), escuela_abierta (sin clases ni exámenes), sin_pei (hay clase pero no pruebas). Usa \"desde\" y \"hasta\" para varios días seguidos.\n- No pongas los fines de semana ni los días de los periodos de exámenes en \"dias\": ya van en cada cuatrimestre.\n- Si hay varios horarios por fechas (p. ej. «hasta el 23 de octubre» y «desde el 26 de octubre»), pon uno por cada tramo con su \"desde\" y \"hasta\".\n- Solo las clases de mi grupo y de mis asignaturas. Si una asignatura cambia de aula según el día, pon el aula en cada clase.\n- Las clases duran 55 min y el horario indica la hora de comienzo. Varias clases seguidas de la misma asignatura van en una sola entrada: dos clases a las 8:30 y 9:30 son de 08:30 a 10:25.\n- El id de la asignatura va en minúsculas, sin tildes y con guiones (Mecánica de Fluidos II: mecanica-de-fluidos-ii).\n- tipo de clase: teoria, problemas, laboratorio u otra. Si el horario no lo dice, teoria.\n- Si algo no se lee bien, no lo inventes: déjalo fuera y avísame después del JSON en una línea.\n- Devuelve JSON válido, sin comentarios.";
export const PROMPT_FICHA = "Actúa como asistente de planificación de un estudiante. Te adjunto la guía de aprendizaje de una asignatura en PDF. Léela como imagen: la semana de cada actividad está marcada con puntos en la tabla de planificación semanal.\n\nGenera un único bloque JSON, sin texto alrededor, con esta estructura:\n\n{\n  \"formato\": \"hoja-carga/2\",\n  \"tipo\": \"asignatura\",\n  \"asignatura\": {\n    \"id\": \"id-corto\",\n    \"nombre\": \"Nombre de la asignatura\",\n    \"codigo\": \"145005506\",\n    \"creditos\": 6,\n    \"curso\": 3,\n    \"cuatrimestre\": 1,\n    \"caracter\": \"obligatoria\",\n    \"profesores\": [{\"nombre\": \"Nombre\", \"correo\": \"correo@upm.es\", \"despacho\": \"C-110\"}],\n    \"bloques\": [\n      {\"id\": \"b1\", \"nombre\": \"Nombre del bloque\", \"temas\": [\n        {\"id\": \"1.2\", \"nombre\": \"Nombre del tema\", \"semanas\": [1, 2, 3]}\n      ]}\n    ],\n    \"pruebas\": [\n      {\n        \"id\": \"pei1\",\n        \"nombre\": \"Prueba de Evaluación Intermedia 1\",\n        \"tipo\": \"parcial\",\n        \"semana\": 10,\n        \"duracion_min\": 180,\n        \"bloques\": [\"b1\"],\n        \"evaluacion\": \"progresiva\",\n        \"peso_pct\": 67,\n        \"nota_minima\": 5,\n        \"libera\": {\"nota\": 5, \"hasta\": \"extraordinaria\"},\n        \"compensa\": {\"nota\": 4, \"solo\": \"progresiva\"}\n      },\n      {\n        \"id\": \"final\",\n        \"nombre\": \"Prueba de Evaluación Final\",\n        \"tipo\": \"final\",\n        \"convocatoria\": \"ordinaria\",\n        \"duracion_min\": 240,\n        \"partes\": [{\"bloques\": [\"b1\"], \"peso_pct\": 67}, {\"bloques\": [\"b2\"], \"peso_pct\": 33}],\n        \"nota_minima\": 5\n      },\n      {\n        \"id\": \"tiv1\",\n        \"nombre\": \"Trabajo voluntario 1\",\n        \"tipo\": \"trabajo\",\n        \"voluntario\": true,\n        \"puntos_extra\": 0.2\n      }\n    ],\n    \"extra_max\": 1.5,\n    \"caminos\": [\n      {\"id\": \"progresiva\", \"nombre\": \"Evaluación progresiva\", \"pruebas\": [\"pei1\", \"pei2\"], \"nota\": \"(2/3)·PEI1 + (1/3)·PEI2\", \"si_no_apruebas\": \"final\"},\n      {\"id\": \"global\", \"nombre\": \"Solo prueba final\", \"pruebas\": [\"final\"], \"si_no_apruebas\": \"extra\"}\n    ],\n    \"resumen\": \"Las reglas de aprobar en dos o tres frases.\"\n  }\n}\n\nReglas:\n- bloques y temas siguen el temario de la guía. Si el temario no tiene bloques, cada tema principal es un bloque. semanas son las semanas en que se da ese tema en clase, según la tabla de planificación.\n- Una prueba por cada actividad evaluable de la guía, también la extraordinaria. tipo: parcial, final, trabajo, entrega, practicas, laboratorio, oral o test.\n- semana: la semana de la prueba (1 a 15). Para las del periodo de exámenes, omite semana y pon \"convocatoria\": \"ordinaria\" o \"extraordinaria\".\n- bloques: los bloques que evalúa. Si una prueba se divide en partes con su propio peso, usa \"partes\" en lugar de \"bloques\" y \"peso_pct\".\n- evaluacion: progresiva, global, \"progresiva y global\" o extraordinaria, como dice la guía.\n- peso_pct: el porcentaje de la nota final que vale esa prueba en su camino.\n- nota_minima: la mínima para aprobar esa prueba. nota_media: la mínima de esa parte para que se haga la media con las demás (si la guía la da).\n- libera: con qué nota se libera el bloque y hasta qué convocatoria se guarda (ordinaria o extraordinaria). compensa: con qué nota se puede compensar y en qué camino.\n- Trabajos voluntarios que suben nota: \"voluntario\": true y \"puntos_extra\" con los puntos máximos. \"extra_max\": el máximo que pueden sumar entre todos.\n- caminos: las formas de aprobar que permite la guía, con sus pruebas, la fórmula de la nota tal como la da la guía y adónde se va si no se aprueba.\n- Los id van en minúsculas, sin tildes y con guiones. El id de la asignatura es su nombre así (Mecánica de Fluidos II: mecanica-de-fluidos-ii).\n- No inventes nada que la guía no diga. Si un dato no está, omite el campo.\n- Devuelve JSON válido, sin comentarios.";
export const PROMPT_TAREAS = "Actúa como planificador de estudio. Con los materiales que te adjunto (hojas de problemas, exámenes de otros años, apuntes, enunciados), genera la lista de tareas para estudiar {{ASIGNATURA}}.\n\nEstos son los bloques y temas de la asignatura. Usa exactamente estos id:\n{{TEMAS}}\n\nGenera un único bloque JSON, sin texto alrededor, con esta estructura:\n\n{\n  \"formato\": \"hoja-carga/2\",\n  \"tipo\": \"tareas\",\n  \"asignatura\": \"{{ID}}\",\n  \"grupos\": [\n    {\n      \"id\": \"torsion\",\n      \"nombre\": \"Torsión\",\n      \"tema\": \"1.2\",\n      \"tipo\": \"ejercicios\",\n      \"prioridad\": \"alta\",\n      \"frecuencia\": \"10/14 exámenes\",\n      \"tareas\": [\n        {\"id\": \"tor1\", \"nombre\": \"Ej 1\", \"detalle\": \"Qué hay que hacer, en una línea\", \"minutos\": 30}\n      ]\n    },\n    {\n      \"id\": \"x26ene\",\n      \"nombre\": \"Examen de enero de 2026\",\n      \"bloque\": \"b1\",\n      \"tipo\": \"examen\",\n      \"simulacro\": false,\n      \"tareas\": [\n        {\"id\": \"x26enep1\", \"nombre\": \"P1\", \"tema\": \"1.2\", \"detalle\": \"Sección cerrada: flujos y centro de cortadura\", \"minutos\": 36}\n      ]\n    },\n    {\n      \"id\": \"lectura\",\n      \"nombre\": \"Leer el capítulo 3\",\n      \"tema\": \"1.4\",\n      \"tipo\": \"bloque\",\n      \"tareas\": [\n        {\"id\": \"lect-c3\", \"nombre\": \"Leer el capítulo 3\", \"minutos_por_dia\": 30, \"desde\": \"AAAA-MM-DD\"}\n      ]\n    }\n  ]\n}\n\nReglas:\n- Cada grupo o cada tarea dice a qué tema (\"tema\") o bloque (\"bloque\") pertenece, con los id de la lista. Una tarea hereda el tema o bloque de su grupo si no lleva el suyo. En un examen de otros años, cada problema lleva su tema.\n- tipo de grupo: ejercicios, examen o bloque.\n- minutos: el tiempo de hacer la tarea una vez, a mano, con la teoría ya vista y revisando el resultado. Sé realista y usa múltiplos de 5.\n- Una tarea lleva minutos (se hace una vez) o minutos_por_dia (sin tiempo total: sale cada día con ese rato hasta que se marque acabada), nunca los dos. desde es opcional.\n- Las tareas con minutos_por_dia van en orden: de cada clase solo sale una a la vez y la siguiente aparece cuando se acaba la anterior, también entre grupos. Ponlas en el orden en que se harán. Úsalas cuando no se sepa cuánto llevará algo (lo normal en proyectos); si se sabe, usa minutos.\n- frecuencia: cuántos exámenes de otros años traen algo de ese grupo, si lo puedes contar con los materiales (p. ej. \"8/10 exámenes\").\n- prioridad (alta, media o baja) solo si hay un motivo claro; si no, omítela.\n- simulacro true: todas las tareas del grupo se hacen juntas el mismo día con un solo temporizador, en los días justo antes de la prueba. Solo para exámenes completos: marca así dos o tres de los más recientes y deja el resto en false (se harán por problemas, como ejercicios).\n- depende_de: lista de id de tareas de esta asignatura que hay que hacer antes. Nunca en círculo. Omítelo si no hay.\n- Los id van en minúsculas, números y guiones, no se repiten y no cambian entre versiones: si actualizas, conserva los id de lo que siga.\n- Ordena grupos y tareas en el orden lógico de trabajo.\n- Si solo te paso material de un bloque, genera solo las tareas de ese bloque: se añadirán sin tocar el resto.\n- Devuelve JSON válido, sin comentarios.";

/* Proyecto: trabajo largo con varios hitos. */
export const PROMPT_PROYECTO = `Actúa como asistente de planificación de un estudiante. Te adjunto lo que tengo del proyecto (enunciado, rúbrica, calendario o notas).

{{SABIDO}}

Genera un único bloque JSON, sin texto alrededor, con esta estructura:

{
  "formato": "hoja-carga/2",
  "tipo": "proyecto",
  "proyecto": {
    "id": "{{ID}}",
    "nombre": "{{NOMBRE}}",
    "horas_semana": 4,
    "hitos": [
      {"id": "hito-1", "nombre": "Qué se entrega o se presenta", "fecha": "AAAA-MM-DD", "detalle": "En una línea"},
      {"id": "final", "nombre": "Entrega final", "final": true}
    ],
    "grupos": [
      {"id": "modelo", "nombre": "Modelo del sistema", "prueba": "hito-1", "tipo": "bloque", "tareas": [
        {"id": "ecuaciones", "nombre": "Plantear las ecuaciones", "minutos_por_dia": 60},
        {"id": "simulacion", "nombre": "Simular en lazo abierto", "minutos_por_dia": 45}
      ]}
    ],
    "notas": "Lo importante del proyecto en dos frases."
  }
}

Reglas:
- Un hito por cada entrega, presentación o revisión que diga el material, en orden.
- El último es el hito final ("final": true). Si su fecha no se sabe todavía, omite "fecha": no la inventes.
- horas_semana: las que pida el proyecto o, si no lo dice, las que te he dicho.
- grupos (opcional): las tareas de cada hito, con "prueba" igual al id del hito. Cada tarea lleva minutos (si se sabe cuánto lleva) o minutos_por_dia (rato diario hasta acabarla). Las tareas con minutos_por_dia van en orden: de cada clase solo sale una a la vez y la siguiente aparece cuando se acaba la anterior, también entre grupos. Ponlas en el orden en que se harán. Úsalas cuando no se sepa cuánto llevará algo (lo normal en proyectos); si se sabe, usa minutos.
- Los id van en minúsculas, sin tildes y con guiones. Usa exactamente el id y el nombre de arriba.
- No inventes nada que el material no diga. Devuelve JSON válido, sin comentarios.`;

/* Trabajo: encargo corto con una entrega y sus tareas. */
export const PROMPT_TRABAJO = `Actúa como planificador de estudio. Te adjunto el enunciado de un trabajo.

{{SABIDO}}

Genera un único bloque JSON, sin texto alrededor, con esta estructura:

{
  "formato": "hoja-carga/2",
  "tipo": "trabajo",
  "trabajo": {
    "id": "{{ID}}",
    "nombre": "{{NOMBRE}}",
    "materia": "{{MATERIA}}",
    "entrega": {"nombre": "Qué se entrega", "fecha": "AAAA-MM-DD", "detalle": "Formato, extensión, dónde se sube"},
    "tareas": [
      {"id": "t1", "nombre": "Qué hay que hacer", "detalle": "En una línea", "minutos": 60}
    ]
  }
}

Reglas:
- Una sola entrega. Si el enunciado no da la fecha, omite "fecha".
- Tareas en el orden de trabajo, de 30 a 120 minutos cada una, realistas y en múltiplos de 5. Si de alguna no se sabe cuánto llevará, ponle "minutos_por_dia" en vez de "minutos". Las tareas con minutos_por_dia van en orden: de cada clase solo sale una a la vez y la siguiente aparece cuando se acaba la anterior, también entre grupos. Ponlas en el orden en que se harán. Úsalas cuando no se sepa cuánto llevará algo (lo normal en proyectos); si se sabe, usa minutos. Usa "depende_de" con los id de las que deban ir antes, si hace falta.
- Usa exactamente el id, el nombre y la materia de arriba (si la materia va vacía, déjala vacía).
- Los id van en minúsculas, números y guiones. Devuelve JSON válido, sin comentarios.`;
