//! Impacto de tela ("game juice"): tremor de câmera por trauma, pausa no golpe (hit-stop)
//! e clarão curto. O estado vive aqui; o Three.js só aplica o resultado de `juice_step`.

use crate::board::buffer;
use std::cell::Cell;

thread_local! {
    static TRAUMA: Cell<f64> = const { Cell::new(0.) };
    static STOP: Cell<f64> = const { Cell::new(0.) };
    static FLASH: Cell<f64> = const { Cell::new(0.) };
    static CLOCK: Cell<f64> = const { Cell::new(0.) };
}

/// Escala de tempo da cena durante a pausa no golpe.
const STOPPED: f64 = 0.04;
/// Deslocamento máximo da câmera (m) com trauma 1.
const MAX_OFFSET: f64 = 0.16;
/// Quanto trauma some por segundo.
const TRAUMA_DECAY: f64 = 1.8;
/// Quanto clarão some por segundo.
const FLASH_DECAY: f64 = 5.;

/// Soma trauma de câmera (0..1).
#[no_mangle]
pub extern "C" fn juice_shake(amount: f64) {
    TRAUMA.with(|t| t.set((t.get() + amount.max(0.)).min(1.)));
}

/// Pausa no golpe: o tempo da cena quase para por `ms` milissegundos.
#[no_mangle]
pub extern "C" fn juice_stop(ms: f64) {
    STOP.with(|s| s.set(s.get().max(ms.max(0.) / 1000.)));
}

/// Clarão de tela (0..1).
#[no_mangle]
pub extern "C" fn juice_punch(amount: f64) {
    FLASH.with(|f| f.set(f.get().max(amount.clamp(0., 1.))));
}

/// Impacto de um golpe que acertou: tremor e pausa proporcionais ao dano; o crítico pesa mais.
#[no_mangle]
pub extern "C" fn juice_hit(amount: f64, critical: bool) {
    if amount <= 0. {
        return;
    }
    if critical {
        juice_shake(0.6);
        juice_stop(120.);
        juice_punch(0.5);
    } else {
        juice_shake((0.18 + amount * 0.012).min(0.42));
        juice_stop(55.);
    }
}

/// Avança um quadro de `delta` segundos reais. Recebe os eixos direita (rx,ry,rz) e cima (ux,uy,uz)
/// da câmera e escreve no buffer: [escala do tempo, deslocamento x, y, z, clarão].
#[no_mangle]
pub extern "C" fn juice_step(delta: f64, rx: f64, ry: f64, rz: f64, ux: f64, uy: f64, uz: f64) {
    let delta = delta.clamp(0., 0.08);
    let clock = CLOCK.with(|c| {
        c.set(c.get() + delta);
        c.get()
    });
    let scale = STOP.with(|s| {
        let left = s.get();
        s.set((left - delta).max(0.));
        if left > 0. { STOPPED } else { 1. }
    });
    let (ox, oy) = TRAUMA.with(|t| {
        let tr = t.get();
        t.set((tr - delta * TRAUMA_DECAY).max(0.));
        if tr <= 0. {
            return (0., 0.);
        }
        // ruído suave (senos com fases diferentes), sem saltos aleatórios por quadro
        let s = tr * tr * MAX_OFFSET;
        let nx = (clock * 41.3).sin() * 0.6 + (clock * 73.1 + 1.7).sin() * 0.4;
        let ny = (clock * 47.9 + 3.1).sin() * 0.6 + (clock * 67.7 + 0.4).sin() * 0.4;
        (nx * s, ny * s)
    });
    let flash = FLASH.with(|f| {
        let v = f.get();
        f.set((v - delta * FLASH_DECAY).max(0.));
        v
    });
    buffer(|b| {
        b[0] = scale;
        b[1] = rx * ox + ux * oy;
        b[2] = ry * ox + uy * oy;
        b[3] = rz * ox + uz * oy;
        b[4] = flash;
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::board::reserve;

    fn step(delta: f64) -> [f64; 5] {
        reserve(5);
        juice_step(delta, 1., 0., 0., 0., 1., 0.);
        let mut out = [0.; 5];
        buffer(|b| out.copy_from_slice(&b[..5]));
        out
    }

    #[test]
    fn hit_shakes_pauses_and_settles() {
        juice_hit(10., false);
        let first = step(0.016);
        assert_eq!(first[0], STOPPED);
        assert!(first[1].abs() + first[2].abs() > 0.);
        assert!(first[1].abs() <= MAX_OFFSET && first[2].abs() <= MAX_OFFSET);
        assert_eq!(first[3], 0.);
        for _ in 0..4 {
            step(0.016);
        }
        assert_eq!(step(0.016)[0], 1.);
        for _ in 0..40 {
            step(0.016);
        }
        let calm = step(0.016);
        assert_eq!((calm[1], calm[2], calm[4]), (0., 0., 0.));
    }

    #[test]
    fn critical_flashes_and_trauma_caps() {
        juice_hit(5., true);
        juice_shake(5.);
        TRAUMA.with(|t| assert_eq!(t.get(), 1.));
        assert_eq!(step(0.016)[4], 0.5);
        juice_hit(0., true);
        for _ in 0..80 {
            step(0.016);
        }
        assert_eq!(step(0.016)[4], 0.);
    }
}
