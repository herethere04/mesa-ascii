# Compara a silhueta de uma malha com a imagem do item. Só usa numpy: serve ao gerar.py e ao refinar.py.
import numpy as np

ALTO = 160  # altura da comparação, em pixels


def mascara(alfa):
    """Recorte da peça na imagem (linha 0 = topo), com ALTO linhas."""
    y, x = np.where(alfa > 0.4)
    corte = alfa[y.min():y.max() + 1, x.min():x.max() + 1] > 0.4
    h, w = corte.shape
    largo = max(1, round(w * ALTO / h))
    return corte[(np.arange(ALTO) * h // ALTO)[:, None], np.arange(largo) * w // largo]


def amostra(vertices, faces, n=200000):
    """Pontos espalhados pela superfície: funciona com malha densa ou com poucos triângulos."""
    a, b, c = (vertices[faces[:, k]] for k in range(3))
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    sorteio = np.random.default_rng(0)
    i = sorteio.choice(len(faces), n, p=area / area.sum())
    u, v = sorteio.random((2, n, 1))
    fora = (u + v) > 1
    u, v = np.where(fora, 1 - u, u), np.where(fora, 1 - v, v)
    return a[i] + u * (b[i] - a[i]) + v * (c[i] - a[i])


def nota(pontos, alvo):
    """Quanto a vista de frente (x para a direita, y para cima) coincide com a imagem: 0 a 1."""
    x, y = pontos[:, 0], pontos[:, 1]
    k = (ALTO - 1) / max(np.ptp(y), 1e-9)
    largo = alvo.shape[1]
    lado = max(largo, int(np.ptp(x) * k) + 1) + 4
    if lado > ALTO * 40:
        return 0.0
    tela, base = np.zeros((ALTO, lado), bool), np.zeros((ALTO, lado), bool)
    tela[np.round((y.max() - y) * k).astype(int), np.clip(np.round((x - (x.min() + x.max()) / 2) * k + lado / 2).astype(int), 0, lado - 1)] = True
    ini = (lado - largo + 1) // 2
    base[:, ini:ini + largo] = alvo
    return float((tela & base).sum() / (tela | base).sum())


def _rx(g):
    s, c = np.sin(np.radians(g)), np.cos(np.radians(g))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def _ry(g):
    s, c = np.sin(np.radians(g)), np.cos(np.radians(g))
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def melhor_vista(pontos, alvo):
    """(nota, rotação 3x3) que põe a malha como na imagem: topo em +y e frente em +z.
    Peças simétricas empatam; aí vale a vista em que ela já veio."""
    melhor = (-1.0, np.eye(3))
    for tomba in (0, -90, 90, 180):
        for vira in (0, 180, 90, 270):
            r = _ry(vira) @ _rx(tomba)
            n = nota(pontos @ r.T, alvo)
            if n > melhor[0] + 0.01:
                melhor = (n, r)
    return melhor
