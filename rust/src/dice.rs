use crate::{board::buffer, session::transform};
use json::object;
use std::cell::RefCell;

#[derive(Debug)]
enum Term {
    Number(f64),
    /// Parte fixa do crítico "máximo + rolagem": o valor máximo dos dados do termo seguinte.
    Max(f64),
    Dice {
        sign: f64,
        count: usize,
        sides: u32,
        keep: Option<(bool, usize)>,
    },
}

thread_local! {
    static TERMS: RefCell<Vec<Term>>=const {RefCell::new(Vec::new())};
}

/// Maior expressão de dados aceita (caracteres) e o máximo de termos (dados e números).
pub const MAX_EXPR: usize = 200;
pub const MAX_TERMS: usize = 32;

/// Modo do crítico: 0 sem crítico, 1 dados em dobro, 2 máximo dos dados + rolagem normal.
fn parse(expr: &str, critical: u32) -> Option<Vec<Term>> {
    // expressão vinda de qualquer jogador (/r): limita tamanho e número de termos
    if expr.len() > MAX_EXPR {
        return None;
    }
    let mut terms = vec![];
    let clean: String = expr
        .chars()
        .filter(|c| !c.is_whitespace())
        .collect::<String>()
        .to_ascii_lowercase();
    let mut chars = clean.chars().peekable();
    while chars.peek().is_some() {
        let sign = match chars.peek() {
            Some('+') => {
                chars.next();
                1.
            }
            Some('-') => {
                chars.next();
                -1.
            }
            _ => 1.,
        };
        let mut part = String::new();
        while let Some(c) = chars.next_if(|c| *c != '+' && *c != '-') {
            part.push(c);
        }
        if part.is_empty() {
            continue;
        }
        if let Some((count, rest)) = part.split_once('d') {
            let count = if count.is_empty() {
                1
            } else {
                count.parse::<usize>().ok()?
            };
            let count = count.min(100) * (if critical == 1 { 2 } else { 1 });
            let (sides, keep) = if let Some((s, k)) = rest.split_once("kh") {
                (s, Some((true, k.parse::<usize>().ok()?)))
            } else if let Some((s, k)) = rest.split_once("kl") {
                (s, Some((false, k.parse::<usize>().ok()?)))
            } else {
                (rest, None)
            };
            let sides = sides.parse::<u32>().ok()?;
            if sides == 0 {
                return None;
            }
            let count = count.min(100);
            if critical == 2 {
                let kept = keep.map_or(count, |(_, k)| k.min(count));
                terms.push(Term::Max(sign * kept as f64 * f64::from(sides)));
            }
            terms.push(Term::Dice {
                sign,
                count,
                sides,
                keep,
            });
        } else {
            terms.push(Term::Number(sign * part.parse::<u32>().ok()? as f64));
        }
    }
    if terms.len() > MAX_TERMS {
        return None;
    }
    if terms.is_empty() {
        terms.push(Term::Number(0.));
    }
    Some(terms)
}

// O navegador fornece a entropia. A expressão determina exatamente quantos
// valores são consumidos, inclusive para dados descartados e críticos.
#[no_mangle]
pub extern "C" fn dice_prepare(critical: u32) -> i32 {
    crate::session::WIRE.with(|w| {
        let data = w.borrow();
        let Some(terms) = std::str::from_utf8(&data)
            .ok()
            .and_then(|expr| parse(expr, critical))
        else {
            return -1;
        };
        let count: usize = terms
            .iter()
            .map(|term| match term {
                Term::Number(_) | Term::Max(_) => 0,
                Term::Dice { count, .. } => *count,
            })
            .sum();
        if count > 16384 {
            return -1;
        }
        TERMS.with(|pending| *pending.borrow_mut() = terms);
        count as i32
    })
}

#[no_mangle]
pub extern "C" fn dice_result() -> usize {
    transform(|expr| {
        let mut total = 0.;
        let mut modifier = 0.;
        let mut rolls = vec![];
        let mut dice = vec![];
        let mut shown = String::new();
        buffer(|data| {
            TERMS.with(|pending| {
                let mut inputs = data.iter();
                for term in pending.borrow().iter() {
                    let sign = match term {
                        Term::Number(n) | Term::Max(n) => *n,
                        Term::Dice { sign, .. } => *sign,
                    };
                    if !shown.is_empty() {
                        shown.push(' ');
                    }
                    if sign.is_sign_negative() {
                        shown.push_str("- ");
                    } else if !shown.is_empty() {
                        shown.push_str("+ ");
                    }
                    match term {
                        Term::Number(n) => {
                            total += n;
                            modifier += n;
                            shown.push_str(&n.abs().to_string());
                        }
                        Term::Max(n) => {
                            total += n;
                            shown.push_str(&format!("máx {}", n.abs()));
                        }
                        Term::Dice {
                            sign,
                            count,
                            sides,
                            keep,
                        } => {
                            let mut values: Vec<_> = inputs
                                .by_ref()
                                .take(*count)
                                .map(|&v| v as u32 % sides + 1)
                                .collect();
                            shown.push_str(&format!("{values:?}"));
                            for &v in &values {
                                rolls.push(v);
                                dice.push(object! {sides:*sides,value:v});
                            }
                            if let Some((high, k)) = keep {
                                values.sort_unstable();
                                if *high {
                                    values.reverse();
                                }
                                values.truncate(*k);
                            }
                            total += *sign * values.into_iter().map(f64::from).sum::<f64>();
                        }
                    }
                }
            })
        });
        object! {expr:expr,total:total,rolls:rolls,dice:dice,"mod":modifier,text:format!("{expr} = {shown} = {total}")}
    })
}
#[no_mangle]
pub extern "C" fn choose_d20(a: u32, b: u32, adv: bool) -> u32 {
    if adv {
        a.max(b)
    } else {
        a.min(b)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn count_and_keep() {
        assert!(matches!(
            parse("4d6kh3", 1).unwrap()[0],
            Term::Dice {
                count: 8,
                keep: Some((true, 3)),
                ..
            }
        ));
        assert!(matches!(
            parse("75d10", 1).unwrap()[0],
            Term::Dice { count: 100, .. }
        ));
        assert!(parse("1d0", 0).is_none());
    }
    #[test]
    fn maximo_mais_rolagem() {
        let t = parse("2d6+1d8kh1-1d4", 2).unwrap();
        assert!(matches!(t[0], Term::Max(n) if n == 12.));
        assert!(matches!(t[1], Term::Dice { count: 2, .. }));
        assert!(matches!(t[2], Term::Max(n) if n == 8.));
        assert!(matches!(t[4], Term::Max(n) if n == -4.));
        assert!(matches!(parse("3d6", 0).unwrap()[..], [Term::Dice { count: 3, .. }]));
    }

    #[test]
    fn limits_and_huge_sides() {
        assert!(parse(&"+1".repeat(40), 0).is_none());
        assert!(parse(&"1".repeat(201), 0).is_none());
        assert!(parse("1d0", 0).is_none());
        let t = parse("100d4294967295", 2).unwrap();
        assert!(matches!(t[0], Term::Max(n) if n == 100. * 4294967295.));
    }
}
