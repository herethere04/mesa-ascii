# Polimento final dos GLB que o jogo carrega (roda depois do refinar.py, ou sozinho):
#   python polir.py todos            (pip install numpy pillow)
#   python polir.py sun_blade dagger
# O que faz, conforme polimento.json:
#  - lamina/guarda/altura/cabo/cruzeta: encurta e afina o punho das espadas sem tocar na lâmina
#    (alturas em unidades do jogo, medidas no GLB antes de polir) e põe a mão logo abaixo da guarda;
#  - fino/ate: afina o cabo até essa altura, para caber no punho fechado;
#  - encosto: some com a alça que sobrava atrás do escudo; as costas passam a encostar no braço;
#  - brilho: da altura em diante a peça usa o material "lamina", que o jogo acende;
#  - azul: tira a mancha azul do contorno da imagem.
# Em todas: a lateral deixa de repetir uma coluna da imagem em riscos, e a superfície fica mais lisa.
import io, json, os, struct, sys
import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
JOGO = os.path.join(AQUI, '..', 'src', 'assets', 'armas3d')
AJUSTE = json.load(open(os.path.join(AQUI, 'polimento.json'), encoding='utf-8'))
TIPO = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ler(caminho):
    d = open(caminho, 'rb').read()
    n = struct.unpack('<I', d[12:16])[0]
    j, b = json.loads(d[20:20 + n]), d[28 + n:]

    def campo(i):
        a = j['accessors'][i]
        v = j['bufferViews'][a['bufferView']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(b, TIPO[a['componentType']], a['count'] * N[a['type']], o).reshape(a['count'], -1).copy()
    prim = j['meshes'][0]['primitives'][0]
    v = j['bufferViews'][j['images'][0]['bufferView']]
    foto = Image.open(io.BytesIO(b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB')
    at = prim['attributes']
    return j, campo(at['POSITION']).astype(float), campo(at['TEXCOORD_0']).astype(float), campo(prim['indices']).reshape(-1, 3).astype(int), foto


def soldar(p):
    """Índice de cada vértice na lista sem repetidos: os cantos vivos do Blender duplicam o ponto."""
    _, volta = np.unique(np.round(p, 5), axis=0, return_inverse=True)
    return volta.ravel()


def alisar(p, tri, elo, voltas=2):
    """Taubin: tira o granulado da malha gerada sem encolher a peça. Pontas e quinas fortes ficam."""
    n = elo.max() + 1
    q = np.zeros((n, 3))
    q[elo] = p
    t = elo[tri]
    borda = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
    borda = np.unique(np.sort(borda, 1), axis=0)
    borda = borda[borda[:, 0] != borda[:, 1]]
    grau = np.bincount(borda.ravel(), minlength=n).clip(1)[:, None]
    face = np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]])
    area = np.linalg.norm(face, axis=1, keepdims=True).clip(1e-12)
    soma, peso = np.zeros((n, 3)), np.zeros((n, 1))
    for k in range(3):
        np.add.at(soma, t[:, k], face)
        np.add.at(peso, t[:, k], area)
    plano = np.linalg.norm(soma, axis=1, keepdims=True) / peso.clip(1e-12)  # 1 = liso, 0 = quina
    livre = suave(0.80, 0.97, plano)
    for _ in range(voltas):
        for passo in (0.5, -0.53):
            m = np.zeros((n, 3))
            np.add.at(m, borda[:, 0], q[borda[:, 1]])
            np.add.at(m, borda[:, 1], q[borda[:, 0]])
            q = q + (m / grau - q) * passo * livre
    return q[elo]


def normais(p, tri, elo, quina=38):
    """Normal por canto: média das faces vizinhas dentro do ângulo; quina de lâmina continua viva."""
    t = elo[tri]
    f = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    u = f / np.linalg.norm(f, axis=1, keepdims=True).clip(1e-14)
    canto_v, canto_f = t.ravel(), np.repeat(np.arange(len(t)), 3)
    ordem = np.argsort(canto_v, kind='stable')
    ini = np.searchsorted(canto_v[ordem], np.arange(elo.max() + 2))
    lista = canto_f[ordem]
    conta = ini[canto_v + 1] - ini[canto_v]
    dono = np.repeat(np.arange(len(canto_v)), conta)
    passo = np.arange(conta.sum()) - np.repeat(np.cumsum(conta) - conta, conta)
    viz = lista[ini[canto_v[dono]] + passo]
    ok = (u[viz] * u[canto_f[dono]]).sum(1) > np.cos(np.radians(quina))
    soma = np.zeros((len(canto_v), 3))
    np.add.at(soma, dono[ok], f[viz[ok]])
    return soma / np.linalg.norm(soma, axis=1, keepdims=True).clip(1e-14)


def lateral(p, uv, nor, eixo_x, limite=9.0):
    """As laterais pegavam uma coluna só da imagem (riscos). Aqui a cor 'dobra' da borda para dentro."""
    # eixo_x: eixo do desenho (0 = x, 2 = z); limite: até onde a cor entra (no escudo, só o aro)
    eixo_z = 2 - eixo_x
    dentro = np.abs(nor[:, eixo_x]) > np.abs(nor[:, eixo_z]) * 1.15
    alto = np.ptp(p[:, 1])
    faixa = np.floor((p[:, 1] - p[:, 1].min()) / alto * 140).astype(int)
    larg_u = np.ptp(uv[:, 0]) / max(1e-9, np.ptp(p[:, eixo_x]))
    sinal_u = np.sign(np.polyfit(p[:, eixo_x], uv[:, 0], 1)[0])
    novo = uv.copy()
    for f in np.unique(faixa[dentro]):
        fatia = np.abs(faixa - f) <= 1
        for lado in (-1, 1):
            quem = (faixa == f) & dentro & (np.sign(nor[:, eixo_x]) == lado)
            if not quem.any():
                continue
            z = p[fatia, eixo_z]
            lo, hi = z.min(), z.max()
            meia = np.ptp(p[fatia, eixo_x]) * 0.5
            fundo = np.minimum(p[quem, eixo_z] - lo, hi - p[quem, eixo_z]).clip(0, min(limite, meia * 0.9))
            novo[quem, 0] = uv[quem, 0] - lado * sinal_u * fundo * larg_u
    return novo


def polir(item_id, origem=None, destino=None):
    destino = destino or os.path.join(JOGO, item_id + '.glb')
    j, p, uv, tri, foto = ler(origem or destino)
    if j['asset'].get('extras', {}).get('polido'):
        print('-- já polido:', item_id)
        return
    a = AJUSTE.get(item_id, {})
    elo = soldar(p)
    escudo = a.get('encosto')
    # o eixo do desenho é aquele em que a imagem corre
    desenho = 0 if abs(np.corrcoef(p[:, 0], uv[:, 0])[0, 1]) > abs(np.corrcoef(p[:, 2], uv[:, 0])[0, 1]) else 2
    if not escudo:
        p = alisar(p, tri, elo)
    y = p[:, 1].copy()
    if 'lamina' in a:
        yl, yg = a['lamina'], a['guarda']
        larg = a['cabo'] + (a['cruzeta'] - a['cabo']) * suave(yg - 0.02, yg + 0.015, y)
        larg = larg + (1 - larg) * suave(yl - 0.02, yl + 0.012, y)
        p[:, [0, 2]] *= larg[:, None]
        p[:, 1] = np.where(y < yl, yl + (y - yl) * a['altura'], y)
        # a mão fica logo abaixo da guarda, sem passar do meio do cabo
        base, topo = p[:, 1].min(), yl + (yg - yl) * a['altura']
        p[:, 1] -= max((base + topo) / 2, topo - 0.05)
    elif 'fino' in a:
        ate = a.get('ate', 99)
        larg = a['fino'] + (1 - a['fino']) * suave(ate, ate + 0.07, y)
        fatia = np.abs(y) < 0.05
        centro = [np.median(p[fatia, k]) for k in (0, 2)]
        for k, c in zip((0, 2), centro):
            p[:, k] = c + (p[:, k] - c) * larg
    if escudo:
        r = np.hypot(p[:, 0] / np.abs(p[:, 0]).max(), p[:, 1] / np.abs(p[:, 1]).max())
        aro = p[(r > 0.8), 2]
        fundo = np.quantile(aro, 0.03)
        p[:, 2] = np.maximum(p[:, 2], fundo) - fundo  # a alça vira parte das costas, sem vão
        if 'altura_total' in a:
            p *= a['altura_total'] / np.ptp(p[:, 1])
    nor = normais(p, tri, elo)                      # uma normal por canto
    media = np.zeros((elo.max() + 1, 3))
    np.add.at(media, elo[tri].ravel(), nor)
    media /= np.linalg.norm(media, axis=1, keepdims=True).clip(1e-12)
    uv = lateral(p, uv, media[elo], desenho, 0.02 if escudo else 9.0)
    # cantos → vértices sem repetição
    canto = tri.ravel()
    tudo = np.hstack([p[canto], nor, uv[canto]]).astype(np.float32)
    unico, volta = np.unique(np.round(tudo, 5), axis=0, return_inverse=True)
    tri = volta.reshape(-1, 3)
    cor = np.asarray(foto).astype(float)
    if a.get('azul'):
        excesso = (cor[..., 2] - cor[..., 0]).clip(0)
        luz = cor.mean(2, keepdims=True)
        osso = luz * np.array([1.13, 1.02, 0.85])
        k = suave(0, 26, excesso)[..., None]
        cor = cor * (1 - k) + osso * k
    # cobre, aço e pano brilham diferente: metal onde a cor é cinza ou dourada e clara
    c = cor / 255
    mx, mn = c.max(2), c.min(2)
    sat = (mx - mn) / mx.clip(1e-3)
    aco = (1 - suave(0.16, 0.36, sat)) * suave(0.12, 0.34, mx)
    ouro = suave(0.30, 0.5, mx) * suave(0.35, 0.5, sat) * (c[..., 1] > c[..., 0] * 0.62) * (c[..., 1] > c[..., 2] * 1.15)
    if item_id in ('martyr_femur', 'candle', 'wooden_stake', 'club', 'greatclub', 'net', 'whip', 'sling', 'blowgun', 'torch_item'):
        aco, ouro = aco * 0, ouro * 0
    metal = np.maximum(aco, ouro * 0.8)
    orm = np.stack([np.ones_like(metal), 0.76 - 0.34 * metal, 0.36 * metal], 2)
    gravar(destino, item_id, unico, tri, cor.clip(0, 255).astype(np.uint8), (orm * 255).astype(np.uint8), brilho_em(a, p, elo, unico, y))
    print('OK', item_id, len(tri), 'triângulos', os.path.getsize(destino) // 1024, 'KB')


def brilho_em(a, p, elo, unico, y):
    """Altura final em que a lâmina começa a brilhar (None = peça sem luz)."""
    if 'brilho' not in a:
        return None
    if a['brilho'] < -5:
        return -9.0
    return float(p[np.argmin(np.abs(y - a['brilho'])), 1])


def imagem(vetor, lado=1024, q=88):
    im = Image.fromarray(vetor)
    if max(im.size) > lado:
        im.thumbnail((lado, lado), Image.LANCZOS)
    s = io.BytesIO()
    im.save(s, 'WEBP', quality=q, method=6)
    return s.getvalue()


def gravar(destino, nome, v, tri, cor, orm, brilho):
    grupos = [('', tri)]
    if brilho is not None:
        # altura em que a parte acesa começa, ou a marca de cada triângulo (forjar.py)
        acesa = brilho if isinstance(brilho, np.ndarray) else v[tri, 1].mean(1) > brilho
        grupos = [('', tri[~acesa]), ('lamina', tri[acesa])]
    bin_, vistas, campos, prims, mats = bytearray(), [], [], [], []

    def vista(dados, alvo=None):
        while len(bin_) % 4:
            bin_.append(0)
        vistas.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(dados), **({'target': alvo} if alvo else {})})
        bin_.extend(dados)
        return len(vistas) - 1

    for sufixo, t in grupos:
        if not len(t):
            continue
        usados, t2 = np.unique(t, return_inverse=True)
        w = v[usados]
        ids = []
        for ini, fim, tipo in ((0, 3, 'VEC3'), (3, 6, 'VEC3'), (6, 8, 'VEC2')):
            d = w[:, ini:fim].astype('<f4')
            campos.append({'bufferView': vista(d.tobytes(), 34962), 'componentType': 5126, 'count': len(d), 'type': tipo,
                           **({'min': d.min(0).tolist(), 'max': d.max(0).tolist()} if ini == 0 else {})})
            ids.append(len(campos) - 1)
        curto = len(w) < 65536
        campos.append({'bufferView': vista(t2.astype('<u2' if curto else '<u4').tobytes(), 34963), 'componentType': 5123 if curto else 5125,
                       'count': int(t2.size), 'type': 'SCALAR'})
        mats.append({'name': sufixo or nome, 'doubleSided': True, 'pbrMetallicRoughness': {
            'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 1}, 'metallicFactor': 1, 'roughnessFactor': 1}})
        prims.append({'attributes': {'POSITION': ids[0], 'NORMAL': ids[1], 'TEXCOORD_0': ids[2]}, 'indices': len(campos) - 1, 'material': len(mats) - 1})
    fotos = [vista(imagem(cor)), vista(imagem(orm, 512, 80))]
    while len(bin_) % 4:
        bin_.append(0)
    j = {'asset': {'version': '2.0', 'generator': 'modelos3d/polir.py', 'extras': {'polido': 1}}, 'scene': 0, 'scenes': [{'nodes': [0]}],
         'nodes': [{'mesh': 0, 'name': nome}], 'meshes': [{'name': nome, 'primitives': prims}], 'materials': mats,
         'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': k}}} for k in (0, 1)],
         'samplers': [{'magFilter': 9729, 'minFilter': 9987}],
         'images': [{'bufferView': k, 'mimeType': 'image/webp'} for k in fotos],
         'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'],
         'accessors': campos, 'bufferViews': vistas, 'buffers': [{'byteLength': len(bin_)}]}
    t = json.dumps(j, separators=(',', ':')).encode()
    t += b' ' * (-len(t) % 4)
    with open(destino, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(bin_)) + struct.pack('<I4s', len(t), b'JSON') + t
                + struct.pack('<I4s', len(bin_), b'BIN\0') + bytes(bin_))


if __name__ == '__main__':
    ids = sys.argv[1:]
    if ids == ['todos']:
        ids = sorted(f[:-4] for f in os.listdir(JOGO) if f.endswith('.glb'))
    if not ids:
        sys.exit('Diga os ids dos itens ou "todos".')
    for i in ids:
        polir(i)
