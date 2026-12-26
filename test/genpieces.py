import re,sys,json
s=open(sys.argv[1],encoding='utf8').read()
s=s[s.index('const char Pieces'):s.index('class Piece')]
s=re.sub(r'//.*','',s[s.index('='):])
n=[int(x) for x in re.findall(r'\d',s)]
assert len(n)==4*7*4*16,len(n)
out=[]
for st in range(4):
    out.append([[''.join('#' if n[((st*7+k)*4+r)*16+i] else '.' for i in range(16)) for r in range(4)] for k in range(7)])
    for k in range(7):
        for r in range(4):
            assert all(v in(0,k+1) for v in n[((st*7+k)*4+r)*16:][:16])
print('/* Tablas de piezas de tubularix 0.5.1.7 (src/piece.h), generadas sin cambios.\n   Índices: estilo de rotación, pieza, rotación; cada cadena son 4 filas de 4. */')
print('(globalThis.Tubularix ??= {}).PIECES = '+json.dumps(out).replace(']], [[',']],\n [[').replace('], [','],\n  [')+';')
