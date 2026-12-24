# Gera os modelos no TripoSG instalado neste PC, na qualidade máxima, a partir de imagens/<id>.png.
#   python gerar.py --tripo C:\caminho\TripoSG              (todos os que faltam)
#   python gerar.py --tripo C:\caminho\TripoSG dagger pike  (só estes, refazendo)
# Rode com o Python do TripoSG (o que tem torch com CUDA). Para cada item tenta várias sementes, fica com a que
# mais parece a imagem e a extrai de novo na grade mais fina. Grava tripo/<id>.glb e anota tudo em geracao.json.
import argparse
import json
import os
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from silhueta import amostra, mascara, melhor_vista  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('ids', nargs='*')
ap.add_argument('--tripo', required=True, help='pasta do repositório TripoSG')
ap.add_argument('--sementes', default='42,7,123,2024', help='tentativas por item')
ap.add_argument('--passos', type=int, default=100)
ap.add_argument('--guia', type=float, default=7.0)
ap.add_argument('--grade', type=int, default=10, help='profundidade final da grade: 10 = 1024 células, 9 = 512')
op = ap.parse_args()
op.tripo = os.path.abspath(op.tripo)

sys.path[:0] = [op.tripo, os.path.join(op.tripo, 'scripts')]
os.chdir(op.tripo)  # os pesos ficam em pretrained_weights/, dentro dele
import torch  # noqa: E402
import trimesh  # noqa: E402
from huggingface_hub import snapshot_download  # noqa: E402
from PIL import Image  # noqa: E402
from image_process import prepare_image  # noqa: E402
from triposg.pipelines.pipeline_triposg import TripoSGPipeline  # noqa: E402

PESOS = 'pretrained_weights/TripoSG'


def gerar(pipe, imagem, semente, grade):
    with torch.no_grad():
        v, f = pipe(image=imagem, generator=torch.Generator(device=pipe.device).manual_seed(semente),
                    num_inference_steps=op.passos, guidance_scale=op.guia,
                    num_tokens=2048,  # o modelo foi treinado com 2048: mais que isso não é garantia de melhora
                    dense_octree_depth=8, hierarchical_octree_depth=grade).samples[0]
    malha = trimesh.Trimesh(v.astype(np.float32), np.ascontiguousarray(f))
    # migalhas soltas no ar
    grupo = trimesh.graph.connected_component_labels(malha.face_adjacency, node_count=len(malha.faces))
    conta = np.bincount(grupo)
    malha.update_faces(conta[grupo] >= 0.003 * len(malha.faces))
    malha.remove_unreferenced_vertices()
    return malha


def main():
    itens = [i['id'] for i in json.load(open(os.path.join(AQUI, 'itens.json'), encoding='utf-8'))]
    os.makedirs(os.path.join(AQUI, 'tripo'), exist_ok=True)
    anota = os.path.join(AQUI, 'geracao.json')
    feito = json.load(open(anota, encoding='utf-8')) if os.path.exists(anota) else {}
    errados = [i for i in op.ids if i not in itens]
    if errados:
        sys.exit('Fora de itens.json: ' + ', '.join(errados))
    destino = lambda i: os.path.join(AQUI, 'tripo', i + '.glb')
    fila = op.ids or [i for i in itens if not os.path.exists(destino(i))]
    if not fila:
        return print('Nada a gerar: todos já estão em tripo/')
    snapshot_download(repo_id='VAST-AI/TripoSG', local_dir=PESOS)
    pipe = TripoSGPipeline.from_pretrained(PESOS).to('cuda', torch.float16)
    grade, ruins = op.grade, []
    for n, i in enumerate(fila, 1):
        try:
            arquivo = os.path.join(AQUI, 'imagens', i + '.png')
            alvo = mascara(np.asarray(Image.open(arquivo).convert('RGBA'))[..., 3] / 255)
            imagem = prepare_image(arquivo, bg_color=np.array([1.0, 1.0, 1.0]), rmbg_net=None)  # as imagens já vêm sem fundo
            melhor, notas = None, {}
            for s in map(int, op.sementes.split(',')):
                try:
                    malha = gerar(pipe, imagem, s, min(9, grade))
                    notas[s] = round(melhor_vista(amostra(np.asarray(malha.vertices), np.asarray(malha.faces)), alvo)[0], 3)
                except Exception as erro:  # semente que não formou superfície
                    print(f'  {i}: a semente {s} falhou ({erro})')
                    torch.cuda.empty_cache()
                    continue
                if melhor is None or notas[s] > notas[melhor[0]]:
                    melhor = (s, malha)
            if not melhor:
                raise RuntimeError('nenhuma semente deu certo')
            s, malha = melhor
            if grade > 9:
                try:
                    malha = gerar(pipe, imagem, s, grade)
                except Exception as erro:
                    print(f'  A grade {grade} não coube na placa ({erro}); sigo na 9.')
                    torch.cuda.empty_cache()
                    grade = 9
            malha.export(destino(i))
            feito[i] = {'semente': s, 'nota': notas[s], 'notas': notas, 'grade': grade, 'passos': op.passos, 'triangulos': len(malha.faces)}
            json.dump(feito, open(anota, 'w', encoding='utf-8'), indent=1)
            print(f'[{n}/{len(fila)}] {i}: semente {s}, semelhança {notas[s]:.0%}, {len(malha.faces)} triângulos' + ('  <- CONFERIR' if notas[s] < 0.75 else ''), flush=True)
        except Exception as erro:
            ruins.append(i)
            print(f'[{n}/{len(fila)}] FALHOU {i}: {erro}', flush=True)
    if ruins:
        sys.exit('Falharam: ' + ', '.join(ruins))


main()
