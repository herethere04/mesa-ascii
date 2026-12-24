# Prompt para o GPT

Anexe (ou extraia no PC) o `itens-3d.zip` e cole o texto abaixo.

---

Use as imagens da pasta `imagens/` para fazer o modelo 3D de **todos os 55 itens** no **Tripo que está instalado neste PC (TripoSG)**, na **melhor qualidade que ele tiver**. Depois, **refine cada um no Blender** e me entregue os arquivos prontos para o jogo.

O Tripo é local: **não há limite de uso, crédito nem pressa**. Faça a lista inteira de uma vez, sem parar para pedir aprovação. Se uma peça não ficar boa, gere de novo quantas vezes precisar.

Antes de começar, leia `CONTEXTO.md` (o que é o jogo, o que já foi feito e o que o código espera) e `itens.json` (id, tamanho, onde a mão segura, limite de triângulos e uma nota por item). O nome do arquivo é sempre o `id`: não traduza nem renomeie.

## 1. Gerar no Tripo, na qualidade máxima
Ache a pasta do TripoSG neste PC e rode, com o Python dele (o que tem torch com CUDA):

`python gerar.py --tripo <pasta do TripoSG>`

O script já usa a qualidade máxima: 100 passos, guia 7, 2048 tokens (o tamanho com que o modelo foi treinado), grade final de 1024 células, **sem limite de faces** e 4 sementes por item, ficando com a que mais parece a imagem. Se a grade 1024 não couber na placa, ele desce sozinho para 512. Pode parar e rodar de novo: ele continua de onde estava.

Se o Tripo daqui for outra versão, ou usado por interface ou MCP, use os mesmos valores (ou o preset mais alto), sem reduzir faces, e salve cada peça em `tripo/<id>.glb`. Se ele gerar textura, use a maior resolução.

## 2. Conferir cada peça
Compare com a imagem: silhueta, guarda, pomo, enfeites, espessura. Refaça a peça quando a lâmina sair torta, ondulada ou grossa demais, quando faltar pedaço ou quando `gerar.py` marcar `CONFERIR`:

`python gerar.py --tripo <pasta> <id> --sementes 1,2,3,4,5,6,7,8`

- Peças muito finas (pique, azagaia, arco, rapieira) costumam ter semelhança mais baixa. Julgue pelos olhos.
- Se a haste de uma arma longa sair falhada, gere só a ponta (recorte a imagem) e faça a haste no Blender com um cilindro.

## 3. Refinar no Blender
Conserte à mão o que o Tripo errar: buracos, pedaços soltos, lâmina ondulada, fio sem corte, corda do arco, corrente do mangual. Siga a `nota` do item. Salve por cima de `tripo/<id>.glb` e rode:

`blender -b -P refinar.py -- todos` (Blender 4.2 ou mais novo; sem ele, `pip install bpy` e `python refinar.py todos`)

O script acha a frente pela silhueta, pinta a peça com a cor da imagem, reduz os triângulos até o limite do jogo, põe no tamanho certo, coloca a origem onde a mão segura e grava `pronto/<id>.glb` e `previas/<id>.png`.

## 4. Olhar as prévias
Abra todas as `previas/<id>.png`. São duas vistas da mesma peça, giradas 90° entre si: uma mostra a face larga, como na imagem, e a outra a espessura. Machados, arcos e martelos têm a face larga à direita, porque no jogo o fio aponta para a frente. A bolinha vermelha é o ponto da mão. Se algo estiver errado, corrija em `ajustes.json` e rode de novo só aquele id. Exemplo: `{ "dagger": { "virar": 180 }, "longbow": { "punho": 0.48 } }`.
- `virar`: 180 se ficou de costas;
- `punho`: altura da mão, de 0 (base) a 1 (ponta);
- `escala`: multiplica o tamanho; `triangulos`: troca o limite;
- `sem_silhueta`: `true` desliga a orientação automática; aí use `rx`, `ry` e `rz`, em graus.

## 5. Validar e entregar
Rode `node conferir.mjs` até dar `55 prontos, 0 com problema`. Entregue um `.zip` com `pronto/`, `previas/`, `ajustes.json` e `geracao.json`, e uma lista curta do que ficou duvidoso.

Se você não tiver acesso a este PC, ao Tripo ou ao Blender, **não invente modelos**: diga o que falta e me passe os comandos para eu rodar. O resto continua com você.
