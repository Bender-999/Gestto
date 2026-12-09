# Peso de las tareas y reparto del tiempo, versión 2 (propuesta)

Propuesta para el punto 6 de `remodelacion.md`. Todavía no está construida.

## Idea

Cada día, el tiempo de estudio se reparte entre las pruebas que vienen según sus puntos. Dentro de cada prueba, las tareas van en orden según su propio peso.

## Puntos de una prueba

```
puntos = importancia × carga × cercanía
```

- **Importancia** = créditos × % de la nota de esa prueba en tu camino.
  Estructuras PEI2: 6 × 33 % = 1,98. Fluidos II, examen: 6 × 100 % = 6. Diseño Gráfico, EO Diseño: 3 × 65 % = 1,95.
- **Carga** = horas que te quedan de esa prueba ÷ horas de estudio que tienes hasta su fecha. Una prueba con mucho pendiente y poco tiempo sube.
- **Cercanía** = 1 + 7 ÷ días hasta la prueba. A una semana vale 2; a un mes, 1,23.

Cada día, cada prueba recibe la parte del tiempo que le toca según sus puntos sobre el total. Se recalcula cada día con lo que quede.

**Rescate:** si con su parte una prueba no llegaría a tiempo, recibe como mínimo lo que le falta repartido entre los días que quedan, más un 20 % de margen. Se lo quita a las demás.

**Proyectos:** sus horas por semana se reservan primero, repartidas entre los días de estudio de la semana. El resto se reparte entre las pruebas.

## Orden de las tareas dentro de una prueba

```
peso de la tarea = frecuencia × prioridad
```

- **Frecuencia**: la de la IA (8/10 exámenes = 0,8). Sin dato, 0,5.
- **Prioridad**: A = 1,5, M = 1, B = 0,6. F saca la tarea del plan.
- A igual peso, el orden del temario. Las dependencias se respetan siempre.

Un tema que evalúan varias pruebas de tu camino va con la siguiente que no hayas liberado.

## Ejemplo con tus asignaturas (hoy, 9 de diciembre)

Supuestos (los marcados con * habrá que cambiarlos por los reales):
- Estudio: 5 h entre semana y 8 h 15 el fin de semana, tu horario actual.
- Estructuras, PEI2 (semana 15, aprox. viernes 18 de diciembre): quedan 12 h*.
- Mecánica de Fluidos II, examen: 14 de enero*, quedan 40 h*.
- Diseño Gráfico, EO Diseño (si liberaste Información Técnica en la PEI): 20 de enero*, quedan 15 h*.

Puntos el primer día: Estructuras 0,82 · Fluidos II 1,35 · Diseño Gráfico 0,14.

| Día | Estructuras | Fluidos II | Diseño Gráfico |
|---|---|---|---|
| Mi 9 | 1 h 44 | 2 h 51 | 26 min |
| Ju 10 | 1 h 47 | 2 h 48 | 26 min |
| Vi 11 | 1 h 49 | 2 h 45 | 25 min |
| Sá 12 | 3 h 06 | 4 h 37 | 32 min |
| Do 13 | 2 h 47 | 4 h 50 | 38 min |
| Lu 14 | 47 min | 3 h 37 | 32 min |
| Ma 15 | — | 4 h 17 | 43 min |
| Mi 16 | — | 4 h 09 | 51 min |
| Ju 17 | — | 3 h 57 | 1 h 03 |
| Vi 18 | — | 3 h 36 | 1 h 24 |
| Sá 19 | — | 2 h 34 | 3 h 38 |
| Do 20 | — | — | 4 h 22 |

Estructuras acaba el PEI2 el lunes 14, cuatro días antes. Fluidos II y Diseño Gráfico, el 19 y el 20 de diciembre, con mucho margen.

Con estos supuestos sobra tiempo, y el plan adelanta todo lo posible (como ahora). Está por decidir si debe hacerlo así.

La simulación está en `docs/peso-v2-sim.py`.
