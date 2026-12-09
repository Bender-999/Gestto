# Simulación del reparto propuesto en peso-v2.md. Uso: python3 docs/peso-v2-sim.py
from datetime import date, timedelta as td

# Ajustes decididos
MARGEN = 3            # días antes de la prueba en que el temario debe estar acabado
REPASO_MIN = 1.0      # h de repaso al día en los días de margen, cuando ya no quedan simulacros
RESCATE = 1.2         # margen del rescate
def cercania(dias): return (1 + 7 / dias) ** 2   # «más fuerte»: a una semana pesa 4

# Supuestos (los marcados con * hay que cambiarlos por los reales)
hoy = date(2026, 12, 9)
def horas(d): return 8.25 if d.weekday() >= 5 else 5.0   # tu horario: 5 h entre semana, 8 h 15 fin de semana
PROYECTOS = 6.0       # h por semana de proyectos (TFG…) *, se reservan primero
P = [  # nombre, créditos, % de la nota, fecha, horas de temario pendientes, simulacros (h)
    dict(n='Estructuras', cr=6, w=.33, f=date(2026, 12, 18), h=12.0, sim=[2.0]),            # PEI2, viernes 18 aprox.; 12 h *, simulacro *
    dict(n='Fluidos II', cr=6, w=1.0, f=date(2027, 1, 14), h=40.0, sim=[3.0, 3.0, 3.0]),    # fecha *, 40 h *, simulacros *
    dict(n='Diseño G.', cr=3, w=.65, f=date(2027, 1, 20), h=15.0, sim=[3.0]),              # EO Diseño: fecha *, 15 h *, simulacro *
]

def disp(d0, d1):
    """Horas de estudio (sin proyectos) desde d0 hasta el día antes de d1."""
    return sum(horas(d0 + td(i)) - PROYECTOS / 7 for i in range((d1 - d0).days))

def tramo(p, d):
    """Qué toca de la prueba hoy: (horas pendientes, fecha límite) o None."""
    if d >= p['f']: return None
    if p['h'] > 0.01: return p['h'], p['f'] - td(MARGEN), 'h'
    return None

rows = []; fin = {}; d = hoy
while d < date(2027, 1, 21):
    H = horas(d) - PROYECTOS / 7
    # días de margen: un simulacro entero al día; sin simulacros, un rato de repaso
    marg = []
    for p in P:
        if 0 < (p['f'] - d).days <= MARGEN:
            marg.append(('sim.', p['sim'].pop(0)) if p['sim'] else ('rep.', REPASO_MIN))
        else: marg.append(('', 0))
    H -= sum(x for _, x in marg)
    T = [tramo(p, d) for p in P]
    pts = []
    for p, t in zip(P, T):
        if not t: pts.append(0); continue
        pend, lim, _ = t
        dias = max(1, (lim - d).days)
        pts.append(p['cr'] * p['w'] * pend / max(disp(d, max(lim, d + td(1))), 1) * cercania(dias))
    tot = sum(pts) or 1
    share = [H * s / tot for s in pts]
    # rescate: lo mínimo para acabar a tiempo, con un 20 % de margen
    for i, t in enumerate(T):
        if not t: continue
        pend, lim, _ = t
        need = min(pend, RESCATE * pend / max(1, (lim - d).days))
        if share[i] < need:
            falta = need - share[i]; share[i] = need
            otros = [j for j in range(len(P)) if j != i and share[j] > 0]
            tt = sum(share[j] for j in otros) or 1
            for j in otros: share[j] -= falta * share[j] / tt
    # lo que sobra de una prueba pasa a las demás según sus puntos
    for _ in range(5):
        sobra = 0
        for i, t in enumerate(T):
            cap = t[0] if t else 0
            if share[i] > cap: sobra += share[i] - cap; share[i] = cap
        abiertas = [i for i, t in enumerate(T) if t and share[i] < t[0] - 1e-9]
        if sobra < 1e-9 or not abiertas: break
        tt = sum(pts[i] for i in abiertas) or 1
        for i in abiertas: share[i] += sobra * pts[i] / tt
    use = []
    for p, t, u in zip(P, T, share):
        u = max(0, u)
        if t: p['h'] -= u
        if p['h'] <= 0.01 and 'temario ' + p['n'] not in fin: fin['temario ' + p['n']] = d
        use.append(u)
    # hueco: repaso de la prueba más cercana
    resto = H - sum(use)
    prox = min((p for p in P if d < p['f']), key=lambda p: p['f'], default=None)
    rep = (prox['n'], resto) if prox and resto > 0.02 else ('', 0)
    rows.append((d, use, marg, rep))
    d += td(1)

q = lambda x: '—' if x < 0.02 else (f"{int(x)} h {int(round((x % 1) * 60)):02d}" if x >= 1 else f"{int(round(x * 60))} min")
dn = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']
print(f"Proyectos: {q(PROYECTOS / 7)} al día reservadas.\n")
print('Día      | Estructuras     | Fluidos II      | Diseño G.       | Hueco')
for d, u, k, rep in rows:
    cel = [q(x + m[1]) + (f" ({m[0]})" if m[1] else '') for x, m in zip(u, k)]
    r = f"{rep[0]} {q(rep[1])}" if rep[1] else ''
    print(f"{dn[d.weekday()]} {d.day:>2}/{d.month:<2} | {cel[0]:<15} | {cel[1]:<15} | {cel[2]:<15} | {r}")
print()
for k, v in fin.items(): print(k, '→ acabado el', v)
