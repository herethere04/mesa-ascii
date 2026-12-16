//! Magias que nascem do chão ("magia de terra com impacto"): rachadura que corre pelo chão até o
//! alvo, fileira de pilares do conjurador ao alvo, pilar sob o alvo, arremesso para cima com
//! atordoamento, poeira, pedras voando e entulho que fica no chão por alguns segundos. O crítico faz
//! o chão inteiro irromper.
//!
//! O mesmo efeito serve de base para outras magias parecidas: cada magia escolhe na `TABLE` uma
//! forma (`Style`: pilar, campo de espinhos, muralha, terremoto, coluna que desce do céu, chuva de
//! pedras/granizo), um material (`Look`: terra, gelo, magma, espinhos, fogo, raio, luz, lua...) e se
//! arremessa o alvo e se faz a fileira de pilares. As demais magias de dano usam a camada genérica de
//! `spellhit.rs` (impacto, marca no chão e crítico pelo elemento), que escreve no mesmo estado.
//!
//! Toda a linha do tempo vive aqui. O Three.js só copia o resultado de `earth_step`: matrizes e
//! cores das instâncias (pilares e pedras), progresso e cores das rachaduras, altura de cada alvo
//! arremessado, as explosões de partículas ativas (o movimento de cada partícula sai do shader), as
//! marcas no chão (rescaldo) e as colunas de luz.

use crate::board::{buffer, reserve};
use std::cell::RefCell;
use std::f64::consts::{PI, TAU};

/// Instâncias de pilar no máximo.
pub const MAX_SHARDS: usize = 140;
/// Pedras (voando ou paradas como entulho) no máximo.
pub const MAX_CHUNKS: usize = 90;
/// Faixas de rachadura no chão (o desenho tem uma malha por faixa).
pub const MAX_CRACKS: usize = 10;
/// Explosões de partículas ativas ao mesmo tempo.
pub const MAX_BURSTS: usize = 28;
/// Marcas no chão ao mesmo tempo.
pub const MAX_DECALS: usize = 28;
/// Colunas de luz ao mesmo tempo.
pub const MAX_BEAMS: usize = 6;
/// Pontos de cada rachadura.
pub const CRACK_POINTS: usize = 24;
/// Valores por instância: matriz 4×4, cor (3) e brilho (cor 3 + quanto do corpo brilha).
#[allow(dead_code)] // usado pela ponte em TS e pelos testes
pub const INSTANCE: usize = 23;
/// Valores fixos por rachadura (antes dos pontos novos).
#[allow(dead_code)] // usado pela ponte em TS e pelos testes
pub const CRACK: usize = 12;
/// Valores por explosão no resultado de `earth_step`.
#[allow(dead_code)] // usado pela ponte em TS e pelos testes
pub const BURST: usize = 17;
/// Valores por marca no chão no resultado de `earth_step`.
#[allow(dead_code)] // usado pela ponte em TS e pelos testes
pub const DECAL: usize = 15;
/// Valores por coluna de luz no resultado de `earth_step`.
#[allow(dead_code)] // usado pela ponte em TS e pelos testes
pub const BEAM: usize = 15;
/// Cabeçalho do resultado de `earth_step`.
pub const HEADER: usize = 10;

/// Atraso entre a conjuração e o início da rachadura (o conjurador canaliza antes).
const LEAD: f64 = 0.32;
const GRAVITY: f64 = 13.;
/// Entulho fica no chão por este tempo (s) antes de afundar.
const RUBBLE: f64 = 5.5;
/// A rachadura continua marcada no chão por este tempo depois do impacto.
const SCAR: f64 = 4.5;

/// Tipos de explosão de partículas (o shader de earthfx.ts usa os mesmos números).
pub(crate) const DUST: f64 = 0.;
pub(crate) const TRAIL: f64 = 1.;
pub(crate) const SPARKS: f64 = 2.;
pub(crate) const STARS: f64 = 3.;
/// Bola de fogo que incha e sobe.
pub(crate) const FIREBALL: f64 = 4.;
/// Brasas subindo devagar (rescaldo do fogo).
pub(crate) const EMBERS: f64 = 5.;
/// Arcos elétricos estalando em volta do ponto.
pub(crate) const ARCS: f64 = 6.;
/// Cortina de chamas ao longo de uma linha (até `to`).
pub(crate) const FLAMES: f64 = 7.;
/// Névoa baixa (frio, veneno, ácido).
pub(crate) const MIST: f64 = 8.;
/// Meteoro caindo do céu até `to` em `extra` segundos.
pub(crate) const METEOR: f64 = 9.;
/// Anel de poeira que corre pelo chão (onda de choque).
pub(crate) const RING: f64 = 10.;
/// Partículas subindo em espiral (luz, necrótico, psíquico).
pub(crate) const MOTES: f64 = 11.;
/// Anel brilhante de choque.
pub(crate) const SHOCK: f64 = 12.;

/// Elementos do dano (classe de cor do número na tela; ver ELEMENT_CLASS em earthfx.ts).
pub(crate) const E_FIRE: f64 = 1.;
pub(crate) const E_COLD: f64 = 2.;
pub(crate) const E_LIGHTNING: f64 = 3.;
pub(crate) const E_THUNDER: f64 = 4.;
pub(crate) const E_ACID: f64 = 5.;
pub(crate) const E_POISON: f64 = 6.;
pub(crate) const E_NECROTIC: f64 = 7.;
pub(crate) const E_RADIANT: f64 = 8.;
pub(crate) const E_FORCE: f64 = 9.;
pub(crate) const E_PSYCHIC: f64 = 10.;
pub(crate) const E_PHYSICAL: f64 = 11.;

/// Marcas no chão (o shader de earthfx.ts usa os mesmos números).
pub(crate) const D_SCORCH: f64 = 0.;
pub(crate) const D_FROST: f64 = 1.;
pub(crate) const D_ACID: f64 = 2.;
pub(crate) const D_SHOCK: f64 = 3.;
pub(crate) const D_BLIGHT: f64 = 4.;
pub(crate) const D_HOLY: f64 = 5.;
pub(crate) const D_RIPPLE: f64 = 6.;
pub(crate) const D_QUAKE: f64 = 7.;
pub(crate) const D_DIRT: f64 = 8.;
pub(crate) const D_CRATER: f64 = 9.;

/// Colunas de luz: chamas, relâmpago, luz.
pub(crate) const B_FIRE: f64 = 0.;
pub(crate) const B_BOLT: f64 = 1.;
pub(crate) const B_LIGHT: f64 = 2.;

#[derive(Clone, Copy, PartialEq, Debug)]
pub(crate) enum Style {
    /// Pilar sob cada alvo, com a fileira de pilares no caminho.
    Strike = 1,
    /// Campo de espinhos finos na área.
    Spikes = 2,
    /// Muralha de lajes ao longo da linha da magia.
    Wall = 3,
    /// Terremoto: rachaduras em estrela, pedras por toda a área e vários tremores.
    Quake = 4,
    /// Coluna que desce do céu (chamas, luar, relâmpago) e marca o chão.
    Column = 5,
    /// Chuva de granizo ou de meteoros na área, com crateras.
    Hail = 6,
}

/// Material do efeito. Cores lineares; acima de 1 acende o bloom.
#[derive(Clone, Copy, Debug)]
pub(crate) struct Look {
    /// Cor do pilar.
    pub(crate) stone: [f64; 3],
    /// Brilho na base do pilar logo depois de sair do chão.
    pub(crate) glow: [f64; 3],
    /// Fração do brilho que continua acesa enquanto o pilar existe (gelo e magma).
    pub(crate) ember: f64,
    /// Quanto do corpo brilha (0: só a base; 1: inteiro).
    pub(crate) body: f64,
    /// Espessura, altura e inclinação relativas dos pilares.
    pub(crate) slim: f64,
    pub(crate) tall: f64,
    pub(crate) lean: f64,
    pub(crate) rubble: [f64; 3],
    /// Brasa das pedras logo depois de lançadas (apaga em ~2 s).
    pub(crate) rubble_glow: [f64; 3],
    /// Fundo e veio brilhante da rachadura.
    pub(crate) crack: [f64; 3],
    pub(crate) vein: [f64; 3],
    /// Poeira: tom escuro e claro.
    pub(crate) dust: [f64; 3],
    pub(crate) dust_light: [f64; 3],
    pub(crate) spark: [f64; 3],
    /// Elemento do dano (cor do número na tela).
    pub(crate) element: f64,
    /// Marca que fica no chão: tipo, cor de fundo e brilho.
    pub(crate) mark: f64,
    pub(crate) mark_dark: [f64; 3],
    pub(crate) mark_glow: [f64; 3],
    /// Coluna do céu: miolo e borda.
    pub(crate) beam: [f64; 3],
    pub(crate) beam_edge: [f64; 3],
}

const EARTH: Look = Look {
    stone: [0.2, 0.14, 0.095],
    glow: [2.4, 0.82, 0.17],
    ember: 0.,
    body: 0.,
    slim: 1.,
    tall: 1.,
    lean: 1.,
    rubble: [0.15, 0.11, 0.08],
    rubble_glow: [0., 0., 0.],
    crack: [0.03, 0.022, 0.018],
    vein: [2.4, 0.7, 0.14],
    dust: [0.24, 0.2, 0.17],
    dust_light: [0.6, 0.54, 0.46],
    spark: [2.6, 0.8, 0.18],
    element: E_PHYSICAL,
    mark: D_CRATER,
    mark_dark: [0.045, 0.035, 0.028],
    mark_glow: [1.6, 0.5, 0.1],
    beam: [2.4, 0.82, 0.17],
    beam_edge: [1.2, 0.4, 0.08],
};

const ICE: Look = Look {
    stone: [0.42, 0.66, 0.92],
    glow: [0.35, 1.1, 1.9],
    ember: 0.3,
    body: 0.55,
    slim: 0.75,
    tall: 1.15,
    lean: 0.8,
    rubble: [0.5, 0.72, 0.95],
    rubble_glow: [0.12, 0.35, 0.6],
    crack: [0.3, 0.5, 0.65],
    vein: [0.6, 1.6, 2.6],
    dust: [0.3, 0.42, 0.55],
    dust_light: [0.6, 0.72, 0.86],
    spark: [1.3, 2.3, 3.],
    element: E_COLD,
    mark: D_FROST,
    mark_dark: [0.15, 0.21, 0.28],
    mark_glow: [0.5, 1.2, 2.],
    beam: [1.6, 2.4, 3.2],
    beam_edge: [0.4, 0.9, 2.],
};

const MAGMA: Look = Look {
    stone: [0.06, 0.042, 0.036],
    glow: [3., 0.85, 0.14],
    ember: 0.35,
    body: 0.22,
    slim: 1.1,
    tall: 0.95,
    lean: 1.,
    rubble: [0.07, 0.05, 0.04],
    rubble_glow: [1.8, 0.45, 0.07],
    crack: [0.035, 0.015, 0.01],
    vein: [3.2, 0.95, 0.16],
    dust: [0.1, 0.085, 0.075],
    dust_light: [0.3, 0.25, 0.21],
    spark: [3.2, 1.1, 0.22],
    element: E_FIRE,
    mark: D_SCORCH,
    mark_dark: [0.03, 0.022, 0.018],
    mark_glow: [3.2, 0.9, 0.15],
    beam: [3.6, 1.7, 0.45],
    beam_edge: [2.4, 0.5, 0.06],
};

const THORN: Look = Look {
    stone: [0.13, 0.095, 0.05],
    glow: [0.45, 1., 0.22],
    ember: 0.,
    body: 0.,
    slim: 0.5,
    tall: 1.05,
    lean: 1.5,
    rubble: [0.1, 0.08, 0.045],
    rubble_glow: [0., 0., 0.],
    crack: [0.04, 0.035, 0.02],
    vein: [0.5, 1.3, 0.3],
    dust: [0.17, 0.16, 0.1],
    dust_light: [0.4, 0.42, 0.28],
    spark: [0.8, 1.7, 0.4],
    element: E_PHYSICAL,
    mark: D_DIRT,
    mark_dark: [0.05, 0.045, 0.025],
    mark_glow: [0.4, 1., 0.2],
    beam: [0.8, 1.7, 0.4],
    beam_edge: [0.3, 0.8, 0.15],
};

/// Fogo comum (Raio de Fogo, Bola de Fogo, Coluna de Chamas): carvão e brasa.
const FIRE: Look = Look {
    stone: [0.05, 0.035, 0.03],
    rubble_glow: [0.9, 0.2, 0.03],
    glow: [2.2, 0.55, 0.08],
    ember: 0.12,
    body: 0.08,
    dust: [0.07, 0.06, 0.055],
    dust_light: [0.22, 0.18, 0.15],
    spark: [3.4, 1.4, 0.3],
    ..MAGMA
};

/// Relâmpago: marcas pretas com veio azul que pisca.
const STORM: Look = Look {
    stone: [0.12, 0.13, 0.17],
    glow: [1.4, 2., 3.4],
    ember: 0.1,
    body: 0.3,
    rubble: [0.12, 0.12, 0.14],
    rubble_glow: [0.8, 1.1, 2.],
    crack: [0.02, 0.02, 0.026],
    vein: [1.4, 2.1, 3.8],
    dust: [0.14, 0.14, 0.17],
    dust_light: [0.4, 0.42, 0.5],
    spark: [1.9, 2.5, 3.8],
    element: E_LIGHTNING,
    mark: D_SHOCK,
    mark_dark: [0.02, 0.02, 0.025],
    mark_glow: [1.2, 1.9, 4.],
    beam: [3.2, 3.6, 4.4],
    beam_edge: [0.8, 1.2, 3.4],
    ..EARTH
};

const ACID: Look = Look {
    rubble: [0.2, 0.32, 0.04],
    rubble_glow: [0.6, 1.4, 0.08],
    crack: [0.04, 0.06, 0.01],
    vein: [0.8, 2., 0.1],
    dust: [0.22, 0.32, 0.07],
    dust_light: [0.5, 0.66, 0.2],
    spark: [1.3, 2.6, 0.2],
    element: E_ACID,
    mark: D_ACID,
    mark_dark: [0.06, 0.1, 0.012],
    mark_glow: [0.7, 1.8, 0.1],
    beam: [1.3, 2.6, 0.2],
    beam_edge: [0.4, 1.2, 0.05],
    ..EARTH
};

const VENOM: Look = Look {
    rubble: [0.12, 0.2, 0.06],
    crack: [0.04, 0.05, 0.02],
    vein: [0.4, 1., 0.15],
    dust: [0.2, 0.3, 0.12],
    dust_light: [0.38, 0.55, 0.22],
    spark: [0.8, 1.6, 0.35],
    element: E_POISON,
    mark: D_BLIGHT,
    mark_dark: [0.05, 0.08, 0.025],
    mark_glow: [0.4, 1., 0.18],
    beam: [0.8, 1.6, 0.35],
    beam_edge: [0.3, 0.7, 0.1],
    ..EARTH
};

/// Necrótico; também os tentáculos negros de Evard.
const NECRO: Look = Look {
    stone: [0.06, 0.04, 0.075],
    glow: [0.8, 0.22, 1.5],
    ember: 0.15,
    body: 0.15,
    slim: 0.45,
    tall: 1.3,
    lean: 1.6,
    rubble: [0.06, 0.045, 0.07],
    crack: [0.025, 0.015, 0.03],
    vein: [0.9, 0.25, 1.7],
    dust: [0.07, 0.045, 0.09],
    dust_light: [0.2, 0.13, 0.26],
    spark: [1., 0.35, 1.8],
    element: E_NECROTIC,
    mark: D_BLIGHT,
    mark_dark: [0.03, 0.018, 0.04],
    mark_glow: [0.75, 0.2, 1.4],
    beam: [1., 0.35, 1.8],
    beam_edge: [0.4, 0.1, 0.8],
    ..EARTH
};

/// Radiante: coluna de luz dourada (Chama Sagrada, Onda Destrutiva).
const HOLY: Look = Look {
    stone: [0.75, 0.66, 0.45],
    glow: [3., 2.5, 1.1],
    ember: 0.25,
    body: 0.5,
    rubble: [0.5, 0.45, 0.35],
    rubble_glow: [1.6, 1.3, 0.5],
    crack: [0.1, 0.08, 0.05],
    vein: [3., 2.5, 1.2],
    dust: [0.55, 0.5, 0.38],
    dust_light: [0.95, 0.9, 0.75],
    spark: [3.2, 2.7, 1.4],
    element: E_RADIANT,
    mark: D_HOLY,
    mark_dark: [0.16, 0.13, 0.08],
    mark_glow: [2.8, 2.2, 0.9],
    beam: [3.8, 3.3, 2.1],
    beam_edge: [2.6, 1.8, 0.5],
    ..EARTH
};

/// Luar prateado (Raio Lunar).
const MOON: Look = Look {
    spark: [2.2, 2.6, 3.4],
    dust: [0.4, 0.45, 0.55],
    dust_light: [0.8, 0.86, 1.],
    vein: [1.6, 2., 3.],
    mark_dark: [0.1, 0.11, 0.14],
    mark_glow: [1.3, 1.7, 2.8],
    beam: [2.8, 3.2, 3.8],
    beam_edge: [0.9, 1.3, 2.8],
    ..HOLY
};

/// Energia (Mísseis Mágicos, Rajada Mística, Muralha de Energia).
const FORCE: Look = Look {
    stone: [0.22, 0.1, 0.4],
    glow: [0.9, 0.25, 1.6],
    ember: 0.25,
    body: 0.6,
    slim: 1.,
    tall: 1.,
    lean: 0.3,
    rubble: [0.2, 0.12, 0.3],
    rubble_glow: [1., 0.3, 1.8],
    crack: [0.04, 0.02, 0.06],
    vein: [1.6, 0.5, 2.8],
    dust: [0.22, 0.14, 0.3],
    dust_light: [0.5, 0.38, 0.68],
    spark: [2.3, 0.8, 3.4],
    element: E_FORCE,
    mark: D_RIPPLE,
    mark_dark: [0.06, 0.03, 0.09],
    mark_glow: [1.5, 0.45, 2.6],
    beam: [2.3, 0.8, 3.4],
    beam_edge: [1., 0.3, 1.8],
};

const MIND: Look = Look {
    spark: [3., 1.1, 2.3],
    vein: [2.6, 0.8, 1.9],
    dust: [0.3, 0.16, 0.26],
    dust_light: [0.7, 0.45, 0.62],
    element: E_PSYCHIC,
    mark_dark: [0.08, 0.035, 0.065],
    mark_glow: [2.4, 0.7, 1.7],
    beam: [3., 1.1, 2.3],
    beam_edge: [1.4, 0.4, 1.],
    ..FORCE
};

/// Trovão: onda de choque, chão rachado em anel.
const THUNDER: Look = Look {
    vein: [1.1, 1.2, 2.6],
    spark: [1.7, 1.6, 3.2],
    dust: [0.28, 0.26, 0.25],
    dust_light: [0.62, 0.58, 0.55],
    element: E_THUNDER,
    mark: D_QUAKE,
    mark_dark: [0.04, 0.036, 0.034],
    mark_glow: [0.9, 0.9, 2.2],
    beam: [1.7, 1.6, 3.2],
    beam_edge: [0.6, 0.6, 1.6],
    ..EARTH
};

/// Lâminas de aço (Barreira de Lâminas).
const STEEL: Look = Look {
    stone: [0.5, 0.52, 0.58],
    glow: [1.3, 1.4, 1.7],
    ember: 0.08,
    body: 0.,
    slim: 0.35,
    tall: 1.1,
    lean: 0.6,
    rubble: [0.35, 0.36, 0.4],
    spark: [2.6, 2.3, 1.8],
    ..EARTH
};

/// Cristal que estilhaça (Despedaçar).
const CRYSTAL: Look = Look {
    stone: [0.5, 0.4, 0.78],
    glow: [1.2, 0.8, 2.6],
    ember: 0.25,
    body: 0.5,
    slim: 0.7,
    tall: 0.9,
    lean: 1.2,
    rubble: [0.45, 0.38, 0.7],
    rubble_glow: [0.6, 0.4, 1.4],
    ..THUNDER
};

pub(crate) const LOOKS: [Look; 16] = [EARTH, ICE, MAGMA, THORN, FIRE, STORM, ACID, VENOM, NECRO, HOLY, MOON, FORCE, MIND, THUNDER, STEEL, CRYSTAL];
pub(crate) const L_EARTH: usize = 0;
pub(crate) const L_ICE: usize = 1;
pub(crate) const L_MAGMA: usize = 2;
pub(crate) const L_THORN: usize = 3;
pub(crate) const L_FIRE: usize = 4;
pub(crate) const L_STORM: usize = 5;
pub(crate) const L_ACID: usize = 6;
pub(crate) const L_VENOM: usize = 7;
pub(crate) const L_NECRO: usize = 8;
pub(crate) const L_HOLY: usize = 9;
pub(crate) const L_MOON: usize = 10;
pub(crate) const L_FORCE: usize = 11;
pub(crate) const L_MIND: usize = 12;
pub(crate) const L_THUNDER: usize = 13;
pub(crate) const L_STEEL: usize = 14;
pub(crate) const L_CRYSTAL: usize = 15;

/// Como uma magia usa o efeito.
#[derive(Clone, Copy, PartialEq, Debug)]
pub(crate) struct Preset {
    style: Style,
    look: usize,
    /// O pilar arremessa quem leva dano.
    launch: bool,
    /// Fileira de pilares do conjurador ao alvo.
    trail: bool,
    /// Tamanho próprio: comprimento da muralha (quadrados), raio da coluna sem área, escala do
    /// pilar ou dos espinhos, tamanho das pedras que caem.
    size: f64,
}

const fn p(style: Style, look: usize, launch: bool, trail: bool) -> Preset {
    Preset { style, look, launch, trail, size: 1. }
}

impl Preset {
    const fn size(self, size: f64) -> Preset {
        Preset { size, ..self }
    }
}

/// Quais magias usam o efeito, e com qual forma e material. Terra Erupcionante, Tremor de Terra e
/// Ossos da Terra entram assim que existirem no jogo. Muralhas: o comprimento real é limitado a 12
/// quadrados (18 m) para caber na tela.
const TABLE: &[(&str, Preset)] = &[
    ("erupting_earth", p(Style::Strike, L_EARTH, true, true)),
    ("bones_of_the_earth", p(Style::Strike, L_EARTH, true, true)),
    ("earth_tremor", p(Style::Strike, L_EARTH, true, false)),
    ("move_earth", p(Style::Strike, L_EARTH, false, true)),
    ("earthquake", p(Style::Quake, L_EARTH, true, true)),
    ("fire_storm", p(Style::Quake, L_MAGMA, false, false)),
    ("destructive_wave", p(Style::Quake, L_HOLY, true, false)),
    // muralhas ao longo da linha
    ("wall_of_stone", p(Style::Wall, L_EARTH, false, true).size(12.)),
    ("wall_of_ice", p(Style::Wall, L_ICE, false, true).size(12.)),
    ("wall_of_fire", p(Style::Wall, L_MAGMA, false, true).size(12.)),
    ("wall_of_thorns", p(Style::Wall, L_THORN, false, true).size(12.)),
    ("blade_barrier", p(Style::Wall, L_STEEL, false, true).size(12.)),
    ("wall_of_force", p(Style::Wall, L_FORCE, false, false).size(10.)),
    // espinhos, cristais e tentáculos que brotam na área
    ("spike_growth", p(Style::Spikes, L_THORN, false, false)),
    ("entangle", p(Style::Spikes, L_THORN, false, false)),
    ("hail_of_thorns", p(Style::Spikes, L_THORN, false, false).size(0.7)),
    ("evards_black_tentacles", p(Style::Spikes, L_NECRO, false, false).size(1.3)),
    ("shatter", p(Style::Spikes, L_CRYSTAL, false, false).size(0.9)),
    ("otilukes_freezing_sphere", p(Style::Spikes, L_ICE, false, false).size(1.4)),
    ("cone_of_cold", p(Style::Spikes, L_ICE, false, false).size(1.1)),
    // chicote e vinha: a rachadura corre até o alvo
    ("grasping_vine", p(Style::Strike, L_THORN, true, true)),
    ("thorn_whip", p(Style::Strike, L_THORN, false, true).size(0.6)),
    // colunas que descem do céu
    ("flame_strike", p(Style::Column, L_FIRE, false, false).size(1.6)),
    ("sacred_flame", p(Style::Column, L_HOLY, false, false).size(0.45)),
    ("moonbeam", p(Style::Column, L_MOON, false, false).size(0.85)),
    ("call_lightning", p(Style::Column, L_STORM, false, false).size(0.6)),
    // granizo e meteoros
    ("ice_storm", p(Style::Hail, L_ICE, false, false)),
    ("sleet_storm", p(Style::Hail, L_ICE, false, false).size(0.6)),
    ("meteor_swarm", p(Style::Hail, L_MAGMA, false, false).size(2.4)),
];

const fn p_generic() -> Preset {
    p(Style::Strike, L_EARTH, false, false)
}

pub(crate) fn preset(id: &str) -> Option<Preset> {
    TABLE.iter().find(|(k, _)| *k == id).map(|(_, p)| *p)
}

/// Intensidade pelo nível do espaço usado na conjuração (truque = 0).
pub(crate) fn power(level: f64) -> f64 {
    (0.85 + 0.07 * level.max(0.)).min(1.5)
}

pub(crate) fn scale(c: [f64; 3], k: f64) -> [f64; 3] {
    [c[0] * k, c[1] * k, c[2] * k]
}

pub(crate) struct Rng(pub(crate) u64);
impl Rng {
    pub(crate) fn next(&mut self) -> f64 {
        // xorshift64*
        let mut x = self.0;
        x ^= x >> 12;
        x ^= x << 25;
        x ^= x >> 27;
        self.0 = x;
        (x.wrapping_mul(0x2545_F491_4F6C_DD1D) >> 11) as f64 / (1u64 << 53) as f64
    }
    pub(crate) fn range(&mut self, a: f64, b: f64) -> f64 {
        a + (b - a) * self.next()
    }
}

#[derive(Clone, Copy)]
pub(crate) struct Shard {
    pub(crate) x: f64,
    pub(crate) z: f64,
    /// Direção (no chão) para onde a ponta se inclina.
    pub(crate) yaw: f64,
    pub(crate) tilt: f64,
    pub(crate) r: f64,
    pub(crate) h: f64,
    pub(crate) born: f64,
    pub(crate) rise: f64,
    pub(crate) hold: f64,
    pub(crate) sink: f64,
    pub(crate) look: usize,
    /// Variação de tom (-1..1) e força do brilho de impacto.
    pub(crate) tone: f64,
    pub(crate) heat: f64,
}

#[derive(Clone, Copy)]
pub(crate) struct Chunk {
    pub(crate) p: [f64; 3],
    pub(crate) v: [f64; 3],
    pub(crate) born: f64,
    pub(crate) size: f64,
    pub(crate) axis: [f64; 3],
    pub(crate) spin: f64,
    /// Tempo de voo até tocar o chão.
    pub(crate) land: f64,
    pub(crate) rest: f64,
    pub(crate) look: usize,
    pub(crate) tone: f64,
}

pub(crate) struct Crack {
    pub(crate) slot: usize,
    /// Por ponto: borda esquerda (x, z), borda direita (x, z) e distância ao longo da rachadura.
    pub(crate) pts: Vec<[f64; 5]>,
    pub(crate) born: f64,
    pub(crate) speed: f64,
    pub(crate) len: f64,
    /// Quando começa a apagar.
    pub(crate) fade: f64,
    /// Até quando o brilho do veio dura.
    pub(crate) glow: f64,
    pub(crate) look: usize,
    pub(crate) fresh: bool,
}

#[derive(Clone, Copy)]
pub(crate) struct Lift {
    pub(crate) handle: f64,
    pub(crate) born: f64,
    pub(crate) dur: f64,
    pub(crate) height: f64,
}

#[derive(Clone, Copy)]
pub(crate) struct Burst {
    pub(crate) kind: f64,
    pub(crate) p: [f64; 3],
    pub(crate) to: [f64; 2],
    pub(crate) born: f64,
    pub(crate) dur: f64,
    pub(crate) scale: f64,
    pub(crate) seed: f64,
    pub(crate) extra: f64,
    pub(crate) look: usize,
}

#[derive(Clone, Copy)]
pub(crate) struct Target {
    pub(crate) handle: f64,
    pub(crate) x: f64,
    pub(crate) z: f64,
    pub(crate) dir: [f64; 2],
    pub(crate) at: f64,
    pub(crate) power: f64,
    pub(crate) preset: Preset,
    /// Camada genérica (spellhit.rs): material do elemento e se o alvo estava numa área (o grosso
    /// do impacto já aconteceu no centro).
    pub(crate) generic: Option<(usize, bool)>,
}

/// Marca no chão que fica alguns segundos (queimado, geada, poça, raio...).
#[derive(Clone, Copy)]
pub(crate) struct Decal {
    pub(crate) x: f64,
    pub(crate) z: f64,
    pub(crate) r: f64,
    pub(crate) rot: f64,
    pub(crate) kind: f64,
    pub(crate) born: f64,
    /// Fica inteira até `born + life`, depois some em 1,2 s.
    pub(crate) life: f64,
    /// Brilho inicial (brasas, veio do raio) e quanto apaga por segundo.
    pub(crate) heat: f64,
    pub(crate) cool: f64,
    pub(crate) seed: f64,
    pub(crate) look: usize,
}

/// Coluna que desce do céu até o chão.
#[derive(Clone, Copy)]
pub(crate) struct Beam {
    pub(crate) x: f64,
    pub(crate) z: f64,
    pub(crate) r: f64,
    pub(crate) born: f64,
    /// Tempo para a frente da coluna chegar ao chão, tempo parada e tempo para sumir.
    pub(crate) fall: f64,
    pub(crate) hold: f64,
    pub(crate) fade: f64,
    pub(crate) kind: f64,
    pub(crate) seed: f64,
    pub(crate) look: usize,
}

pub(crate) struct Earth {
    pub(crate) shards: Vec<Shard>,
    pub(crate) chunks: Vec<Chunk>,
    pub(crate) cracks: Vec<Crack>,
    pub(crate) lifts: Vec<Lift>,
    pub(crate) bursts: Vec<Burst>,
    /// Tremores pontuais (instante, trauma).
    pub(crate) jolts: Vec<(f64, f64)>,
    /// Ronco contínuo enquanto a rachadura corre (início, fim, trauma por segundo).
    pub(crate) rumbles: Vec<(f64, f64, f64)>,
    pub(crate) targets: Vec<Target>,
    pub(crate) decals: Vec<Decal>,
    pub(crate) beams: Vec<Beam>,
    /// Clarões de tela agendados (instante, força).
    pub(crate) flashes: Vec<(f64, f64)>,
    pub(crate) last: f64,
    pub(crate) rng: Rng,
    /// Material do que está sendo criado agora.
    pub(crate) look: usize,
}

impl Earth {
    pub(crate) const fn new() -> Self {
        Earth {
            shards: Vec::new(),
            chunks: Vec::new(),
            cracks: Vec::new(),
            lifts: Vec::new(),
            bursts: Vec::new(),
            jolts: Vec::new(),
            rumbles: Vec::new(),
            targets: Vec::new(),
            decals: Vec::new(),
            beams: Vec::new(),
            flashes: Vec::new(),
            last: f64::NEG_INFINITY,
            rng: Rng(0x9E37_79B9_7F4A_7C15),
            look: L_EARTH,
        }
    }

    /// Novo pilar, com a forma ajustada ao material atual.
    pub(crate) fn shard(&mut self, mut s: Shard) {
        if self.shards.len() >= MAX_SHARDS {
            return;
        }
        let l = &LOOKS[self.look];
        s.h *= l.tall;
        s.r *= l.slim;
        s.tilt = (s.tilt * l.lean).min(1.2);
        s.look = self.look;
        s.tone = self.rng.range(-1., 1.);
        self.shards.push(s);
    }

    /// Pedra lançada de `p` com velocidade `v`; cai, fica como entulho e afunda.
    pub(crate) fn rock(&mut self, p: [f64; 3], v: [f64; 3], born: f64, size: f64, rest: f64) {
        if self.chunks.len() >= MAX_CHUNKS {
            // a mais antiga dá lugar à nova
            self.chunks.remove(0);
        }
        let floor = size * 0.45;
        let land = (v[1] + (v[1] * v[1] + 2. * GRAVITY * (p[1] - floor).max(0.)).sqrt()) / GRAVITY;
        let r = &mut self.rng;
        let (ax, ay, az) = (r.range(-1., 1.), r.range(-1., 1.), r.range(-1., 1.));
        let n = (ax * ax + ay * ay + az * az).sqrt().max(1e-6);
        let spin = r.range(6., 14.) * if r.next() < 0.5 { -1. } else { 1. };
        let tone = r.range(-1., 1.);
        self.chunks.push(Chunk {
            p,
            v,
            born,
            size,
            axis: [ax / n, ay / n, az / n],
            spin,
            land,
            rest,
            look: self.look,
            tone,
        });
    }

    pub(crate) fn burst(&mut self, kind: f64, p: [f64; 3], born: f64, dur: f64, scale: f64) -> &mut Burst {
        let seed = self.rng.next();
        self.bursts.push(Burst {
            kind,
            p,
            to: [p[0], p[2]],
            born,
            dur,
            scale,
            seed,
            extra: 0.,
            look: self.look,
        });
        self.bursts.last_mut().unwrap()
    }

    fn free_slot(&mut self) -> usize {
        for slot in 0..MAX_CRACKS {
            if !self.cracks.iter().any(|c| c.slot == slot) {
                return slot;
            }
        }
        // todas ocupadas: a mais antiga some
        self.cracks.remove(0).slot
    }

    /// Rachadura de `a` a `b`: devolve o instante em que chega ao fim.
    pub(crate) fn crack(&mut self, a: [f64; 2], b: [f64; 2], born: f64, width: f64, speed: f64, jag: f64) -> f64 {
        let (dx, dz) = (b[0] - a[0], b[1] - a[1]);
        let len = dx.hypot(dz).max(0.05);
        let (ux, uz) = (dx / len, dz / len);
        let (sx, sz) = (-uz, ux);
        let travel = (len / speed).clamp(0.08, 0.75);
        let mut pts = Vec::with_capacity(CRACK_POINTS);
        let mut off = 0.;
        for i in 0..CRACK_POINTS {
            let u = i as f64 / (CRACK_POINTS - 1) as f64;
            off = (off + self.rng.range(-jag, jag)) * 0.8;
            // presa nas pontas, zigue-zague no meio
            let o = off * (PI * u).sin().powf(0.5);
            let along = len * u;
            let (cx, cz) = (a[0] + ux * along + sx * o, a[1] + uz * along + sz * o);
            // fina no começo, larga perto do alvo, fecha na ponta
            let w = width * (0.35 + 0.65 * u) * (1. - u * u * u * 0.6) * self.rng.range(0.75, 1.25);
            pts.push([cx + sx * w, cz + sz * w, cx - sx * w, cz - sz * w, along]);
        }
        let slot = self.free_slot();
        self.cracks.push(Crack {
            slot,
            pts,
            born,
            speed: len / travel,
            len,
            fade: born + travel + SCAR,
            glow: born + travel + 0.7,
            look: self.look,
            fresh: true,
        });
        born + travel
    }

    /// Ponto da última rachadura a uma fração `u` do comprimento (linha central).
    fn along(&self, u: f64) -> [f64; 2] {
        let c = self.cracks.last().unwrap();
        let x = u.clamp(0., 1.) * (c.pts.len() - 1) as f64;
        let i = (x as usize).min(c.pts.len() - 2);
        let f = x - i as f64;
        let mid = |p: &[f64; 5]| [(p[0] + p[2]) / 2., (p[1] + p[3]) / 2.];
        let (p, q) = (mid(&c.pts[i]), mid(&c.pts[i + 1]));
        [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]
    }

    /// Rachadura do conjurador ao alvo com a fileira de pilares e a poeira atrás dela.
    fn line(&mut self, from: [f64; 2], to: [f64; 2], born: f64, p: f64, trail: bool) -> f64 {
        let (dx, dz) = (to[0] - from[0], to[1] - from[1]);
        let d = dx.hypot(dz).max(0.01);
        let (ux, uz) = (dx / d, dz / d);
        // começa um pouco à frente dos pés do conjurador
        let s0 = (0.4f64).min(d * 0.3);
        let a = [from[0] + ux * s0, from[1] + uz * s0];
        let hit = self.crack(a, to, born, 0.11 * p, 9., 0.07);
        let travel = hit - born;
        let len = d - s0;
        self.rumbles.push((born, hit, 0.75 * p));
        let b = self.burst(TRAIL, [a[0], 0.05, a[1]], born, travel + 1.1, p);
        b.to = to;
        b.extra = travel;
        if trail {
            let stations = ((len / 0.42) as usize).clamp(2, 12);
            for k in 0..stations {
                let u = (k as f64 + 0.6) / stations as f64 * 0.86;
                let c = self.along(u);
                for side in [-1., 1.] {
                    if self.rng.next() < 0.25 {
                        continue;
                    }
                    let gap = self.rng.range(0.06, 0.2) * side;
                    let h = (0.22 + 0.55 * u) * p * self.rng.range(0.75, 1.25);
                    let lean = (-uz * side).atan2(ux * side);
                    let shard = Shard {
                        x: c[0] - uz * gap,
                        z: c[1] + ux * gap,
                        yaw: lean + self.rng.range(-0.5, 0.5),
                        tilt: self.rng.range(0.15, 0.5),
                        r: h * self.rng.range(0.2, 0.3),
                        h,
                        born: born + travel * u + self.rng.range(0., 0.03),
                        rise: 0.08,
                        hold: 0.3 + 0.25 * u,
                        sink: 0.45,
                        look: 0,
                        tone: 0.,
                        heat: 0.7,
                    };
                    self.shard(shard);
                }
            }
        }
        hit
    }

    /// Pilar sob o alvo: um prisma grande no meio e lascas inclinadas para fora.
    pub(crate) fn pillar(&mut self, at: [f64; 2], t: f64, p: f64, dir: [f64; 2]) {
        let yaw = dir[0].atan2(dir[1]);
        self.shard(Shard {
            x: at[0],
            z: at[1],
            yaw,
            tilt: 0.12,
            r: 0.34 * p,
            h: 1.45 * p,
            born: t,
            rise: 0.07,
            hold: 0.5,
            sink: 0.45,
            look: 0,
            tone: 0.,
            heat: 1.,
        });
        let base = self.rng.range(0., TAU);
        for i in 0..8 {
            let ang = base + i as f64 * TAU / 8. + self.rng.range(-0.25, 0.25);
            let rad = self.rng.range(0.2, 0.5) * p;
            let h = self.rng.range(0.6, 1.1) * p;
            let shard = Shard {
                x: at[0] + ang.sin() * rad,
                z: at[1] + ang.cos() * rad,
                yaw: ang,
                tilt: self.rng.range(0.35, 0.75),
                r: h * self.rng.range(0.22, 0.3),
                h,
                born: t + i as f64 * 0.012,
                rise: 0.075,
                hold: 0.45 + self.rng.range(0., 0.15),
                sink: 0.45,
                look: 0,
                tone: 0.,
                heat: 1.,
            };
            self.shard(shard);
        }
        // o pilar se desfaz em pedras
        let crumble = t + 0.55;
        for _ in 0..4 {
            let a = self.rng.range(0., TAU);
            let s = self.rng.range(0.5, 1.4);
            let v = [a.sin() * s, self.rng.range(0.8, 2.), a.cos() * s];
            let size = self.rng.range(0.07, 0.13) * p;
            let rest = RUBBLE + self.rng.range(0., 1.5);
            let y = self.rng.range(0.3, 0.8) * p;
            self.rock([at[0], y, at[1]], v, crumble, size, rest);
        }
    }

    /// Impacto no ponto: poeira, faíscas, pedras voando e rachaduras curtas em volta.
    pub(crate) fn impact(&mut self, at: [f64; 2], t: f64, p: f64, rocks: usize, branches: usize) {
        self.burst(DUST, [at[0], 0.05, at[1]], t, 1.9, p);
        self.burst(SPARKS, [at[0], 0.15, at[1]], t, 0.7, p);
        self.jolts.push((t, 0.28 * p));
        for _ in 0..rocks {
            let a = self.rng.range(0., TAU);
            let s = self.rng.range(1.2, 3.4) * p;
            let v = [a.sin() * s, self.rng.range(2.2, 5.) * p, a.cos() * s];
            let size = self.rng.range(0.05, 0.13) * p;
            let rest = RUBBLE + self.rng.range(0., 2.);
            self.rock([at[0], 0.2, at[1]], v, t, size, rest);
        }
        let base = self.rng.range(0., TAU);
        for i in 0..branches {
            let a = base + i as f64 * TAU / branches as f64 + self.rng.range(-0.4, 0.4);
            let l = self.rng.range(0.5, 1.1) * p;
            let end = [at[0] + a.sin() * l, at[1] + a.cos() * l];
            self.crack(at, end, t, 0.06 * p, 7., 0.05);
        }
    }

    /// Espinhos finos espalhados num disco, subindo em onda a partir do centro.
    pub(crate) fn field(&mut self, at: [f64; 2], radius: f64, t: f64, p: f64, count: usize, size: f64) {
        for _ in 0..count {
            let a = self.rng.range(0., TAU);
            let d = radius * self.rng.next().sqrt();
            let h = self.rng.range(0.25, 0.6) * p * size;
            let shard = Shard {
                x: at[0] + a.sin() * d,
                z: at[1] + a.cos() * d,
                yaw: self.rng.range(0., TAU),
                tilt: self.rng.range(0.05, 0.4),
                r: h * self.rng.range(0.16, 0.24),
                h,
                born: t + d / 6. + self.rng.range(0., 0.05),
                rise: 0.1,
                hold: 2.2 + self.rng.range(0., 0.5),
                sink: 0.6,
                look: 0,
                tone: 0.,
                heat: 0.6,
            };
            self.shard(shard);
        }
    }

    /// Marca no chão (rescaldo) com o material atual.
    #[allow(clippy::too_many_arguments)]
    pub(crate) fn decal(&mut self, kind: f64, at: [f64; 2], r: f64, born: f64, life: f64, heat: f64, cool: f64) {
        if self.decals.len() >= MAX_DECALS {
            self.decals.remove(0);
        }
        let rot = self.rng.range(0., TAU);
        let seed = self.rng.range(0., 100.);
        let look = self.look;
        self.decals.push(Decal { x: at[0], z: at[1], r, rot, kind, born, life, heat, cool, seed, look });
    }

    /// A marca típica do material atual.
    pub(crate) fn mark(&mut self, at: [f64; 2], r: f64, born: f64, life: f64) {
        let kind = LOOKS[self.look].mark;
        // brasas e veios apagam devagar; o raio pisca e some rápido
        let (heat, cool) = match kind as u32 {
            0 => (1.1, 0.55),
            3 => (1.4, 1.6),
            5 | 6 => (1., 0.6),
            1 | 2 => (0.9, 0.25),
            _ => (0.8, 0.8),
        };
        self.decal(kind, at, r, born, life, heat, cool);
    }

    /// Coluna do céu: cai em `fall` s, fica `hold` s e some em `fade` s. Devolve quando toca o chão.
    pub(crate) fn beam(&mut self, at: [f64; 2], r: f64, born: f64, fall: f64, hold: f64, kind: f64) -> f64 {
        if self.beams.len() >= MAX_BEAMS {
            self.beams.remove(0);
        }
        let seed = self.rng.range(0., 100.);
        let look = self.look;
        self.beams.push(Beam { x: at[0], z: at[1], r, born, fall, hold, fade: 0.35, kind, seed, look });
        born + fall
    }

    /// Muralha: lajes ao longo de uma linha de `len` quadrados, nascendo do centro para as pontas.
    fn wall(&mut self, at: [f64; 2], along: [f64; 2], len: f64, t: f64, p: f64) {
        let flames = self.look == L_MAGMA || self.look == L_FIRE;
        let half = (len / 2.).max(0.6);
        let count = ((len / 0.46) as i32).clamp(3, 30);
        let mid = (count - 1) as f64 / 2.;
        for k in 0..count {
            let o = (k as f64 - mid) / mid.max(1.) * half;
            // fogo: lajes baixas de rocha em brasa, as chamas sobem por cima
            let h = self.rng.range(1.4, 1.9) * p * if flames { 0.42 } else { 1. };
            let shard = Shard {
                x: at[0] + along[0] * o + along[1] * self.rng.range(-0.08, 0.08),
                z: at[1] + along[1] * o - along[0] * self.rng.range(-0.08, 0.08),
                yaw: self.rng.range(0., TAU),
                tilt: self.rng.range(0., 0.1),
                r: 0.3,
                h,
                born: t + o.abs() * 0.045,
                rise: 0.12,
                hold: 2.6,
                sink: 0.7,
                look: 0,
                tone: 0.,
                heat: if flames { 0.3 } else { 0.8 },
            };
            self.shard(shard);
        }
        // poeira e marca ao longo de toda a muralha
        let a = [at[0] - along[0] * half, at[1] - along[1] * half];
        let b = [at[0] + along[0] * half, at[1] + along[1] * half];
        let tr = self.burst(TRAIL, [a[0], 0.05, a[1]], t, 1.6, p);
        tr.to = b;
        tr.extra = half * 0.045 * 2.;
        if flames {
            // cortina de chamas em pedaços de ~3 quadrados (cada explosão tem as mesmas partículas)
            let parts = ((len / 3.).ceil() as usize).clamp(1, 4);
            for k in 0..parts {
                let (u0, u1) = (k as f64 / parts as f64, (k + 1) as f64 / parts as f64);
                let p0 = [a[0] + (b[0] - a[0]) * u0, a[1] + (b[1] - a[1]) * u0];
                let p1 = [a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1];
                let f = self.burst(FLAMES, [p0[0], 0.1, p0[1]], t + 0.05, 3.2, p);
                f.to = p1;
            }
        }
        let n = ((len / 1.6) as usize).clamp(1, 8);
        for k in 0..n {
            let u = (k as f64 + 0.5) / n as f64;
            let c = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
            let born = t + (u - 0.5).abs() * len * 0.045;
            self.mark(c, 0.95, born, 4.);
        }
    }

    /// Onde a muralha fica: a linha que passa pelos alvos (dois ou mais), ou atravessada na frente
    /// do conjurador. Devolve centro, direção e comprimento.
    fn wall_line(from: [f64; 2], aim: [f64; 2], targets: &[[f64; 3]], len: f64) -> ([f64; 2], [f64; 2], f64) {
        let mut best = (0., 0, 0);
        for i in 0..targets.len() {
            for j in i + 1..targets.len() {
                let d = (targets[i][0] - targets[j][0]).hypot(targets[i][1] - targets[j][1]);
                if d > best.0 {
                    best = (d, i, j);
                }
            }
        }
        if best.0 > 0.5 {
            let (a, b) = (targets[best.1], targets[best.2]);
            let dir = [(b[0] - a[0]) / best.0, (b[1] - a[1]) / best.0];
            return ([(a[0] + b[0]) / 2., (a[1] + b[1]) / 2.], dir, len.max(best.0 + 1.5));
        }
        let (dx, dz) = (aim[0] - from[0], aim[1] - from[1]);
        let d = dx.hypot(dz);
        let fwd = if d < 1e-3 { [0., 1.] } else { [dx / d, dz / d] };
        (aim, [-fwd[1], fwd[0]], len)
    }

    /// Coluna do céu num ponto: a coluna, o impacto do material e a marca no chão.
    fn column(&mut self, at: [f64; 2], r: f64, t: f64, p: f64) -> f64 {
        let look = self.look;
        let (kind, fall, hold) = match look {
            L_STORM => (B_BOLT, 0.06, 0.4),
            L_MOON => (B_LIGHT, 0.22, 1.3),
            L_HOLY => (B_LIGHT, 0.14, 0.45),
            _ => (B_FIRE, 0.2, 0.75),
        };
        // a coluna é mais fina que a área: o resto é a onda e a marca no chão
        let hit = self.beam(at, (r * 0.6).max(0.3), t, fall, hold, kind);
        let l = LOOKS[look];
        let k = p * (0.7 + r * 0.45);
        self.burst(SHOCK, [at[0], 0.06, at[1]], hit, 0.6, k);
        self.burst(RING, [at[0], 0.04, at[1]], hit, 0.9, k);
        match look {
            L_STORM => {
                self.burst(ARCS, [at[0], 0.4, at[1]], hit, 0.9, k);
                self.burst(SPARKS, [at[0], 0.15, at[1]], hit, 0.7, k);
                // trovoada: três estalos
                for i in 0..3 {
                    self.flashes.push((hit + i as f64 * 0.13, 0.45 / (i + 1) as f64));
                }
                let base = self.rng.range(0., TAU);
                for i in 0..5 {
                    let a = base + i as f64 * TAU / 5. + self.rng.range(-0.3, 0.3);
                    let len = self.rng.range(0.7, 1.4) * k;
                    self.crack(at, [at[0] + a.sin() * len, at[1] + a.cos() * len], hit, 0.05, 14., 0.08);
                }
            }
            L_MOON | L_HOLY => {
                self.burst(MOTES, [at[0], 0.05, at[1]], hit, hold + 0.8, k);
                self.burst(SPARKS, [at[0], 0.15, at[1]], hit, 0.7, k);
                self.flashes.push((hit, 0.18));
            }
            _ => {
                self.burst(FIREBALL, [at[0], 0.3, at[1]], hit, 1., k);
                self.burst(EMBERS, [at[0], 0.05, at[1]], hit + 0.2, 3.2, k);
                self.burst(DUST, [at[0], 0.05, at[1]], hit + 0.15, 2.2, k);
                self.flashes.push((hit, 0.25));
            }
        }
        let _ = l;
        self.jolts.push((hit, 0.22 * k.min(1.6)));
        self.mark(at, (r * 1.15).max(0.55), hit, 5.5);
        hit
    }

    /// Granizo ou meteoros caindo na área: cada pedra cai do céu, quica e vira entulho; cratera e
    /// poeira onde cai.
    fn hail(&mut self, at: [f64; 2], radius: f64, t: f64, p: f64, size: f64) -> f64 {
        let meteor = size > 1.5;
        let count = if meteor { 4 } else { (16. * size.max(0.5)) as usize };
        let mut last = t;
        for k in 0..count {
            let a = self.rng.range(0., TAU);
            let d = radius * self.rng.next().sqrt() * if meteor { 0.7 } else { 1. };
            let land_at = [at[0] + a.sin() * d, at[1] + a.cos() * d];
            let land = t + 0.3 + k as f64 * if meteor { 0.22 } else { 0.05 } + self.rng.range(0., 0.04);
            let fall = if meteor { 0.55 } else { 0.42 };
            let y0 = if meteor { 9. } else { 6.5 };
            let rs = if meteor { self.rng.range(0.28, 0.36) } else { self.rng.range(0.07, 0.14) * size.max(0.6) } * p;
            // de onde sai para cair em `land_at` exatamente em `fall` segundos
            let drift = if meteor { [-2.2, -1.] } else { [self.rng.range(-0.4, 0.4), self.rng.range(-0.4, 0.4)] };
            let floor = rs * 0.45;
            let vy = (floor - y0 + 0.5 * GRAVITY * fall * fall) / fall;
            let start = [land_at[0] - drift[0] * fall, y0, land_at[1] - drift[1] * fall];
            let rest = RUBBLE * 0.6 + self.rng.range(0., 1.);
            self.rock(start, [drift[0], vy, drift[1]], land - fall, rs, rest);
            if meteor {
                let m = self.burst(METEOR, start, land - fall, fall + 0.05, 1.4 * p);
                m.to = land_at;
                m.extra = fall;
                self.burst(FIREBALL, [land_at[0], 0.3, land_at[1]], land, 1.1, 1.5 * p);
                self.burst(EMBERS, [land_at[0], 0.05, land_at[1]], land + 0.1, 3., 1.3 * p);
                self.burst(RING, [land_at[0], 0.04, land_at[1]], land, 0.9, 1.4 * p);
                self.decal(D_CRATER, land_at, 1.3 * p, land, 6., 1.3, 0.4);
                self.mark(land_at, 1.7 * p, land, 6.);
                self.jolts.push((land, 0.32));
                self.flashes.push((land, 0.2));
            } else {
                if k % 3 == 0 {
                    self.burst(MIST, [land_at[0], 0.04, land_at[1]], land, 1.6, 0.6 * p);
                }
                self.decal(D_CRATER, land_at, 0.22 + rs, land, 4.5, 0.3, 0.5);
                self.jolts.push((land, 0.04));
            }
            last = last.max(land);
        }
        if !meteor {
            self.mark(at, radius.min(3.5), t + 0.4, 6.);
            self.rumbles.push((t + 0.3, last, 0.5));
        }
        last
    }

    /// Espinhos num cone a partir do conjurador (Cone de Frio).
    #[allow(clippy::too_many_arguments)]
    fn cone_field(&mut self, from: [f64; 2], dir: [f64; 2], len: f64, t: f64, p: f64, count: usize, size: f64) {
        for _ in 0..count {
            let u = self.rng.next().sqrt();
            let d = 0.6 + len * u;
            let a = dir[0].atan2(dir[1]) + self.rng.range(-0.46, 0.46);
            let h = self.rng.range(0.3, 0.7) * p * size * (1.1 - 0.4 * u);
            let shard = Shard {
                x: from[0] + a.sin() * d,
                z: from[1] + a.cos() * d,
                yaw: a + self.rng.range(-0.4, 0.4),
                tilt: self.rng.range(0.2, 0.6),
                r: h * self.rng.range(0.18, 0.26),
                h,
                born: t + d / 12.,
                rise: 0.08,
                hold: 2.2 + self.rng.range(0., 0.5),
                sink: 0.6,
                look: 0,
                tone: 0.,
                heat: 0.9,
            };
            self.shard(shard);
        }
        let n = ((len / 1.8) as usize).clamp(1, 5);
        for k in 0..n {
            let u = (k as f64 + 0.7) / n as f64;
            let c = [from[0] + dir[0] * len * u, from[1] + dir[1] * len * u];
            self.mark(c, 0.6 + len * u * 0.35, t + len * u / 12., 6.);
            self.burst(MIST, [c[0], 0.04, c[1]], t + len * u / 12., 2.2, 0.8 + u);
        }
    }

    /// Crítico: o chão irrompe em volta do alvo no material da magia.
    pub(crate) fn erupt(&mut self, at: [f64; 2], born: f64, dir: [f64; 2], k: f64) {
        // materiais que já brilham no corpo (gelo, luz, energia) acendem menos para não estourar em branco
        let heat = if LOOKS[self.look].body > 0.3 { 0.8 } else { 1.7 };
        let base = self.rng.range(0., TAU);
        for i in 0..12 {
            let a = base + i as f64 * TAU / 12. + self.rng.range(-0.2, 0.2);
            let rad = self.rng.range(0.45, 1.35);
            let h = self.rng.range(0.9, 1.8) * (1.25 - rad * 0.3) * k;
            let shard = Shard {
                x: at[0] + a.sin() * rad,
                z: at[1] + a.cos() * rad,
                yaw: a,
                tilt: self.rng.range(0.3, 0.8),
                r: h * self.rng.range(0.22, 0.3),
                h,
                born: born + rad * 0.05,
                rise: 0.07,
                hold: 0.7 + self.rng.range(0., 0.2),
                sink: 0.5,
                look: 0,
                tone: 0.,
                heat,
            };
            self.shard(shard);
        }
        self.burst(DUST, [at[0], 0.05, at[1]], born, 2.2, 1.8);
        self.burst(SPARKS, [at[0], 0.2, at[1]], born, 0.8, 1.7);
        self.jolts.push((born, 0.3));
        let back = (-dir[0]).atan2(-dir[1]);
        for i in 0..4 {
            let a = back + (i as f64 - 1.5) * 0.9 + self.rng.range(-0.2, 0.2);
            let l = self.rng.range(1.2, 2.);
            self.crack(at, [at[0] + a.sin() * l, at[1] + a.cos() * l], born, 0.1, 9., 0.07);
        }
    }

    fn cast(&mut self, pr: Preset, now: f64, level: f64, from: [f64; 2], area: Option<([f64; 2], f64, f64)>, targets: &[[f64; 3]]) -> (f64, Option<[f64; 2]>) {
        let p = power(level);
        let start = now + LEAD;
        self.look = pr.look;
        let aim = area.map(|a| a.0).or(targets.first().map(|t| [t[0], t[1]]));
        let Some(aim) = aim else {
            // sem alvo nem área: só um tremor em volta do conjurador
            self.impact(from, start, p * 0.7, 3, 3);
            return (LEAD + 0.1, None);
        };
        let dir = |to: [f64; 2]| {
            let (dx, dz) = (to[0] - from[0], to[1] - from[1]);
            let d = dx.hypot(dz);
            if d < 1e-3 { [0., 1.] } else { [dx / d, dz / d] }
        };
        let mut impact: f64 = start + 0.2;
        let mark = |s: &mut Self, t: &[f64; 3], at: f64, p: f64| {
            s.targets.push(Target { handle: t[2], x: t[0], z: t[1], dir: dir([t[0], t[1]]), at, power: p, preset: pr, generic: None });
        };
        match pr.style {
            Style::Strike => {
                let list: Vec<[f64; 3]> = if targets.is_empty() { vec![[aim[0], aim[1], -1.]] } else { targets.to_vec() };
                let k = p * pr.size;
                for (i, t) in list.iter().take(4).enumerate() {
                    let to = [t[0], t[1]];
                    let hit = self.line(from, to, start + i as f64 * 0.07, k, pr.trail);
                    self.pillar(to, hit, k, dir(to));
                    self.impact(to, hit, k, (7. * k) as usize, 3);
                    self.mark(to, 0.7 * k, hit, 5.);
                    mark(self, t, hit, p);
                    impact = impact.max(hit);
                }
            }
            Style::Column => {
                // com área (Coluna de Chamas, Convocar Relâmpagos): uma coluna do tamanho da área;
                // sem área (Raio Lunar, Chama Sagrada): uma coluna em cada alvo
                let spots: Vec<([f64; 2], f64)> = match area {
                    Some((c, r, _)) => vec![(c, r.min(3.))],
                    None if targets.is_empty() => vec![(aim, pr.size)],
                    None => targets.iter().take(4).map(|t| ([t[0], t[1]], pr.size)).collect(),
                };
                let mut hits = Vec::new();
                for (i, (c, r)) in spots.iter().enumerate() {
                    let hit = self.column(*c, *r, start + 0.1 + i as f64 * 0.1, p);
                    hits.push((*c, hit));
                    impact = impact.max(hit);
                }
                for t in targets.iter().take(8) {
                    let to = [t[0], t[1]];
                    let (c, hit) = hits.iter().min_by(|a, b| {
                        let da = (a.0[0] - to[0]).hypot(a.0[1] - to[1]);
                        let db = (b.0[0] - to[0]).hypot(b.0[1] - to[1]);
                        da.total_cmp(&db)
                    }).copied().unwrap();
                    let at = hit + (to[0] - c[0]).hypot(to[1] - c[1]) / 10.;
                    mark(self, t, at, p);
                    impact = impact.max(at);
                }
            }
            Style::Hail => {
                let radius = area.map_or(2., |a| a.1.min(4.5));
                let last = self.hail(aim, radius, start, p, pr.size);
                // o dano chega com a primeira leva
                let hit = (start + 0.55).min(last);
                for t in targets.iter().take(8) {
                    mark(self, t, hit, p);
                }
                impact = impact.max(hit);
            }
            Style::Spikes | Style::Quake | Style::Wall => {
                let quake = pr.style == Style::Quake;
                let cone = area.is_some_and(|a| a.2 == 3.);
                let radius = area.map_or(1.5, |a| a.1);
                let hit = if cone || (quake && area.is_some_and(|a| (a.0[0] - from[0]).hypot(a.0[1] - from[1]) < 0.3)) {
                    // cone e terremoto a partir do conjurador: sem rachadura até o ponto
                    start + 0.12
                } else {
                    self.line(from, aim, start, p, pr.trail)
                };
                impact = impact.max(hit);
                match pr.style {
                    Style::Spikes if cone => {
                        self.cone_field(from, dir(aim), radius.min(8.), hit, p, 34, pr.size);
                    }
                    Style::Spikes => {
                        let r = radius.min(3.5);
                        self.field(aim, r, hit, p, 26, pr.size);
                        self.impact(aim, hit, p * 0.8, 4, 4);
                        self.mark(aim, (r * 0.9).max(0.7), hit, 6.);
                        if self.look == L_CRYSTAL {
                            self.burst(SHOCK, [aim[0], 0.08, aim[1]], hit, 0.6, 1.2 * p);
                            self.burst(RING, [aim[0], 0.04, aim[1]], hit, 0.8, 1.2 * p);
                        }
                        if self.look == L_ICE {
                            self.burst(MIST, [aim[0], 0.04, aim[1]], hit, 2.6, r * 0.8);
                        }
                    }
                    Style::Wall => {
                        let (c, along, len) = Self::wall_line(from, aim, targets, pr.size);
                        self.wall(c, along, len.min(16.), hit, p);
                        self.impact(c, hit, p, 6, 2);
                    }
                    _ => {
                        let reach = radius.min(5.);
                        let base = self.rng.range(0., TAU);
                        for i in 0..6 {
                            let a = base + i as f64 * TAU / 6. + self.rng.range(-0.3, 0.3);
                            let l = reach * self.rng.range(0.6, 1.);
                            self.crack(aim, [aim[0] + a.sin() * l, aim[1] + a.cos() * l], hit, 0.14 * p, 10., 0.09);
                        }
                        self.field(aim, reach.min(4.5), hit, p, 22, 1.6);
                        self.impact(aim, hit, p * 1.3, 10, 0);
                        self.burst(RING, [aim[0], 0.04, aim[1]], hit, 1.1, reach * 0.6);
                        self.mark(aim, reach.min(3.5), hit, 7.);
                        self.rumbles.push((hit, hit + 1.3, 1.1));
                        for k in 1..4 {
                            self.jolts.push((hit + k as f64 * 0.35, 0.3 / k as f64));
                        }
                    }
                }
                // cada alvo atingido ganha seu pilar, na ordem da onda que sai do centro
                for t in targets.iter().take(6) {
                    let to = [t[0], t[1]];
                    let at = hit + (to[0] - aim[0]).hypot(to[1] - aim[1]) / 8.;
                    if pr.style != Style::Wall || pr.look != L_FORCE {
                        let size = if quake { 1. } else { 0.8 };
                        self.pillar(to, at, p * size, dir(to));
                    }
                    self.burst(DUST, [to[0], 0.05, to[1]], at, 1.4, p * 0.7);
                    mark(self, t, at, p);
                    impact = impact.max(at);
                }
            }
        }
        (impact - now, Some(aim))
    }

    /// O golpe acertou um alvo desta magia: arremesso (se o preset arremessa), aterrissagem com
    /// atordoamento e, no crítico, o chão inteiro irrompe. Devolve o elemento do dano (0: o código
    /// não é de nenhum alvo recente).
    pub(crate) fn strike(&mut self, handle: f64, now: f64, height: f64, amount: f64, critical: bool) -> f64 {
        self.targets.retain(|t| now <= t.at + 5.);
        let Some(i) = self.targets.iter().rposition(|t| t.handle == handle && now >= t.at - 1.5) else {
            return 0.;
        };
        // cada alvo vale para um golpe (um ataque comum logo depois não herda o elemento)
        let t = self.targets.remove(i);
        if let Some((look, in_area)) = t.generic {
            crate::spellhit::strike(self, &t, look, in_area, now, height, amount, critical);
            return LOOKS[look].element;
        }
        self.look = t.preset.look;
        let at = [t.x, t.z];
        let p = t.power * if critical { 1.35 } else { 1. };
        // não sobe antes do pilar
        let born = now.max(t.at);
        if t.preset.launch {
            let lift = ((0.45 + amount.clamp(0., 60.) * 0.012) * p * if critical { 1.6 } else { 1. }).min(2.4);
            let dur = 0.55 + lift * 0.22;
            self.lifts.retain(|l| l.handle != handle);
            self.lifts.push(Lift { handle, born, dur, height: lift });
            let land = born + dur;
            self.burst(DUST, [at[0], 0.05, at[1]], land, 1.1, 0.55 * p);
            self.jolts.push((land, 0.14));
            self.burst(STARS, [at[0], height + 0.3, at[1]], land, if critical { 2.4 } else { 1.7 }, 1.);
        }
        // pedras só nos materiais de pedra, gelo e espinho (a luz e o raio não soltam entulho)
        let stony = matches!(t.preset.look, L_EARTH | L_ICE | L_MAGMA | L_THORN | L_CRYSTAL | L_STEEL | L_NECRO);
        let spray = if !stony { 0 } else if critical { 12 } else { 4 };
        for _ in 0..spray {
            let a = self.rng.range(0., TAU);
            let s = self.rng.range(0.6, 2.2) * p;
            let v = [a.sin() * s, self.rng.range(3., 5.5) * p, a.cos() * s];
            let size = self.rng.range(0.06, 0.15) * p;
            let rest = RUBBLE + self.rng.range(0., 2.);
            self.rock([at[0], 0.4, at[1]], v, born, size, rest);
        }
        // o elemento da magia aparece também no alvo (brasas no fogo, geada no gelo...)
        crate::spellhit::touch(self, t.preset.look, at, height, born, p, amount);
        if critical {
            // erupção: um anel de lascas grandes, poeira e faíscas maiores, rachaduras longas
            self.erupt(at, born, t.dir, 1.);
            self.flashes.push((born, 0.35));
        }
        LOOKS[t.preset.look].element
    }

    /// Registra os alvos de uma magia comum (camada genérica): o impacto acontece no `strike`.
    #[allow(clippy::too_many_arguments)]
    pub(crate) fn mark_generic(&mut self, handle: f64, at: [f64; 2], dir: [f64; 2], when: f64, p: f64, look: usize, in_area: bool) {
        self.targets.retain(|t| t.handle != handle);
        self.targets.push(Target {
            handle,
            x: at[0],
            z: at[1],
            dir,
            at: when,
            power: p,
            preset: p_generic(),
            generic: Some((look, in_area)),
        });
    }

    pub(crate) fn step(&mut self, now: f64) -> Vec<f64> {
        if now < self.last {
            self.last = now;
        }
        let last = if self.last.is_finite() { self.last } else { now };
        self.last = now;
        // impacto de tela deste quadro
        let mut shake = 0.;
        for &(at, amount) in &self.jolts {
            if at > last && at <= now {
                shake += amount;
            }
        }
        self.jolts.retain(|&(at, _)| at > now);
        for &(from, to, rate) in &self.rumbles {
            let overlap = to.min(now) - from.max(last);
            if overlap > 0. {
                shake += overlap * rate;
            }
        }
        self.rumbles.retain(|r| r.1 > now);
        let mut flash: f64 = 0.;
        for &(at, amount) in &self.flashes {
            if at > last && at <= now {
                flash = flash.max(amount);
            }
        }
        self.flashes.retain(|&(at, _)| at > now);

        self.shards.retain(|s| now - s.born < s.rise + s.hold + s.sink);
        self.chunks.retain(|c| now - c.born < c.land + c.rest + 0.8);
        self.cracks.retain(|c| now < c.fade + 1.5);
        self.lifts.retain(|l| now - l.born < l.dur);
        self.bursts.retain(|b| now - b.born < b.dur);
        self.targets.retain(|t| now <= t.at + 5.);
        self.decals.retain(|d| now < d.born + d.life + DECAL_FADE);
        self.beams.retain(|b| now < b.born + b.fall + b.hold + b.fade);

        let mut out = vec![0.; HEADER];
        let mut n = 0;
        for s in &self.shards {
            if now >= s.born {
                shard_matrix(s, now, &mut out);
                let l = &LOOKS[s.look];
                out.extend(scale(l.stone, 1. + 0.22 * s.tone));
                // brilho do impacto que apaga, mais a parte que fica acesa (gelo, magma)
                let k = s.heat * ((-(now - s.born) * 1.6).exp() + l.ember);
                out.extend(scale(l.glow, k));
                out.push(l.body);
                n += 1;
            }
        }
        out[0] = n as f64;
        n = 0;
        for c in &self.chunks {
            if now >= c.born {
                chunk_matrix(c, now, &mut out);
                let l = &LOOKS[c.look];
                out.extend(scale(l.rubble, 1. + 0.25 * c.tone));
                out.extend(scale(l.rubble_glow, (-(now - c.born) * 0.9).exp()));
                out.push(0.6);
                n += 1;
            }
        }
        out[1] = n as f64;
        out[2] = self.cracks.len() as f64;
        for c in &mut self.cracks {
            let reveal = ((now - c.born) * c.speed).clamp(0., c.len);
            let alpha = if now < c.born { 0. } else { (1. - (now - c.fade) / 1.5).clamp(0., 1.) };
            let glow = if now < c.born { 0. } else { (1. - (now - c.glow) / 0.8).clamp(0., 1.) };
            let l = &LOOKS[c.look];
            out.extend([c.slot as f64, reveal, alpha, glow, c.len, if c.fresh { c.pts.len() as f64 } else { 0. }]);
            out.extend(l.crack);
            out.extend(l.vein);
            if c.fresh {
                for p in &c.pts {
                    out.extend_from_slice(p);
                }
                c.fresh = false;
            }
        }
        out[3] = self.lifts.len() as f64;
        for l in &self.lifts {
            let u = ((now - l.born) / l.dur).clamp(0., 1.);
            // sobe rápido e desce acelerando, como um corpo lançado
            out.extend([l.handle, if now < l.born { 0. } else { 4. * l.height * u * (1. - u) }]);
        }
        n = 0;
        for b in &self.bursts {
            if now >= b.born && n < MAX_BURSTS {
                let l = &LOOKS[b.look];
                let (c1, c2) = burst_colors(b.kind, l);
                out.extend([b.kind, b.p[0], b.p[1], b.p[2], b.to[0], b.to[1], now - b.born, b.dur, b.scale, b.seed, b.extra]);
                out.extend(c1);
                out.extend(c2);
                n += 1;
            }
        }
        out[4] = n as f64;
        out[5] = shake;
        n = 0;
        for d in &self.decals {
            if now >= d.born {
                let age = now - d.born;
                let alpha = (1. - (age - d.life) / DECAL_FADE).clamp(0., 1.) * (age / 0.08).min(1.);
                // aparece crescendo um pouco
                let grow = 0.75 + 0.25 * (1. - (-age * 9.).exp());
                let l = &LOOKS[d.look];
                out.extend([d.x, d.z, d.r * grow, d.rot, d.kind, alpha, d.heat * (-age * d.cool).exp(), age, d.seed]);
                out.extend(l.mark_dark);
                out.extend(l.mark_glow);
                n += 1;
            }
        }
        out[6] = n as f64;
        n = 0;
        for b in &self.beams {
            if now >= b.born {
                let age = now - b.born;
                let top = 9.;
                // a frente desce do céu; ao sumir, a coluna afina e sobe
                let front = top * (1. - (age / b.fall).min(1.)).powi(2);
                let gone = ((age - b.fall - b.hold) / b.fade).clamp(0., 1.);
                let mut alpha = 1. - gone;
                let mut r = b.r * (1. + 0.25 * (-(age - b.fall).max(0.) * 6.).exp()) * (1. - 0.6 * gone);
                if b.kind == B_BOLT {
                    // relâmpago: pisca três vezes
                    let k = ((age - b.fall).max(0.) * 22.) as i64;
                    alpha *= if (k + b.seed as i64) % 3 == 2 { 0.25 } else { 1. };
                    r *= 0.45;
                }
                let l = &LOOKS[b.look];
                out.extend([b.x, b.z, r, top, front, alpha, b.kind, b.seed, age]);
                out.extend(l.beam);
                out.extend(l.beam_edge);
                n += 1;
            }
        }
        out[7] = n as f64;
        out[8] = flash;
        out
    }
}

/// Cores (quente e fria) de cada tipo de explosão no material.
fn burst_colors(kind: f64, l: &Look) -> ([f64; 3], [f64; 3]) {
    match kind as u32 {
        2 => (l.spark, scale(l.spark, 1.3)),
        3 => ([2.2, 1.95, 1.], [2.2, 1.95, 1.]),
        // bola de fogo: miolo claro, borda da cor da faísca
        4 => (scale(l.spark, 0.85), [0.5, 0.12, 0.03]),
        5 | 6 | 7 | 9 | 11 | 12 => (l.spark, scale(l.spark, 0.55)),
        _ => (l.dust, l.dust_light),
    }
}

/// Tempo para uma marca no chão sumir depois da vida dela.
const DECAL_FADE: f64 = 1.2;

/// Avanço com passada do ponto: 0 → 1 com um pouco de sobra no fim.
fn back_out(u: f64) -> f64 {
    let c1 = 2.4;
    let c3 = c1 + 1.;
    let v = u - 1.;
    1. + c3 * v * v * v + c1 * v * v
}

/// Matriz (colunas) = translação * giro em Y * inclinação em X * escala.
fn shard_matrix(s: &Shard, now: f64, out: &mut Vec<f64>) {
    let t = now - s.born;
    let f = if t < s.rise {
        back_out(t / s.rise)
    } else if t < s.rise + s.hold {
        1.
    } else {
        let k = ((t - s.rise - s.hold) / s.sink).clamp(0., 1.);
        1. - k * k * (3. - 2. * k)
    };
    let emerge = f.min(1.);
    let stretch = f.max(1.);
    let (sy, cy) = s.yaw.sin_cos();
    let (st, ct) = s.tilt.sin_cos();
    // eixo do prisma (para cima, inclinado para `yaw`)
    let axis = [sy * st, ct, cy * st];
    let h = s.h * stretch;
    let sink = (1. - emerge) * s.h * 1.05 + 0.04;
    out.extend([
        cy * s.r, 0., -sy * s.r, 0.,
        axis[0] * h, axis[1] * h, axis[2] * h, 0.,
        sy * ct * s.r, -st * s.r, cy * ct * s.r, 0.,
        s.x - axis[0] * sink, -axis[1] * sink, s.z - axis[2] * sink, 1.,
    ]);
}

fn chunk_matrix(c: &Chunk, now: f64, out: &mut Vec<f64>) {
    let t = now - c.born;
    let fly = t.min(c.land);
    let mut p = [
        c.p[0] + c.v[0] * fly,
        c.p[1] + c.v[1] * fly - 0.5 * GRAVITY * fly * fly,
        c.p[2] + c.v[2] * fly,
    ];
    let mut size = c.size;
    // parado no chão: depois do tempo de entulho, afunda e encolhe
    let k = ((t - c.land - c.rest) / 0.8).clamp(0., 1.);
    p[1] -= c.size * 1.2 * k;
    size *= 1. - 0.5 * k;
    let (s, co) = (c.spin * fly).sin_cos();
    let [x, y, z] = c.axis;
    let o = 1. - co;
    // Rodrigues, por colunas
    let r = [
        [co + x * x * o, y * x * o + z * s, z * x * o - y * s],
        [x * y * o - z * s, co + y * y * o, z * y * o + x * s],
        [x * z * o + y * s, y * z * o - x * s, co + z * z * o],
    ];
    for col in r {
        out.extend([col[0] * size, col[1] * size, col[2] * size, 0.]);
    }
    out.extend([p[0], p[1], p[2], 1.]);
}

thread_local! {
    static STATE: RefCell<Earth> = const { RefCell::new(Earth::new()) };
}

fn spell_id() -> String {
    crate::session::WIRE.with(|w| String::from_utf8_lossy(&w.borrow()).into_owned())
}

/// Estado compartilhado com a camada genérica (spellhit.rs).
pub(crate) fn with_state<R>(f: impl FnOnce(&mut Earth) -> R) -> R {
    STATE.with(|e| f(&mut e.borrow_mut()))
}

/// Tamanho da entrada fixa de `earth_cast` (antes dos alvos).
pub(crate) const CAST_IN: usize = 10;

/// A magia enviada por `bytes` usa este efeito? 0 = não; senão a forma (1..6).
#[no_mangle]
pub extern "C" fn earth_kind() -> u32 {
    preset(&spell_id()).map_or(0, |p| p.style as u32)
}

/// Monta o efeito da magia enviada por `bytes`. Entrada no buffer:
/// [agora, nível, semente, conjurador x, z, área x, z, raio (0 = sem área), forma da área
/// (1 esfera, 2 cubo, 3 cone, 4 linha), 0, (alvo x, z, código) × n].
/// Devolve em quantos segundos o efeito atinge o alvo (-1 se a magia não usa este efeito) e escreve
/// no buffer [olhar x, olhar z, tem olhar].
#[no_mangle]
pub extern "C" fn earth_cast(n: usize) -> f64 {
    let Some(pr) = preset(&spell_id()) else {
        return -1.;
    };
    let mut input = vec![0.; CAST_IN + 3 * n];
    buffer(|b| input.copy_from_slice(&b[..CAST_IN + 3 * n]));
    let targets: Vec<[f64; 3]> = input[CAST_IN..].chunks_exact(3).map(|t| [t[0], t[1], t[2]]).collect();
    let area = (input[7] > 0.).then_some(([input[5], input[6]], input[7], input[8]));
    let (impact, face) = STATE.with(|e| {
        let mut e = e.borrow_mut();
        e.rng = Rng(((input[2].abs() * 4_294_967_296.) as u64) | 1);
        e.cast(pr, input[0], input[1], [input[3], input[4]], area, &targets)
    });
    buffer(|b| {
        let f = face.unwrap_or([0., 0.]);
        b[0] = f[0];
        b[1] = f[1];
        b[2] = face.is_some() as u8 as f64;
    });
    impact
}

/// Um alvo de magia levou dano: arremesso e o resto do impacto. Devolve o elemento do dano
/// (E_FIRE...), ou 0 se o código não é de nenhum alvo recente.
#[no_mangle]
pub extern "C" fn earth_strike(handle: f64, now: f64, height: f64, amount: f64, critical: bool) -> f64 {
    STATE.with(|e| e.borrow_mut().strike(handle, now, height, amount, critical))
}

/// O alvo deste código está sendo arremessado pelo pilar? (a reação ao dano então mexe só o tronco)
#[no_mangle]
pub extern "C" fn earth_lifted(handle: f64) -> bool {
    STATE.with(|e| e.borrow().lifts.iter().any(|l| l.handle == handle))
}

/// Avança para o instante `now` (relógio dos efeitos) e devolve o tamanho do resultado no buffer:
/// cabeçalho [pilares, pedras, rachaduras, arremessos, explosões, tremor, marcas, colunas, clarão,
/// 0]; por pilar e por
/// pedra, matriz 4×4 (colunas), cor (3) e brilho (cor 3 + fração do corpo); por rachadura
/// [faixa, revelado, alfa, brilho, comprimento, pontos novos, cor do fundo (3), cor do veio (3),
/// (esq x, z, dir x, z, distância) × pontos novos]; arremessos [código, altura]; explosões
/// [tipo, x, y, z, destino x, z, idade, duração, escala, semente, extra, cor 1 (3), cor 2 (3)];
/// marcas [x, z, raio, giro, tipo, alfa, brilho, idade, semente, cor de fundo (3), cor do brilho (3)];
/// colunas [x, z, raio, topo, frente (altura da ponta que desce), alfa, tipo, semente, idade,
/// miolo (3), borda (3)].
#[no_mangle]
pub extern "C" fn earth_step(now: f64) -> usize {
    let out = STATE.with(|e| e.borrow_mut().step(now));
    let n = out.len();
    reserve(n);
    buffer(|b| b[..n].copy_from_slice(&out));
    n
}

/// Some com tudo (troca de cena).
#[no_mangle]
pub extern "C" fn earth_clear() {
    STATE.with(|e| *e.borrow_mut() = Earth::new());
}

#[cfg(test)]
mod tests {
    use super::*;

    const ROCK: Preset = p(Style::Strike, L_EARTH, true, true);

    fn fresh() -> Earth {
        let mut e = Earth::new();
        e.rng = Rng(12345);
        e
    }

    struct Frame {
        shards: Vec<[f64; INSTANCE]>,
        chunks: Vec<[f64; INSTANCE]>,
        cracks: Vec<[f64; CRACK]>,
        lifts: Vec<[f64; 2]>,
        bursts: Vec<[f64; BURST]>,
        decals: Vec<[f64; DECAL]>,
        beams: Vec<[f64; BEAM]>,
        shake: f64,
        flash: f64,
    }

    fn parse(out: &[f64]) -> Frame {
        let mut i = HEADER;
        let mut take = |k: usize| {
            let s = out[i..i + k].to_vec();
            i += k;
            s
        };
        let shards = (0..out[0] as usize).map(|_| take(INSTANCE).try_into().unwrap()).collect();
        let chunks = (0..out[1] as usize).map(|_| take(INSTANCE).try_into().unwrap()).collect();
        let mut cracks = Vec::new();
        for _ in 0..out[2] as usize {
            let c: [f64; CRACK] = take(CRACK).try_into().unwrap();
            take(5 * c[5] as usize);
            cracks.push(c);
        }
        let lifts = (0..out[3] as usize).map(|_| take(2).try_into().unwrap()).collect();
        let bursts = (0..out[4] as usize).map(|_| take(BURST).try_into().unwrap()).collect();
        let decals = (0..out[6] as usize).map(|_| take(DECAL).try_into().unwrap()).collect();
        let beams = (0..out[7] as usize).map(|_| take(BEAM).try_into().unwrap()).collect();
        assert_eq!(i, out.len());
        Frame { shards, chunks, cracks, lifts, bursts, decals, beams, shake: out[5], flash: out[8] }
    }

    /// Ponta do prisma (0, 1, 0) no mundo.
    fn tip(m: &[f64; INSTANCE]) -> [f64; 3] {
        [m[4] + m[12], m[5] + m[13], m[6] + m[14]]
    }

    #[test]
    fn table_picks_shape_material_and_layers() {
        assert_eq!(preset("earthquake").unwrap().style, Style::Quake);
        assert_eq!(preset("wall_of_stone").unwrap().style, Style::Wall);
        assert_eq!(preset("spike_growth").unwrap().look, L_THORN);
        assert_eq!(preset("wall_of_ice").unwrap().look, L_ICE);
        assert_eq!(preset("wall_of_fire").unwrap().look, L_MAGMA);
        assert!(preset("erupting_earth").unwrap().launch);
        assert!(!preset("wall_of_fire").unwrap().launch);
        assert_eq!(preset("fireball"), None);
        // cada id aparece uma vez
        for (i, (a, _)) in TABLE.iter().enumerate() {
            assert!(TABLE[i + 1..].iter().all(|(b, _)| a != b), "{a}");
        }
        assert!(power(9.) <= 1.5 && power(0.) < power(3.));
    }

    #[test]
    fn crack_races_to_the_target_and_pillars_follow_the_line() {
        let mut e = fresh();
        let (near, _) = e.cast(ROCK, 0., 1., [0., 0.], None, &[[2., 0., 7.]]);
        let mut far_e = fresh();
        let (far, face) = far_e.cast(ROCK, 0., 1., [0., 0.], None, &[[6., 0., 7.]]);
        assert!(far > near && near > LEAD);
        assert_eq!(face, Some([6., 0.]));
        // a fileira fica entre o conjurador e o alvo, perto da linha
        let trail: Vec<&Shard> = far_e.shards.iter().filter(|s| s.born < far).collect();
        assert!(trail.len() >= 8, "{}", trail.len());
        for s in &trail {
            assert!(s.x > 0.2 && s.x < 6., "{}", s.x);
            assert!(s.z.abs() < 0.6, "{}", s.z);
        }
        // pilares mais perto do alvo nascem depois (a rachadura passa por eles)
        let first = trail.iter().min_by(|a, b| a.x.total_cmp(&b.x)).unwrap();
        let last = trail.iter().max_by(|a, b| a.x.total_cmp(&b.x)).unwrap();
        assert!(last.born > first.born && last.h > first.h * 0.8);
        // sem fileira no preset: nenhum pilar no caminho
        let mut bare = fresh();
        bare.cast(Preset { trail: false, ..ROCK }, 0., 1., [0., 0.], None, &[[6., 0., 7.]]);
        assert!(bare.shards.iter().all(|s| s.born >= far));
        // a rachadura principal revela-se aos poucos e chega inteira no impacto
        far_e.step(LEAD);
        let mid = parse(&far_e.step(LEAD + (far - LEAD) / 2.));
        let main = mid.cracks.iter().find(|c| c[1] > 0.).unwrap();
        assert!(main[1] > 0. && main[1] < main[4]);
        assert_eq!(&main[6..9], &EARTH.crack);
        assert!(mid.shake > 0., "ronco enquanto a rachadura corre");
        let at = parse(&far_e.step(far + 0.01));
        assert!(at.cracks.iter().any(|c| (c[1] - c[4]).abs() < 1e-9 && c[4] > 5.));
        assert!(at.cracks.iter().all(|c| c[5] == 0.), "a geometria só vai uma vez");
    }

    #[test]
    fn pillar_slams_up_with_overshoot_then_sinks_and_leaves_rubble() {
        let mut e = fresh();
        let (hit, _) = e.cast(ROCK, 10., 3., [0., 0.], None, &[[4., 3., 1.]]);
        let hit = 10. + hit;
        let before = parse(&e.step(hit - 0.01));
        assert!(before.shards.iter().all(|m| (m[12] - 4.).hypot(m[14] - 3.) > 0.5), "o pilar ainda não saiu");
        let up = parse(&e.step(hit + 0.065));
        let center = up.shards.iter().map(tip).filter(|p| (p[0] - 4.).hypot(p[2] - 3.) < 0.5).fold(0., |a: f64, p| a.max(p[1]));
        assert!(center > 1.45 * power(3.) * 0.95, "{center}");
        assert!(up.shake > 0.2 && up.bursts.len() >= 2);
        // a base acabou de sair do chão: brilha
        assert!(up.shards.iter().any(|m| m[19] > 1.5));
        // as pedras voam, caem e ficam no chão
        let later = parse(&e.step(hit + 3.));
        assert!(later.shards.is_empty() || later.shards.iter().all(|m| tip(m)[1] < 0.2));
        assert!(!later.chunks.is_empty());
        for m in &later.chunks {
            assert!(m[13] >= 0. && m[13] < 0.12, "entulho no chão: {}", m[13]);
        }
        let gone = parse(&e.step(hit + 20.));
        assert!(gone.chunks.is_empty() && gone.cracks.is_empty() && gone.shards.is_empty());
    }

    #[test]
    fn strike_launches_target_and_critical_erupts() {
        let mut e = fresh();
        let (hit, _) = e.cast(ROCK, 0., 1., [0., 0.], None, &[[3., 0., 5.]]);
        assert_eq!(e.strike(9., hit, 1.8, 10., false), 0., "código desconhecido");
        let shards = e.shards.len();
        assert_eq!(e.strike(5., hit, 1.8, 10., false), E_PHYSICAL);
        assert_eq!(e.strike(5., hit, 1.8, 10., false), 0., "um golpe por alvo");
        assert_eq!(e.shards.len(), shards);
        let dur = e.lifts[0].dur;
        let peak = parse(&e.step(hit + dur / 2.));
        assert!(peak.lifts[0][1] > 0.5 && peak.lifts[0][0] == 5.);
        let landed = parse(&e.step(hit + dur + 0.05));
        assert!(landed.lifts.is_empty() && landed.shake > 0.);
        assert!(landed.bursts.iter().any(|b| b[0] == STARS), "atordoado");

        let mut c = fresh();
        let (hit, _) = c.cast(ROCK, 0., 1., [0., 0.], None, &[[3., 0., 5.]]);
        let shards = c.shards.len();
        assert!(c.strike(5., hit, 1.8, 10., true) > 0.);
        assert!(c.shards.len() >= shards + 12);
        assert!(c.lifts[0].height > power(1.) * 0.6 * 1.5);
        let peak = parse(&c.step(hit + c.lifts[0].dur / 2.));
        assert!(peak.lifts[0][1] > 1.);

        // muralha de fogo não arremessa, mas as pedras e a erupção continuam
        let mut f = fresh();
        let (hit, _) = f.cast(preset("wall_of_fire").unwrap(), 0., 4., [0., 0.], None, &[[3., 0., 5.]]);
        assert_eq!(f.strike(5., hit, 1.8, 20., false), E_FIRE);
        assert!(f.lifts.is_empty());
    }

    #[test]
    fn looks_color_pillars_cracks_and_dust() {
        let mut e = fresh();
        let (hit, _) = e.cast(preset("wall_of_ice").unwrap(), 0., 6., [0., 0.], None, &[[4., 0., 2.]]);
        let f = parse(&e.step(hit + 1.));
        assert!(!f.shards.is_empty());
        for m in &f.shards {
            assert!(m[18] > m[16], "gelo é azulado");
            assert!(m[21] > 0.1 && m[22] == ICE.body, "gelo continua brilhando");
        }
        assert!(f.cracks.iter().all(|c| c[9..12] == ICE.vein));
        // gelo deixa geada no chão
        assert!(f.decals.iter().any(|d| d[4] == D_FROST && d[5] > 0.));
        let mut m = fresh();
        let (hit, _) = m.cast(preset("wall_of_fire").unwrap(), 0., 4., [0., 0.], None, &[[4., 0., 2.]]);
        let f = parse(&m.step(hit + 0.05));
        let dust = f.bursts.iter().find(|b| b[0] == DUST).unwrap();
        assert_eq!(&dust[11..14], &MAGMA.dust);
        let sparks = f.bursts.iter().find(|b| b[0] == SPARKS).unwrap();
        assert_eq!(&sparks[11..14], &MAGMA.spark);
        // espinhos são mais finos que a pedra
        let mut t = fresh();
        t.look = L_THORN;
        t.field([0., 0.], 2., 0., 1., 10, 1.);
        let mut r = fresh();
        r.field([0., 0.], 2., 0., 1., 10, 1.);
        let ratio = |e: &Earth| e.shards.iter().map(|s| s.r / s.h).sum::<f64>();
        assert!(ratio(&t) < ratio(&r) * 0.6);
    }

    #[test]
    fn budgets_hold_with_many_casts() {
        let mut e = fresh();
        let many: Vec<[f64; 3]> = (0..8).map(|i| [8. + i as f64, 2., i as f64]).collect();
        for k in 0..6 {
            let now = k as f64 * 0.2;
            e.cast(preset("earthquake").unwrap(), now, 8., [0., 0.], Some(([10., 2.], 20., 1.)), &many);
            for t in &many {
                e.strike(t[2], now + 1.5, 1.8, 30., true);
            }
            e.cast(ROCK, now, 9., [0., 0.], None, &many);
        }
        assert!(e.shards.len() <= MAX_SHARDS && e.chunks.len() <= MAX_CHUNKS);
        let mut slots: Vec<usize> = e.cracks.iter().map(|c| c.slot).collect();
        slots.sort();
        slots.dedup();
        assert!(e.cracks.len() <= MAX_CRACKS && slots.len() == e.cracks.len());
        for t in [0.5, 1., 1.6, 2.5] {
            let f = parse(&e.step(t));
            assert!(f.shards.len() + f.chunks.len() <= MAX_SHARDS + MAX_CHUNKS);
            assert!(f.bursts.len() <= MAX_BURSTS);
        }
    }

    #[test]
    fn column_falls_from_the_sky_and_marks_the_ground() {
        let mut e = fresh();
        let pr = preset("flame_strike").unwrap();
        let (hit, face) = e.cast(pr, 0., 5., [0., 0.], Some(([5., 0.], 2., 1.)), &[[5., 0.5, 4.]]);
        assert_eq!(face, Some([5., 0.]));
        e.step(0.);
        let falling = parse(&e.step(LEAD + 0.15));
        assert_eq!(falling.beams.len(), 1);
        let b = falling.beams[0];
        assert!(b[4] > 0. && b[4] < b[3], "a ponta ainda desce: {}", b[4]);
        let landed = parse(&e.step(hit + 0.05));
        assert!(landed.beams[0][4] < 1e-9 && landed.beams[0][5] > 0.5);
        assert!(landed.decals.iter().any(|d| d[4] == D_SCORCH && d[2] > 1.));
        assert!(landed.bursts.iter().any(|b| b[0] == FIREBALL));
        assert!(landed.shake > 0.1 && landed.flash > 0.);
        assert_eq!(e.strike(4., hit + 0.1, 1.8, 20., false), E_FIRE);
        // sem área (Raio Lunar): uma coluna em cada alvo
        let mut m = fresh();
        m.cast(preset("moonbeam").unwrap(), 0., 2., [0., 0.], None, &[[3., 0., 1.], [3., 3., 2.]]);
        assert_eq!(m.beams.len(), 2);
        let gone = parse(&m.step(10.));
        assert!(gone.beams.is_empty());
    }

    #[test]
    fn wall_follows_the_line_of_the_spell() {
        // dois alvos: a muralha passa pelos dois e cobre o comprimento da magia
        let mut e = fresh();
        let pr = preset("wall_of_stone").unwrap();
        e.cast(pr, 0., 5., [0., 0.], None, &[[4., -3., 1.], [4., 3., 2.]]);
        let slabs: Vec<&Shard> = e.shards.iter().filter(|s| s.hold > 2.).collect();
        assert!(slabs.len() >= 20, "{}", slabs.len());
        let (z0, z1) = slabs.iter().fold((f64::MAX, f64::MIN), |a, s| (a.0.min(s.z), a.1.max(s.z)));
        assert!(z1 - z0 > 10., "comprimento {}", z1 - z0);
        assert!(slabs.iter().all(|s| (s.x - 4.).abs() < 0.3));
        // um alvo só: atravessada na frente do conjurador
        let mut one = fresh();
        one.cast(pr, 0., 5., [0., 0.], None, &[[5., 0., 1.]]);
        let (z0, z1) = one.shards.iter().filter(|s| s.hold > 2.).fold((f64::MAX, f64::MIN), |a, s| (a.0.min(s.z), a.1.max(s.z)));
        assert!(z1 - z0 > 10.);
        // fogo: cortina de chamas ao longo da muralha
        let mut f = fresh();
        let (hit, _) = f.cast(preset("wall_of_fire").unwrap(), 0., 4., [0., 0.], None, &[[5., 0., 1.]]);
        let fr = parse(&f.step(hit + 0.2));
        assert!(fr.bursts.iter().filter(|b| b[0] == FLAMES).count() >= 3);
    }

    #[test]
    fn hail_and_meteors_fall_and_leave_craters() {
        let mut e = fresh();
        let (hit, _) = e.cast(preset("ice_storm").unwrap(), 0., 4., [0., 0.], Some(([6., 0.], 4., 1.)), &[[6., 1., 1.]]);
        assert!(e.chunks.len() >= 12);
        e.step(0.);
        // as pedras de gelo começam no alto
        let sky = parse(&e.step(LEAD + 0.1));
        assert!(sky.chunks.iter().any(|m| m[13] > 3.));
        let after = parse(&e.step(hit + 1.5));
        assert!(after.decals.iter().filter(|d| d[4] == D_CRATER).count() >= 8);
        assert!(after.chunks.iter().all(|m| m[13] < 0.3), "entulho no chão");
        let mut m = fresh();
        m.cast(preset("meteor_swarm").unwrap(), 0., 9., [0., 0.], Some(([6., 0.], 8., 1.)), &[]);
        let meteors = m.bursts.iter().filter(|b| b.kind == METEOR).count();
        assert_eq!(meteors, 4);
    }

    #[test]
    fn exported_calls_use_the_buffer() {
        crate::session::WIRE.with(|w| *w.borrow_mut() = b"earthquake".to_vec());
        assert_eq!(earth_kind(), 4);
        reserve(13);
        buffer(|b| b[..13].copy_from_slice(&[0., 8., 0.25, 0., 0., 5., 5., 20., 1., 0., 6., 6., 3.]));
        let impact = earth_cast(1);
        assert!(impact > LEAD);
        buffer(|b| assert_eq!(&b[..3], &[5., 5., 1.]));
        let n = earth_step(impact + 0.1);
        buffer(|b| {
            let f = parse(&b[..n]);
            assert!(!f.shards.is_empty() && !f.cracks.is_empty());
        });
        assert_eq!(earth_strike(3., impact + 0.2, 1.8, 12., false), E_PHYSICAL);
        earth_clear();
        assert_eq!(earth_step(0.), HEADER);
        crate::session::WIRE.with(|w| *w.borrow_mut() = b"fireball".to_vec());
        assert_eq!(earth_kind(), 0);
        assert_eq!(earth_cast(0), -1.);
    }
}
