# Backup do trabalho em andamento (não é para a main)

- A raiz deste commit é a pasta do projeto com as mudanças ainda não enviadas
  (sintonização só no descanso, base de impacto `rust/src/juice.rs` + `src/render/juice.ts`).
- `wt-*.patch`: o que cada agente fez na sua cópia, em relação a essa mesma base.
  Aplicar com `git apply --3way wip-backup/wt-<nome>.patch`.
  - pom: parallax (POM) em paredes e pisos
  - swipe: rastro do golpe de espada
  - earth: magia de terra (base para magias parecidas)
  - chest: abertura de baú
