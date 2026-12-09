# Formato de los textos de la IA, versión 2

Construido en la versión 3 (`parseV2` en `logic.js`). La app sigue leyendo `hoja-carga/1`. En los textos de tareas, un grupo o una tarea puede llevar `tema`, `bloque` o `prueba` (para un trabajo voluntario o una entrega concreta).

Hay tres textos, todos con `"formato": "hoja-carga/2"` y un `"tipo"`:

| Tipo | Se genera a partir de | Qué mete en la app |
|---|---|---|
| `calendario` | Calendario escolar y horarios de clase (PDF) | Cuatrimestres, días especiales y clases |
| `asignatura` | Guía de aprendizaje (PDF) | Ficha: créditos, temario, pruebas y formas de aprobar |
| `tareas` | Hojas de problemas, exámenes de otros años… | Tareas por tema |

A la IA hay que darle los PDF, no el texto copiado: la semana de cada actividad en las guías, los colores del calendario y las celdas del horario solo se ven en la imagen.

Los ejemplos usan datos reales de 2026-27 (calendario de la ETSIAE, horario de CTA desde el 26 de octubre y las guías de Estructuras, Diseño Gráfico y Mecánica de Fluidos II) y son parciales.

## 1. Calendario

Entrada: el calendario escolar, los horarios del cuatrimestre (puede haber varios por fechas, como «hasta el 23 de octubre» y «desde el 26 de octubre»), tu especialidad o grupo (CTA) y la lista de tus asignaturas. Solo salen tus clases.

```json
{
  "formato": "hoja-carga/2",
  "tipo": "calendario",
  "curso": "2026-27",
  "cuatrimestres": [
    {
      "id": "2026-27-1",
      "nombre": "Primer cuatrimestre",
      "semana_1": "2026-09-07",
      "fin_clases": "2026-12-22",
      "examenes": {"desde": "2027-01-08", "hasta": "2027-01-26"},
      "extraordinarios": {"desde": "2027-06-24", "hasta": "2027-07-14"}
    }
  ],
  "dias": [
    {"fecha": "2026-10-12", "tipo": "festivo", "nombre": "Fiesta de la Hispanidad"},
    {"fecha": "2026-10-13", "tipo": "horario_de", "dia": "lunes"},
    {"fecha": "2026-11-11", "tipo": "horario_de", "dia": "lunes"},
    {"desde": "2026-11-19", "hasta": "2026-11-20", "tipo": "sin_clases", "nombre": "Semana UPM Global"},
    {"fecha": "2026-12-03", "tipo": "sin_pei", "nombre": "Prueba de inglés B2"},
    {"fecha": "2027-01-07", "tipo": "escuela_abierta"}
  ],
  "horarios": [
    {
      "cuatrimestre": "2026-27-1",
      "desde": "2026-10-26",
      "hasta": "2026-12-22",
      "clases": [
        {"asignatura": "ampliacion-de-matematicas", "dia": "lunes", "inicio": "08:30", "fin": "10:25", "aula": "A-013"},
        {"asignatura": "mecanica-de-fluidos-ii", "dia": "martes", "inicio": "08:30", "fin": "10:25", "aula": "A-013"},
        {"asignatura": "estructuras", "dia": "lunes", "inicio": "10:45", "fin": "11:40", "aula": "A-013"}
      ]
    }
  ]
}
```

Festivos, vacaciones y días sin clase siguen siendo días de estudio normales: solo cambian las clases.

Tipos de día (los de la leyenda del calendario): `festivo` (escuela cerrada), `horario_de` (clases con el horario de otro día), `sin_clases` (lectivo sin clases), `solo_pei` (sin clase, solo pruebas), `escuela_abierta` (sin clases ni exámenes), `sin_pei` (hay clase pero no pruebas). Los periodos de exámenes van en cada cuatrimestre.

Las clases duran 55 min: dos seguidas a las 8:30 van de 8:30 a 10:25. En las horas de la asignatura cuenta lo que dura la clase.

Cambios puntuales (una clase movida o recuperada) van en `dias` con `"tipo": "clase_extra"` o `"tipo": "sin_clase"`, con la asignatura y las horas.

## 2. Ficha de la asignatura

Entrada: la guía de aprendizaje en PDF.

### Estructuras (progresiva con dos parciales y bloques liberables)

```json
{
  "formato": "hoja-carga/2",
  "tipo": "asignatura",
  "asignatura": {
    "id": "estructuras",
    "nombre": "Estructuras",
    "codigo": "145005506",
    "creditos": 6,
    "curso": 3,
    "cuatrimestre": 1,
    "caracter": "obligatoria",
    "profesores": [{"nombre": "Marcos Chimeno Manguán", "correo": "marcos.chimeno@upm.es", "despacho": "C-110"}],
    "bloques": [
      {"id": "b1", "nombre": "Análisis de esfuerzos", "temas": [
        {"id": "1.2", "nombre": "Estructuras monocasco de pared delgada", "semanas": [1, 2, 3]},
        {"id": "1.4", "nombre": "Desplazamientos", "semanas": [5, 6, 7, 8, 9]}
      ]},
      {"id": "b2", "nombre": "Comprobación de resistencia", "temas": [
        {"id": "2.4", "nombre": "Pandeo global de columnas", "semanas": [12]}
      ]}
    ],
    "pruebas": [
      {"id": "pei1", "nombre": "Prueba de Evaluación Intermedia 1", "tipo": "parcial", "semana": 10, "duracion_min": 180,
       "bloques": ["b1"], "evaluacion": "progresiva", "peso_pct": 67, "nota_minima": 5,
       "libera": {"nota": 5, "hasta": "extraordinaria"}, "compensa": {"nota": 4, "solo": "progresiva"}},
      {"id": "pei2", "nombre": "Prueba de Evaluación Intermedia 2", "tipo": "parcial", "semana": 15, "duracion_min": 120,
       "bloques": ["b2"], "evaluacion": "progresiva", "peso_pct": 33, "nota_minima": 5,
       "libera": {"nota": 5, "hasta": "extraordinaria"}, "compensa": {"nota": 4, "solo": "progresiva"}},
      {"id": "final", "nombre": "Prueba de Evaluación Final", "tipo": "final", "convocatoria": "ordinaria", "duracion_min": 240,
       "partes": [{"bloques": ["b1"], "peso_pct": 67}, {"bloques": ["b2"], "peso_pct": 33}], "nota_minima": 5},
      {"id": "extra", "nombre": "Prueba de Evaluación Extraordinaria", "tipo": "final", "convocatoria": "extraordinaria", "duracion_min": 240,
       "partes": [{"bloques": ["b1"], "peso_pct": 67}, {"bloques": ["b2"], "peso_pct": 33}], "nota_minima": 5}
    ],
    "caminos": [
      {"id": "progresiva", "nombre": "Evaluación progresiva", "pruebas": ["pei1", "pei2"],
       "nota": "(2/3)·PEI1 + (1/3)·PEI2", "si_no_apruebas": "final"},
      {"id": "global", "nombre": "Solo prueba final", "pruebas": ["final"], "si_no_apruebas": "extra"}
    ],
    "resumen": "Con 5 en un PEI liberas su bloque hasta la extraordinaria. Con 4 a 5 se compensa solo en progresiva. Sin progresiva, la nota máxima es 4."
  }
}
```

### Diseño Gráfico (dos partes con mínimo para hacer media y trabajos voluntarios)

Lo que añade respecto a Estructuras:

```json
{
  "pruebas": [
    {"id": "pei-it", "nombre": "PEI Información Técnica", "tipo": "parcial", "semana": 13, "bloques": ["it"],
     "evaluacion": "progresiva", "peso_pct": 35, "nota_minima": 5, "libera": {"nota": 5, "hasta": "extraordinaria"}},
    {"id": "eo-d", "nombre": "EO Diseño", "tipo": "final", "convocatoria": "ordinaria", "bloques": ["d"],
     "evaluacion": "progresiva y global", "peso_pct": 65, "nota_media": 3},
    {"id": "eo-it", "nombre": "EO Información Técnica", "tipo": "final", "convocatoria": "ordinaria", "bloques": ["it"],
     "evaluacion": "global", "peso_pct": 35, "nota_media": 3},
    {"id": "tiv1", "nombre": "Trabajo voluntario 1", "tipo": "trabajo", "voluntario": true, "puntos_extra": 0.2, "entrega": null},
    {"id": "tiv4", "nombre": "Trabajo voluntario 4", "tipo": "trabajo", "voluntario": true, "puntos_extra": 0.6, "entrega": null}
  ],
  "extra_max": 1.5
}
```

- `nota_media`: nota mínima de esa parte para que se haga la media (aquí 3).
- `voluntario` y `puntos_extra`: suman a la nota sin ser obligatorios (máximo total `extra_max`).
- Tipos de prueba: `parcial`, `final`, `trabajo`, `entrega`, `practicas`, `laboratorio`, `oral`, `test`.

### Mecánica de Fluidos II (un solo examen)

Una prueba `final` del 100 % que vale para progresiva y global, y la extraordinaria. Un solo camino.

### Fechas de las pruebas

Las guías solo dan la semana. Con el calendario, la app pone como fecha el último día de esa semana (p. ej. PEI1 de Estructuras, semana 10: viernes 13 de noviembre), la marca como aproximada y te avisa para que pongas la real cuando se sepa. Los finales sin fecha caen dentro del periodo de exámenes del cuatrimestre.

### Trabajos voluntarios

Salen en la asignatura como opcionales. Los que marques como «los hago» entran en el plan, con un peso según los puntos que dan (p. ej. TIV4: 0,6 de 1,5).

## 3. Tareas

Como ahora, pero cada grupo (o tarea) dice a qué tema o bloque pertenece. Se puede pegar solo un bloque o toda la asignatura; lo pegado añade o actualiza lo suyo.

```json
{
  "formato": "hoja-carga/2",
  "tipo": "tareas",
  "asignatura": "estructuras",
  "grupos": [
    {"id": "torsion", "nombre": "Torsión", "tema": "1.2", "tipo": "ejercicios", "frecuencia": "10/14 exámenes",
     "tareas": [{"id": "tor1", "nombre": "Ej 1", "detalle": "Omega abierta: J y τ máxima", "minutos": 10}]},
    {"id": "x26ene", "nombre": "Enero 2026", "bloque": "b1", "tipo": "examen",
     "tareas": [{"id": "x26enep1", "nombre": "P1", "tema": "1.2", "minutos": 36}]}
  ]
}
```

Se quita `revision` y `revision_reservada_pct` (ya no hay fase de revisión). Siguen `minutos_por_dia` y `desde` para las tareas de cada día.

## 4. Proyectos

Ficha con `"tipo": "proyecto"`: nombre, `horas_semana` y `hitos` opcionales (`[{nombre, fecha}]`). Sin cuatrimestre ni créditos.
