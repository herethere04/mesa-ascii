# Esculpe por conta própria os itens de mão que não passaram pelo Tripo, já no formato do jogo:
#   python forjar.py todos            (pip install numpy pillow)
#   python forjar.py flame_tongue
# e depois: node modelos3d/compactar.mjs
# Malha e pintura saem daqui, segundo a descrição de cada ícone. O que brilha fica no
# material "lamina" (o jogo acende); chama não entra na malha: é do jogo (src/render/chama.ts).
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from polir import JOGO, gravar

T = 1024


# ------------------------------------------------------------------ malha

class Peca:
    """Triângulos com UV; `luz` separa os que vão para o material que acende."""
    def __init__(s):
        s.p, s.uv, s.luz = [], [], []

    def tri(s, a, b, c, ua, ub, uc, luz=False):
        s.p.append((a, b, c)); s.uv.append((ua, ub, uc)); s.luz.append(luz)

    def malha(s, P, U, fecha=False, luz=None, vira=False):
        """Grade de pontos P[i][j] com UV U[i][j]."""
        n, m = len(P), len(P[0])
        for i in range(n - 1):
            for j in range(m if fecha else m - 1):
                k = (j + 1) % m
                a, b, c, d = P[i][j], P[i][k], P[i + 1][k], P[i + 1][j]
                ua, uc = U[i][j], U[i + 1][j]
                ub, ud = (U[i][j + 1], U[i + 1][j + 1])
                l = bool(luz and luz(i, j))
                if vira:
                    s.tri(a, c, b, ua, ud, ub, l); s.tri(a, d, c, ua, uc, ud, l)
                else:
                    s.tri(a, b, c, ua, ub, ud, l); s.tri(a, c, d, ua, ud, uc, l)

    def pronta(s, quina=38):
        """Vértices com normal suave dentro do ângulo `quina`; volta (v, tri, luz)."""
        p, uv, luz = np.array(s.p, float), np.array(s.uv, float), np.array(s.luz)
        f = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); area = np.linalg.norm(f, axis=1)
        ok = area > 1e-12
        p, uv, luz, f, area = p[ok], uv[ok], luz[ok], f[ok], area[ok]
        u = f / area[:, None]
        _, dono = np.unique(np.round(p.reshape(-1, 3), 5), axis=0, return_inverse=True)
        dono = dono.ravel(); face = np.repeat(np.arange(len(p)), 3)
        ordem = np.argsort(dono, kind='stable'); corte = np.flatnonzero(np.diff(dono[ordem])) + 1
        nor, lim = np.zeros((len(dono), 3)), math.cos(math.radians(quina))
        for g in np.split(ordem, corte):
            fu, ff = u[face[g]], f[face[g]]
            nor[g] = ((fu @ fu.T) > lim).astype(float) @ ff
        nor /= np.linalg.norm(nor, axis=1)[:, None]
        v = np.concatenate([p.reshape(-1, 3), nor, uv.reshape(-1, 2)], 1)
        v, t = np.unique(np.round(v, 6), axis=0, return_inverse=True)
        return v, t.reshape(-1, 3), luz


# Atlas: cada superfície tem a sua janela (x0, y0, x1, y1) em pixels.
LAMINA, FERRO, COURO, LATAO = (0, 0, 320, 1024), (336, 0, 1024, 420), (336, 436, 680, 1024), (696, 436, 1024, 1024)


def uv(j, u, v):
    return ((j[0] + 3 + (j[2] - j[0] - 6) * min(1, max(0, u))) / T, (j[1] + 3 + (j[3] - j[1] - 6) * min(1, max(0, v))) / T)


def rolo(pc, perfil, jan, lados=28, sx=1., sz=1., fim=True, desloca=None):
    """Sólido de revolução em volta de y: perfil = [(y, raio)]."""
    P, U, n = [], [], len(perfil)
    for i, (y, r) in enumerate(perfil):
        a = [2 * math.pi * j / lados for j in range(lados)]
        P.append([(math.sin(t) * (r + (desloca(y, t) if desloca else 0)) * sx, y, math.cos(t) * (r + (desloca(y, t) if desloca else 0)) * sz) for t in a])
        U.append([uv(jan, j / lados, i / (n - 1)) for j in range(lados + 1)])
    pc.malha(P, U, True)
    if fim:
        for i, s in ((0, -1), (n - 1, 1)):
            c = (0, perfil[i][0], 0)
            for j in range(lados):
                a, b = P[i][j], P[i][(j + 1) % lados]
                q = [uv(jan, .5 + .2 * math.sin(2 * math.pi * k / lados), .5 + .2 * math.cos(2 * math.pi * k / lados)) for k in (j, j + 1)]
                pc.tri(c, *((a, b) if s > 0 else (b, a)), uv(jan, .5, .5), *(q if s > 0 else q[::-1]))


def barra(pc, eixo, jan, lados=12, quadrado=.55):
    """Loft ao longo de uma curva no plano xy: eixo = [(x, y, meia altura, meia espessura)]."""
    P, U, n = [], [], len(eixo)
    for i, (x, y, h, e) in enumerate(eixo):
        a, b = eixo[max(0, i - 1)], eixo[min(n - 1, i + 1)]
        d = np.array([b[0] - a[0], b[1] - a[1]]); d /= np.linalg.norm(d) or 1
        nx, ny = -d[1], d[0]; anel = []
        for j in range(lados):
            t = 2 * math.pi * j / lados; c, s = math.cos(t), math.sin(t)
            c, s = (math.copysign(abs(q) ** quadrado, q) for q in (c, s))
            anel.append((x + nx * h * c, y + ny * h * c, e * s))
        P.append(anel); U.append([uv(jan, i / (n - 1), j / lados) for j in range(lados + 1)])
    pc.malha(P, U, True)
    for i, vira in ((0, True), (n - 1, False)):
        c = (eixo[i][0], eixo[i][1], 0)
        for j in range(lados):
            a, b = P[i][j], P[i][(j + 1) % lados]
            pc.tri(c, *((b, a) if vira else (a, b)), *(uv(jan, .5, .5),) * 3)


def gema(pc, x, y, z, r, jan):
    pts = [(x, y + r * 1.35, z), (x + r, y, z), (x, y - r * 1.35, z), (x - r, y, z)]
    for s in (1, -1):
        c = (x, y, z * 0 + s * (abs(z) + r * .55)); q = [(a, b, s * abs(z)) for a, b, _ in pts]
        for k in range(4):
            a, b = q[(k + 1) % 4], q[k]
            pc.tri(c, *((a, b) if s > 0 else (b, a)), *(uv(jan, .5, .5), uv(jan, .1, .9), uv(jan, .9, .9)), )


def lamina(pc, y0, comp, larg, esp, sulco, contorno, ate=.8):
    """Lâmina de dois gumes com sulco no meio. `sulco`: meia largura dele; `contorno(t)`: largura ao longo (0..1)."""
    N = 90
    for lado in (1, -1):
        P, U = [], []
        for i in range(N + 1):
            t = i / N; w = larg * contorno(t); y = y0 + comp * t; ponta = min(1, (1 - t) * 6)
            s = min(sulco, w * .62) * min(1, max(0, (ate + .06 - t) / .12)); fundo = esp * .42 if t < ate + .05 else esp * (.42 + .58 * min(1, (t - ate - .05) / .06))
            e = esp * (.3 + .7 * ponta ** .7)
            dente = .0005 * math.sin(i * 2.7) * math.sin(i * 1.13 + 2) if 4 < i < N - 6 else 0
            xs = [-w - dente, -w * .74, -s - .0015, -s * .8, 0, s * .8, s + .0015, w * .74, w + dente]
            zs = [0, e * .55, e, fundo * e / esp, fundo * e / esp, fundo * e / esp, e, e * .55, 0]
            P.append([(x, y, lado * z) for x, z in zip(xs, zs)])
            U.append([uv(LAMINA, .5 + .5 * x / larg / 1.15, 1 - t) for x in xs])
        pc.malha(P, U, vira=lado < 0, luz=lambda i, j: 2 <= j <= 5 and i < N * (ate + .04))


# ------------------------------------------------------------------ pintura

def ruido(h, w, passo, semente, oitavas=5):
    r, s, f, k = np.random.default_rng(semente), np.zeros((h, w)), 1., 0
    for o in range(oitavas):
        py, px = (max(2, int(math.ceil(d / max(2, q / 2 ** o))) + 1) for d, q in ((h, passo[0]), (w, passo[1])))
        g = Image.fromarray(r.random((py, px)).astype('f4')).resize((w, h), Image.BICUBIC)
        s += np.asarray(g) * f; k += f; f *= .55
    return np.clip((s / k - .5) * 1.8 + .5, 0, 1)


def janela(cor, orm, j, base, contraste, aspero, metal, passo=(90, 90), semente=1, risco=0):
    h, w = j[3] - j[1], j[2] - j[0]
    n, f = ruido(h, w, passo, semente), ruido(h, w, (7, 7), semente + 9, 2)
    c = np.array(base)[None, None] * (1 - contraste + 2 * contraste * n)[..., None] * (.9 + .2 * f)[..., None]
    a = np.clip(aspero + .28 * (n - .5) + .12 * (f - .5), .12, 1)
    r = np.random.default_rng(semente + 3)
    im = Image.new('L', (w, h), 0); d = ImageDraw.Draw(im)
    for _ in range(risco):
        x, y, t, l = r.random() * w, r.random() * h, r.normal(.5, .5), r.random() * 60 + 14
        d.line([x, y, x + math.cos(t) * l, y + math.sin(t) * l], fill=int(60 + r.random() * 130))
    k = np.asarray(im)[..., None] / 255.
    cor[j[1]:j[3], j[0]:j[2]] = c * (1 - .5 * k) + .1 * k
    # as miniaturas quase não têm reflexo: metal cheio ficaria preto, um terço já parece aço
    orm[j[1]:j[3], j[0]:j[2]] = np.stack([np.ones_like(a), a, np.full_like(a, metal * .34)], -1)


def aco(cor, orm, base, semente, sulco, manchas=.2):
    """Lâmina: aço escovado no comprimento, fio claro e sulco escuro."""
    janela(cor, orm, LAMINA, base, manchas, .36, 1., (300, 26), semente, 46)
    x = np.abs(np.linspace(-1.15, 1.15, LAMINA[2]))[None, :, None]
    c = cor[:, :LAMINA[2]]
    c *= np.where(x < sulco, .5, 1) * (1 + .75 * np.clip((x - .74) / .26, 0, 1)) * (1 - .4 * np.exp(-((x - sulco) / .05) ** 2))


def telas():
    return np.zeros((T, T, 3)), np.ones((T, T, 3))


def sair(nome, pc, cor, orm):
    v, t, luz = pc.pronta()
    u8 = lambda a: (np.clip(a, 0, 1) * 255).astype('u1')
    gravar(os.path.join(JOGO, nome + '.glb'), nome, v, t, u8(cor), u8(orm), luz)
    print(f'{nome}: {len(t)} triângulos, altura {v[:, 1].min():.3f} a {v[:, 1].max():.3f}')


# ------------------------------------------------------------------ peças

def ponta(t, ini=.82, base=1., fim=.8):
    """Largura da lâmina: afina devagar e fecha em arco na ponta."""
    w = base + (fim - base) * t
    return w if t < ini else max(.012, w * (1 - ((t - ini) / (1 - ini)) ** 1.7))


def cabo(pc, y0, y1, r, volta=.017, sx=1.12, sz=.92):
    """Tira de couro enrolada em espiral, mais grossa no meio."""
    n = 46
    perfil = [(y0 + (y1 - y0) * i / n, r * (.88 + .2 * math.sin(math.pi * (.1 + .8 * i / n)))) for i in range(n + 1)]
    rolo(pc, perfil, COURO, 22, sx, sz, False, lambda y, a: .0016 * (abs(((y / volta + a / (2 * math.pi)) % 1) - .5) * 2) ** .5 - .0012)


def pintar_couro(cor, orm, base, semente):
    janela(cor, orm, COURO, base, .3, .72, 0., (40, 40), semente, 20)
    h, w = COURO[3] - COURO[1], COURO[2] - COURO[0]
    y, x = np.mgrid[0:h, 0:w]
    k = np.abs(((y / h * 6.4 + x / w) % 1) - .5) * 2
    cor[COURO[1]:COURO[3], COURO[0]:COURO[2]] *= (.35 + .75 * np.clip(k, 0, 1) ** .6)[..., None]


def flame_tongue():
    pc = Peca()
    # lâmina ondulada como uma língua de fogo, só de leve
    def onda(t): return ponta(t, .8, 1, .82) * (1 + .11 * math.sin(t * 21) * min(1, t * 5) * min(1, (1 - t) * 4))
    lamina(pc, .086, .64, .0315, .0084, .0125, onda, .78)
    # guarda de aço preto: dois pares de garras que sobem em volta da lâmina
    for s in (-1, 1):
        barra(pc, [(s * (.006 + .112 * math.sin(a * 1.45)), .066 + .066 * (1 - math.cos(a * 1.35)), .0115 * (1 - a) ** .7 + .0012, .0115 * (1 - a) ** .6 + .0012) for a in np.linspace(0, 1, 18)], FERRO)
        barra(pc, [(s * (.004 + .046 * math.sin(a * 1.9)), .078 + .066 * a, .0075 * (1 - a) ** .8 + .001, .0135 * (1 - a) ** .5 + .001) for a in np.linspace(0, 1, 12)], FERRO)
        barra(pc, [(s * (.006 + .05 * a), .06 - .028 * a ** 1.6, .0075 * (1 - a) ** .8 + .001, .0095 * (1 - a) ** .6 + .001) for a in np.linspace(0, 1, 10)], FERRO)
    rolo(pc, [(.05, .0165), (.057, .0215), (.084, .021), (.1, .012)], FERRO, 20, 1.2, .85)
    gema(pc, 0, .072, .0165, .0105, LATAO)
    cabo(pc, -.064, .052, .0155, .0145)
    for y in (-.064, .048):
        rolo(pc, [(y - .004, .0158), (y - .002, .019), (y + .002, .019), (y + .004, .0158)], FERRO, 20, 1.12, .95)
    # pomo em chama: gomos torcidos que fecham em ponta
    rolo(pc, [(-.128, .0015), (-.12, .0065), (-.108, .0155), (-.095, .0215), (-.083, .0205), (-.073, .0145), (-.068, .013)], FERRO, 30, 1, .95, True, lambda y, a: .0022 * math.sin(a * 5 + y * 70))
    cor, orm = telas()
    aco(cor, orm, (.46, .39, .37), 45, .4, .3)
    janela(cor, orm, FERRO, (.2, .19, .2), .4, .42, 1., (60, 60), 51, 50)
    janela(cor, orm, LATAO, (.95, .32, .04), .3, .2, .2, (30, 30), 53)
    pintar_couro(cor, orm, (.26, .115, .09), 57)
    # brasa no sulco, com veios que escapam para o fio
    h, w = LAMINA[3], LAMINA[2]
    x = np.linspace(-1.15, 1.15, w)[None, :]; veio = 1 - np.abs(ruido(h, w, (70, 46), 61, 4) - .5) * 9
    nucleo = np.clip(1.15 - np.abs(x + .1 * np.sin(np.arange(h)[:, None] / 37)) / .3, 0, 1) * (.55 + .6 * ruido(h, w, (60, 24), 63, 4))
    q = np.clip(nucleo + .75 * np.clip(veio, 0, 1) * np.clip(1.05 - np.abs(x), 0, 1), 0, 1)[..., None]
    c = cor[:, :w]
    c[:] = c * (1 - q) + q * (np.array([.95, .2, .02]) * (1 - q) + np.array([1., .68, .2]) * q)
    orm[:, :w, 2:] *= 1 - .8 * q
    sair('flame_tongue', pc, cor, orm)


if __name__ == '__main__':
    feitos = {f.__name__: f for f in (flame_tongue,)}
    ids = sys.argv[1:]
    for i in feitos if ids == ['todos'] else ids or sys.exit('Diga os ids dos itens ou "todos": ' + ', '.join(feitos)):
        feitos[i]()
