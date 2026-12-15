use crate::{board::buffer, session::transform};
use json::object;
use std::cell::RefCell;

#[derive(Debug)]
enum Term {
    Number(f64),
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

fn parse(expr: &str, critical: bool) -> Option<Vec<Term>> {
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
            let count = count.min(100) * (if critical { 2 } else { 1 });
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
            terms.push(Term::Dice {
                sign,
                count: count.min(100),
                sides,
                keep,
            });
        } else {
            terms.push(Term::Number(sign * part.parse::<u32>().ok()? as f64));
        }
    }
    if terms.is_empty() {
        terms.push(Term::Number(0.));
    }
    Some(terms)
}

// O navegador fornece a entropia. A expressão determina exatamente quantos
// valores são consumidos, inclusive para dados descartados e críticos.
#[no_mangle]
pub extern "C" fn dice_prepare(critical: bool) -> i32 {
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
                Term::Number(_) => 0,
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
                        Term::Number(n) => *n,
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
            parse("4d6kh3", true).unwrap()[0],
            Term::Dice {
                count: 8,
                keep: Some((true, 3)),
                ..
            }
        ));
        assert!(matches!(
            parse("75d10", true).unwrap()[0],
            Term::Dice { count: 100, .. }
        ));
        assert!(parse("1d0", false).is_none());
    }
}
