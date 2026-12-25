# Refina no Blender os modelos que saíram do Tripo e deixa no formato que o jogo espera.
#   blender -b -P refinar.py -- longsword dagger      (alguns itens)
#   blender -b -P refinar.py -- todos                 (tudo o que houver em tripo/)
# Lê  tripo/<id>.glb, itens.json e ajustes.json.  Grava  pronto/<id>.glb e previas/<id>.png
# (e copia para ../src/assets/armas3d quando está dentro do repositório).
# Também roda sem abrir o Blender: pip install bpy && python refinar.py longsword
import json, math, os, shutil, sys
import bpy
import numpy as np
from mathutils import Matrix, Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from silhueta import amostra, mascara, melhor_vista  # noqa: E402

JOGO = os.path.join(AQUI, '..', 'src', 'assets', 'armas3d')
ITENS = {i['id']: i for i in json.load(open(os.path.join(AQUI, 'itens.json'), encoding='utf-8'))}
AJUSTES = json.load(open(os.path.join(AQUI, 'ajustes.json'), encoding='utf-8'))


def pasta(nome):
    os.makedirs(os.path.join(AQUI, nome), exist_ok=True)
    return os.path.join(AQUI, nome)


def abrir(item_id):
    """Abre o GLB do Tripo e junta tudo numa malha só, na origem e sem transformações pendentes."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(AQUI, 'tripo', item_id + '.glb'))
    malhas = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if not malhas:
        raise RuntimeError('o arquivo não tem malha')
    for o in malhas:
        mundo = o.matrix_world.copy()
        o.parent = None
        o.data = o.data.copy()
        o.data.transform(mundo)
        o.matrix_world = Matrix.Identity(4)
        if mundo.determinant() < 0:
            o.data.flip_normals()
    bpy.ops.object.select_all(action='DESELECT')
    for o in malhas:
        o.select_set(True)
    bpy.context.view_layer.objects.active = malhas[0]
    if len(malhas) > 1:
        bpy.ops.object.join()
    peca = bpy.context.view_layer.objects.active
    for o in list(bpy.context.scene.objects):
        if o != peca:
            bpy.data.objects.remove(o, do_unlink=True)
    peca.name = peca.data.name = item_id
    return peca


def limpar(peca, triangulos):
    """Solda vértices repetidos, acerta as normais e reduz até o limite de triângulos."""
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    tamanho = max(peca.dimensions)
    bpy.ops.mesh.remove_doubles(threshold=tamanho * 1e-5)
    bpy.ops.mesh.delete_loose()
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.quads_convert_to_tris()
    bpy.ops.object.mode_set(mode='OBJECT')
    n = len(peca.data.polygons)
    if n > triangulos:
        m = peca.modifiers.new('Reduzir', 'DECIMATE')
        m.ratio = triangulos / n
        m.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=m.name)
    peca.data.validate()
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    return n


def caixa(peca):
    pontos = [v.co for v in peca.data.vertices]
    return Vector([min(p[i] for p in pontos) for i in range(3)]), Vector([max(p[i] for p in pontos) for i in range(3)])


def girar(peca, graus, eixo):
    if graus:
        peca.data.transform(Matrix.Rotation(math.radians(graus), 4, eixo))


def ler_imagem(item):
    """Imagem do item em numpy, RGBA de 0 a 1, linha 0 no topo."""
    img = bpy.data.images.load(os.path.join(AQUI, item['imagem']))
    w, h = img.size
    dados = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(dados)
    bpy.data.images.remove(img)
    return dados.reshape(h, w, 4)[::-1]


def como_na_imagem(peca, item, imagem):
    """Gira a peça até a silhueta dela bater com a da imagem: topo para cima, frente para a frente."""
    n = len(peca.data.vertices)
    v = np.empty(n * 3, np.float32)
    peca.data.vertices.foreach_get('co', v)
    v = v.reshape(n, 3)[:, [0, 2, 1]] * (1, 1, -1)  # eixos do Blender para os da imagem
    f = np.empty(len(peca.data.polygons) * 3, np.int32)
    peca.data.polygons.foreach_get('vertices', f)
    nota, r = melhor_vista(amostra(v, f.reshape(-1, 3)), mascara(imagem[..., 3]))
    troca = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]])
    peca.data.transform(Matrix((troca.T @ r @ troca).tolist()).to_4x4())
    return nota


def tem_textura(peca):
    return any(no.type == 'TEX_IMAGE' and no.image for m in peca.data.materials if m and m.use_nodes for no in m.node_tree.nodes)


def pintar(peca, item, imagem):
    """O TripoSG entrega só a forma: a cor vem da imagem, projetada na frente e nas costas."""
    y, x = np.where(imagem[..., 3] > 0.4)
    corte = imagem[y.min():y.max() + 1, x.min():x.max() + 1]
    passo = max(1, math.ceil(max(corte.shape[:2]) / 2048))
    corte = corte[::passo, ::passo]
    cor, bom = corte[..., :3].copy(), corte[..., 3] > 0.9
    for _ in range(2):  # descarta o contorno escuro do desenho
        dentro = bom.copy()
        dentro[1:] &= bom[:-1]; dentro[:-1] &= bom[1:]; dentro[:, 1:] &= bom[:, :-1]; dentro[:, :-1] &= bom[:, 1:]
        if dentro.sum() < bom.sum() * 0.6:
            break  # peça fina demais para perder a borda
        bom = dentro
    media = cor[bom].mean(0)
    for _ in range(60):  # espalha a cor da borda para fora: as laterais da peça usam essa faixa
        soma, conta = np.zeros_like(cor), np.zeros(bom.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            de = (slice(max(0, -dy), cor.shape[0] - max(0, dy)), slice(max(0, -dx), cor.shape[1] - max(0, dx)))
            para = (slice(max(0, dy), cor.shape[0] - max(0, -dy)), slice(max(0, dx), cor.shape[1] - max(0, -dx)))
            soma[para] += cor[de] * bom[de][..., None]
            conta[para] += bom[de]
        novo = ~bom & (conta > 0)
        if not novo.any():
            break
        cor[novo] = soma[novo] / conta[novo][:, None]
        bom |= novo
    cor[~bom] = media
    h, w = bom.shape
    img = bpy.data.images.new(item['id'], w, h, alpha=False)
    img.pixels.foreach_set(np.dstack([cor, np.ones((h, w), np.float32)])[::-1].astype(np.float32).ravel())
    img.pack()
    malha = peca.data
    lo, hi = caixa(peca)
    v = np.empty(len(malha.vertices) * 3, np.float32)
    malha.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3)
    canto = np.empty(len(malha.loops), np.int32)
    malha.loops.foreach_get('vertex_index', canto)
    uv = np.column_stack([(v[:, 0] - lo.x) / (hi.x - lo.x), (v[:, 2] - lo.z) / (hi.z - lo.z)])[canto]
    camada = malha.uv_layers.active or malha.uv_layers.new(name='UVMap')
    camada.data.foreach_set('uv', uv.astype(np.float32).ravel())
    mat = bpy.data.materials.new(item['id'])
    mat.use_nodes = True
    nos = mat.node_tree
    tex = nos.nodes.new('ShaderNodeTexImage')
    tex.image = img
    base = nos.nodes['Principled BSDF']
    nos.links.new(tex.outputs['Color'], base.inputs['Base Color'])
    base.inputs['Roughness'].default_value = 0.55
    base.inputs['Metallic'].default_value = 0.2
    malha.materials.clear()
    malha.materials.append(mat)
    malha.polygons.foreach_set('material_index', np.zeros(len(malha.polygons), np.int32))


def encaixar(peca, item):
    """Tamanho do jogo, origem no ponto em que a mão segura."""
    aj = AJUSTES.get(item['id'], {})
    # o Blender usa z para cima; no jogo é y. "Frente" (+z do jogo) aqui é -y.
    for eixo, chave in (('X', 'rx'), ('Y', 'ry'), ('Z', 'rz')):
        girar(peca, aj.get(chave, 0), eixo)
    imagem = ler_imagem(item)
    semelhanca = None if aj.get('sem_silhueta') else como_na_imagem(peca, item, imagem)
    girar(peca, aj.get('virar', 0), 'Z')  # 180 se mesmo assim ficou de costas
    if not tem_textura(peca):
        pintar(peca, item, imagem)
    girar(peca, item['giro'], 'Z')
    lo, hi = caixa(peca)
    peca.data.transform(Matrix.Scale(item['comprimento'] * aj.get('escala', 1) / (hi.z - lo.z), 4))
    lo, hi = caixa(peca)
    alto = hi.z - lo.z
    meio = (lo + hi) / 2
    if item['categoria'] == 'escudo':
        origem = Vector((meio.x, hi.y, meio.z))  # as costas do escudo encostam no braço
    else:
        z = lo.z + alto * aj.get('punho', item['punho'])
        perto = [v.co for v in peca.data.vertices if abs(v.co.z - z) < alto * 0.05]
        if item['categoria'] == 'arco':
            perto = [p for p in perto if p.y < meio.y] or perto  # a madeira, não a corda
        perto = perto or [meio]
        # o cabo é a parte mais grossa da fatia: fitas e pingentes ao lado não contam
        e = 0 if item['giro'] in (90, -90) else 1  # eixo da espessura
        lados = [min(p[e] for p in perto), max(p[e] for p in perto)]
        centro, raio = sum(lados) / 2, (lados[1] - lados[0]) / 2
        cabo = sorted(p[1 - e] for p in perto if item['categoria'] == 'arco' or abs(p[e] - centro) >= raio * 0.6)
        origem = Vector((0, 0, z))
        origem[e], origem[1 - e] = centro, cabo[len(cabo) // 2]
    peca.data.transform(Matrix.Translation(-origem))
    if item['categoria'] == 'pendurado':
        girar(peca, 180, 'X')  # pende da mão: o corpo da peça vai para +y e o jogo vira para baixo
    return semelhanca


def texturas(peca):
    """1024 px na cor, 512 px no resto."""
    cor = set()
    for m in peca.data.materials:
        if not m or not m.use_nodes:
            continue
        for no in m.node_tree.nodes:
            if no.type == 'BSDF_PRINCIPLED' and no.inputs['Base Color'].links:
                fonte = no.inputs['Base Color'].links[0].from_node
                if fonte.type == 'TEX_IMAGE' and fonte.image:
                    cor.add(fonte.image.name)
    for img in bpy.data.images:
        limite = 1024 if img.name in cor or not cor else 512
        w, h = img.size
        if max(w, h) > limite:
            img.scale(max(1, w * limite // max(w, h)), max(1, h * limite // max(w, h)))


def previa(item, peca):
    """Foto de frente e de lado; a bolinha vermelha é onde a mão segura."""
    cena = bpy.context.scene
    cena.render.engine = 'CYCLES'
    cena.cycles.samples = 12
    cena.cycles.use_denoising = False
    cena.render.film_transparent = True
    cena.render.resolution_x, cena.render.resolution_y = 700, 700
    lado = peca.copy()
    lado.data = peca.data.copy()
    lo, hi = caixa(peca)
    largo = max(hi.x - lo.x, hi.y - lo.y) * 1.25
    lado.data.transform(Matrix.Rotation(math.radians(-90), 4, 'Z'))
    cena.collection.objects.link(lado)
    lado.location.x = largo
    raio = max((hi.z - lo.z) * 0.014, 0.004)
    vermelho = bpy.data.materials.new('punho')
    vermelho.use_nodes = True
    vermelho.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, 0, 0, 1)
    vermelho.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 3
    for x in (0, largo):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=raio, location=(x, -(hi.x - lo.x + hi.y - lo.y), 0))
        bpy.context.object.data.materials.append(vermelho)
    mundo = bpy.data.worlds.new('luz')
    cena.world = mundo
    mundo.use_nodes = True
    mundo.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.8, 0.85, 1)
    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN'))
    sol.data.energy = 3
    sol.rotation_euler = (math.radians(50), 0, math.radians(30))
    cena.collection.objects.link(sol)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(hi.z - lo.z, largo * 2) * 1.08
    cam.location = (largo / 2, -10, (lo.z + hi.z) / 2)
    cam.rotation_euler = (math.radians(90), 0, 0)
    cena.collection.objects.link(cam)
    cena.camera = cam
    cena.render.filepath = os.path.join(pasta('previas'), item['id'] + '.png')
    bpy.ops.render.render(write_still=True)


def refinar(item_id):
    item = ITENS[item_id]
    peca = abrir(item_id)
    antes = limpar(peca, AJUSTES.get(item_id, {}).get('triangulos', item['triangulos']))
    semelhanca = encaixar(peca, item)
    texturas(peca)
    bpy.ops.object.select_all(action='DESELECT')
    peca.select_set(True)
    destino = os.path.join(pasta('pronto'), item_id + '.glb')
    # sem Draco: o jogo não carrega o decodificador dele
    bpy.ops.export_scene.gltf(filepath=destino, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False,
                              export_image_format='WEBP', export_image_quality=88, export_draco_mesh_compression_enable=False)
    if os.path.isdir(JOGO):
        shutil.copy(destino, os.path.join(JOGO, item_id + '.glb'))
        try:
            from polir import polir
            polir(item_id)
        except ImportError:  # o Python do Blender não traz o Pillow
            print(f'-- falta polir: python polir.py {item_id}')
    previa(item, peca)
    print(f'OK {item_id}: {antes} -> {len(peca.data.polygons)} triângulos, {os.path.getsize(destino) // 1024} KB' + ('' if semelhanca is None else f', semelhança {semelhanca:.0%}' + ('  <- CONFERIR' if semelhanca < 0.75 else '')))


def main():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    tem = {f[:-4] for f in os.listdir(pasta('tripo')) if f.endswith('.glb')}
    ids = [i for i in ITENS if i in tem] if args == ['todos'] else args
    if not ids:
        sys.exit('Diga os ids dos itens ou "todos". Os GLB do Tripo ficam em tripo/<id>.glb')
    ruins = []
    for i in ids:
        try:
            if i not in ITENS:
                raise RuntimeError('id que não está em itens.json')
            refinar(i)
        except Exception as erro:  # um arquivo ruim não para os outros
            ruins.append(i)
            print(f'FALHOU {i}: {erro}')
    if ruins:
        sys.exit('Falharam: ' + ', '.join(ruins))


main()
