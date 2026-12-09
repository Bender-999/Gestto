# Peso de las tareas y reparto del tiempo, versión 2

Construido en la versión 3, parte 5 (`allocate` en `logic.js`). El ejemplo de abajo es la simulación previa; la prueba `peso:` de `tests/logic.test.js` lo comprueba con datos parecidos.

## Decidido

- **Adelantar y luego simulacros.** El plan llena tus horas de estudio y acaba el temario lo antes posible. El tiempo que sobra va a repasar la prueba más cercana.
- **Margen de 3 días** (ajustable): el temario de cada prueba debe estar acabado 3 días antes. Esos días son para sus simulacros.
- **Cercanía más fuerte**: una prueba a una semana pesa 4 veces más que una muy lejana (antes, el doble).
- **Proyectos primero**: sus horas por semana se reservan antes de repartir, divididas entre los días de estudio de la semana.

## Cómo se reparte un día

1. Se apartan las horas de los proyectos.
2. **Días de margen** (los 3 anteriores a una prueba): un simulacro entero al día de esa prueba. Sin simulacros pendientes, 1 h de repaso (ajustable).
3. El resto se reparte entre el **temario pendiente** de las pruebas según sus puntos (abajo). Lo que una prueba no necesita pasa a las demás.
4. **Rescate**: si con su parte una prueba no acabaría el temario a tiempo, recibe como mínimo lo que le falta entre los días que quedan, más un 20 %. Se lo quita a las demás.
5. **Hueco**: si sobra tiempo, repaso de la prueba más cercana. Sale como una tarea de cada día («Por hoy» / «Acabada»).

Se recalcula cada día con lo que quede.

## Puntos de una prueba

```
puntos = importancia × carga × cercanía
```

- **Importancia** = créditos × % de la nota de esa prueba en tu camino.
  Estructuras PEI2: 6 × 33 % = 1,98. Fluidos II, examen: 6 × 100 % = 6. Diseño Gráfico, EO Diseño: 3 × 65 % = 1,95.
- **Carga** = horas de temario que te quedan ÷ horas de estudio hasta la fecha límite (prueba − margen). Mucho pendiente y poco tiempo sube.
- **Cercanía** = (1 + 7 ÷ días hasta la fecha límite)². A una semana vale 4; a un mes, 1,52.

## Orden de las tareas dentro de una prueba

```
peso de la tarea = frecuencia × prioridad
```

- **Frecuencia**: la de la IA (8/10 exámenes = 0,8). Sin dato, 0,5.
- **Prioridad**: A = 1,5, M = 1, B = 0,6. F saca la tarea del plan.
- A igual peso, el orden del temario. Las dependencias se respetan siempre.
- Los simulacros (grupos con `simulacro: true` en el texto de tareas) no entran en el temario: van a los días de margen, enteros, uno al día.

Un tema que evalúan varias pruebas de tu camino va con la siguiente que no hayas liberado.

## Ejemplo con tus asignaturas (hoy, 9 de diciembre)

Supuestos (los marcados con * habrá que cambiarlos por los reales):
- Estudio: 5 h entre semana y 8 h 15 el fin de semana, tu horario actual.
- Proyectos: 6 h por semana* (51 min al día).
- Estructuras, PEI2 (semana 15, aprox. viernes 18 de diciembre): 12 h de temario* y un simulacro de 2 h*.
- Mecánica de Fluidos II, examen: 14 de enero*, 40 h de temario* y tres simulacros de 3 h*.
- Diseño Gráfico, EO Diseño (si liberaste Información Técnica en la PEI): 20 de enero*, 15 h de temario* y un simulacro de 3 h*.

| Día | Estructuras | Fluidos II | Diseño Gráfico |
|---|---|---|---|
| Mi 9 | 2 h 19 | 1 h 22 | 28 min |
| Ju 10 | 2 h 21 | 1 h 20 | 28 min |
| Vi 11 | 2 h 22 | 1 h 19 | 27 min |
| Sá 12 | 4 h 58 | 1 h 58 | 28 min |
| Do 13 | — | 6 h 44 | 40 min |
| Lu 14 | — | 3 h 42 | 26 min |
| Ma 15 | 2 h simulacro | 1 h 42 | 26 min |
| Mi 16 | 1 h repaso | 2 h 42 | 26 min |
| Ju 17 | 1 h repaso | 2 h 43 | 26 min |
| Vi 18 | **PEI2** | 3 h 35 | 34 min |
| Sá 19 | | 6 h 13 | 1 h 10 |
| Do 20 | | 5 h 37 | 1 h 47 |
| Lu 21 | | 1 h 03 | 3 h 05 |
| Ma 22 | | — | 4 h 09 |
| 23 dic – 10 ene | | repaso (hueco) | — |
| 11, 12 y 13 ene | | 3 h simulacro + 1 h 09 repaso | — |
| Ju 14 ene | | **Examen** | repaso (hueco) |
| 15 – 19 ene | | | repaso; simulacro el 17 |
| Mi 20 ene | | | **EO Diseño** |

El temario se acaba el 12 (Estructuras), el 21 (Fluidos II) y el 22 de diciembre (Diseño Gráfico).

Con estos supuestos quedan casi tres semanas de repaso de Fluidos II en Navidad. Con las horas pendientes reales y tu horario de vacaciones cambiará.

La simulación está en `docs/peso-v2-sim.py`.
