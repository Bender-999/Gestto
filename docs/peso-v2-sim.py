# Simulación del reparto propuesto en peso-v2.md. Uso: python3 docs/peso-v2-sim.py
from datetime import date, timedelta as td
# Supuestos (los marcados con * hay que cambiarlos por los reales)
hoy = date(2026,12,9)
def horas(d): return 8.25 if d.weekday()>=5 else 5.0   # tu horario: 5 h entre semana, 8 h 15 fin de semana
P = [  # nombre, créditos, peso, fecha, horas pendientes
  dict(n='Estructuras · PEI2', cr=6, w=.33, f=date(2026,12,18), h=12.0),   # semana 15 -> viernes 18 (aprox.); 12 h *
  dict(n='Fluidos II · examen', cr=6, w=1.0, f=date(2027,1,14), h=40.0),   # fecha * y 40 h *
  dict(n='Diseño Gráfico · EO Diseño', cr=3, w=.65, f=date(2027,1,20), h=15.0),  # fecha * y 15 h *
]
def disp(d0, f):
    return sum(horas(d0+td(i)) for i in range((f-d0).days))
def score(p, d):
    dias = (p['f']-d).days
    if dias<=0 or p['h']<=0: return 0
    I = p['cr']*p['w']; C = p['h']/max(disp(d,p['f']),1); K = 1+7/dias
    return I*C*K
rows=[]; d=hoy; fin={}
while any(p['h']>0.01 for p in P) and d<date(2027,1,25):
    H=horas(d); S=[score(p,d) for p in P]; tot=sum(S) or 1
    share=[H*s/tot for s in S]
    # rescate: lo mínimo para llegar con un 20 % de margen
    for i,p in enumerate(P):
        dias=(p['f']-d).days
        if p['h']>0 and dias>0:
            need=min(p['h'], 1.2*p['h']/dias)
            if share[i]<need:
                falta=need-share[i]; share[i]=need
                otros=[j for j in range(len(P)) if j!=i and share[j]>0]
                tt=sum(share[j] for j in otros) or 1
                for j in otros: share[j]-=falta*share[j]/tt
    use=[]
    for i,p in enumerate(P):
        u=min(p['h'], max(0,share[i])); p['h']-=u; use.append(u)
        if p['h']<=0.01 and p['n'] not in fin: fin[p['n']]=d
    rows.append((d,H,use,[round(s,2) for s in S]))
    d+=td(1)
q=lambda x: f"{int(x)} h {int(round((x%1)*60)):02d}" if x>=1 else f"{int(round(x*60))} min"
dias=['L','M','X','J','V','S','D']
print('Día        | Estructuras | Fluidos II | Diseño G.')
for d,H,u,S in rows[:12]:
    print(f"{dias[d.weekday()]} {d.day:>2}/{d.month:<2}    | {q(u[0]):>11} | {q(u[1]):>10} | {q(u[2]):>9}")
print('\nPuntos del día 1:', rows[0][3])
for p in P: print(p['n'], '→ acabada el', fin.get(p['n']), '· prueba el', p['f'])
