# Mesa Sombria em Rust

A referência desta etapa é a revisão 05812e6 da main. O notebook tem uma cópia independente no diretório MesaRust, na branch migracao-rust. A branch local checkpoint-notebook-05812e6 aponta para o estado anterior ao trabalho. Em outro PC, use a branch migracao-rust para continuar a partir deste checkpoint. A main permanece na versão anterior.

## Rodar a mesa

Com Node 24 ou 26, instale as dependências com `npm ci`. Use `npm run dev -- --host 127.0.0.1`. O repositório contém os fontes. O desenvolvimento tenta compilar o núcleo Rust automaticamente e pode usar TypeScript quando o Rust não estiver instalado. O build de produção e os testes exigem o alvo Rust wasm32-unknown-unknown. Para gerar o protótipo em outro PC, instale o gerador com `cargo install wasm-bindgen-cli --version 0.2.130 --locked` e rode `npm run build:gpu`. Acrescente `?motor=ts` para o caminho de compatibilidade. Os dois caminhos têm a nova regra de linha de visão.

A campanha continua no formato JSON versão 1. O armazenamento do navegador é separado por origem. Uma porta local nova não mostra automaticamente as campanhas do GitHub Pages. Os testes usam uma campanha em memória e uma simulação do armazenamento.

## Verificações

- `npm run build:rust` recompila o núcleo. Requer Rust estável com o alvo wasm32-unknown-unknown. Em uma instalação padrão, adicione o alvo com `rustup target add wasm32-unknown-unknown`. No notebook o script também reconhece a instalação isolada ao lado do projeto.
- `cargo test --locked --manifest-path rust/Cargo.toml` executa os testes nativos.
- `npm run test:rust` compara as implementações e exercita sessão, reconexão, permissões e salvamento em uma sala local usando BroadcastChannel.
- `npm run build` valida o TypeScript e gera a versão para o GitHub Pages. Use `npm run preview -- --host 127.0.0.1` e abra o prefixo `/mesa-ascii/`.
- `npm run build:gpu` recompila a demonstração independente de wgpu. O gerador wasm-bindgen-cli precisa corresponder à versão 0.2.130 do Cargo.lock. O teste gráfico fica em `/tests/gpu.html` no servidor de desenvolvimento. O protótipo usa malhas do jogo, um cenário reduzido e shaders WGSL próprios.

## O que foi medido

O endereço `/tests/visual.html?longo` executa três rodadas de 60 tempos de quadro por motor em cada cena. A resolução de comparação é 640 × 360. O teste usa a mesma instância de Three.js e o mesmo instante para os dois quadros de referência. Compara os canais RGB com tolerância de uma unidade em 255. Não compara o protótipo wgpu com o Three.js.

A rodada após a otimização das curvas de movimento na Intel UHD registrou os seguintes tempos de quadro no percentil 95.

| Cena | TypeScript | Rust/WASM | Pixels acima da tolerância |
|---|---:|---:|---:|
| Clareira à noite | 12,3 ms | 12,4 ms | 0,000% |
| Ponte sob chuva | 12,2 ms | 12,2 ms | 0,000% |
| Travessia do rio | 13,2 ms | 12,3 ms | 0,000% |
| Templo submerso | 18,2 ms | 18,1 ms | 0,000% |
| Combate | 12,3 ms | 12,3 ms | 0,000% |

Outra rodada com a mesa também aberta registrou 30,9 a 40,2 ms em TypeScript e 31,4 a 39,7 ms em Rust. A mediana do combate nessa rodada foi de 15,3 ms em TypeScript e 23,3 ms em Rust. As medições variaram com a carga. Ainda não há ganho consistente de desempenho demonstrado para a partida completa.

## Segunda etapa da migração

O núcleo agora ordena a iniciativa, avança a rodada, verifica a expiração de efeitos e calcula custos de ações, ataques e conjurações. Também calcula absorção por PV temporários, resistência, vulnerabilidade, imunidade e CD de concentração. Para cada magia, o Rust interpreta alcance, área, tempo, duração e progressão uma vez. A interface reutiliza o resultado enquanto a definição estiver carregada. A reserva de recursos prioriza o uso gratuito aplicável, o espaço normal e o espaço de pacto, nessa ordem. A aplicação dos efeitos específicos, a emissão de eventos e a atualização das fichas ainda usam TypeScript.

A fila de caminhos usa cinco faixas de custo e preserva o critério de desempate original. A comparação com TypeScript cobre custos e predecessores em 120 combinações de mapa, orçamento e diagonal, 60 cenários de visão, 81 combinações de turno, 3.888 áreas e a conjuração das 361 magias. Os testes de ações repetem os mesmos sorteios e comparam o estado e os eventos após cada ação. Para as quatro magias impedidas pela regra do domínio, verificam tanto o bloqueio quanto a conjuração com a restrição desativada.

### Medição de CPU em 15/12/2026

Execute `npm run bench:rust`. Para acrescentar o núcleo anterior, guarde o WASM daquela revisão antes de recompilar e rode `node tests/bench.mjs caminho/do/anterior.wasm`. O teste alterna a ordem, aquece os motores por duas rodadas e calcula a mediana de nove lotes. Tempos por chamada, incluindo a comunicação com o módulo, sem desenhar a cena.

| Cálculo | TypeScript | WASM de 7f83a17 | Novo WASM |
|---|---:|---:|---:|
| Alcance no mapa aberto de 80 × 80 | 46,66 ms | 80,31 ms | 5,07 ms |
| Alcance na clareira | 0,98 ms | 1,26 ms | 0,51 ms |
| Visão na clareira | 2,42 ms | 1,82 ms | 0,12 ms |
| Visão no templo | 1,27 ms | 1,06 ms | 0,93 ms |
| Luz na clareira | 0,49 ms | 0,46 ms | 0,08 ms |
| Análise dos alvos | 0,67 ms | 0,66 ms | 0,15 ms |
| Passagem de turno | 9,35 µs | — | 9,25 µs |
| Consulta às 361 magias já carregadas | 1,24 ms | — | 0,064 ms |

O ganho da consulta ao catálogo inclui o cache das definições. A medição exclui a interpretação inicial. O núcleo de produção passou de 186 kB para 271 kB, com 111 kB após gzip na nova versão.

O teste curto em `/tests/visual.html` na Intel UHD, em 640 × 360, registrou 0,000% de pixels acima da tolerância em cada uma das cinco cenas de referência. Com 18 amostras por motor e cena, a mediana da clareira à noite passou de 12,5 ms em TypeScript para 17,9 ms em Rust. Nas demais cenas a diferença entre medianas foi de até 0,1 ms. Repetir o teste longo antes de concluir se há regressão na clareira ou ganho de fluidez geral.

## Escopo e limites

O núcleo assume o cálculo de grade, trajetos, deslocamento, carga, saltos e ameaças do Mestre do Tabuleiro, visão, luz, dados, parte das decisões de combate, operações do editor, chat, decisões de sessão, validação estrutural dos saves e cálculos visuais. O teste de 55 ações verifica identificação, autorização básica e despacho. A lógica integral das 55 ações ainda depende de código TypeScript.

Ataques à distância com rolagem, incluindo arremessos e magias de ataque à distância, exigem que o atacante perceba o alvo. O sentido sísmico sozinho não basta. Paredes, vazio, árvores, ciprestes, pilares, torres e ruínas fecham a linha. Duas casas sólidas que se tocam na diagonal impedem a passagem entre elas. Uma criatura viva no interior de uma casa atravessada aplica desvantagem. Aliados e adversários contam. A regra geral de cancelamento por vantagem permanece. Efeitos de área sem rolagem de ataque continuam com as regras anteriores.

A partida ainda utiliza Three.js, WebGL 2, React, armazenamento do navegador e os transportes BroadcastChannel e PeerJS. O protótipo wgpu tem grade, iluminação, câmera, sombras projetadas e miniaturas estáticas. Ainda faltam a integração do renderizador completo, a paridade de materiais, efeitos e seleção, os demais redutores de regras, as migrações de dados em Rust e o teste de uma sala online entre dispositivos. A tela de inventário e uma sessão prolongada também precisam de comparação. As campanhas pessoais ficaram fora dos testes.
