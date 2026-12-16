//! Just enough Markdown for mod descriptions: headings, lists, quotes, code,
//! bold and links. Images, tables rules and HTML are left out.
use crate::theme::{self, Weight};
use eframe::egui::{self, vec2, Ui};

#[derive(Debug, PartialEq, Clone)]
pub enum Span {
    Text(String),
    Bold(String),
    Code(String),
    Link(String, String),
}

#[derive(Debug, PartialEq, Clone)]
pub enum Block {
    Heading(Vec<Span>),
    Paragraph(Vec<Span>),
    Bullet(Vec<Span>),
    Code(String),
}

pub fn parse(source: &str) -> Vec<Block> {
    let mut out = Vec::new();
    let mut para = String::new();
    let mut code: Option<String> = None;
    let flush = |para: &mut String, out: &mut Vec<Block>| {
        let spans = spans(&strip_html(para));
        if !spans.is_empty() {
            out.push(Block::Paragraph(spans));
        }
        para.clear();
    };
    for raw in source.lines() {
        let text = raw.trim();
        if text.starts_with("```") {
            match code.take() {
                Some(c) => out.push(Block::Code(c.trim_end().to_string())),
                None => {
                    flush(&mut para, &mut out);
                    code = Some(String::new());
                }
            }
            continue;
        }
        if let Some(c) = &mut code {
            c.push_str(raw);
            c.push('\n');
            continue;
        }
        let rule = text.len() >= 3
            && text
                .chars()
                .all(|c| matches!(c, '-' | '*' | '_' | '=' | ' '));
        if text.is_empty() || rule {
            flush(&mut para, &mut out);
            continue;
        }
        let hashes = text.chars().take_while(|c| *c == '#').count();
        let bullet = ["- ", "* ", "+ "].iter().find_map(|b| text.strip_prefix(b));
        if (1..=6).contains(&hashes) && text[hashes..].starts_with(' ') {
            flush(&mut para, &mut out);
            let s = spans(&strip_html(text[hashes..].trim_end_matches('#')));
            if !s.is_empty() {
                out.push(Block::Heading(s));
            }
        } else if let Some(item) = bullet {
            flush(&mut para, &mut out);
            let s = spans(&strip_html(item));
            if !s.is_empty() {
                out.push(Block::Bullet(s));
            }
        } else {
            if !para.is_empty() {
                para.push(' ');
            }
            para.push_str(text.trim_start_matches(['>', ' ']));
        }
    }
    if let Some(c) = code {
        out.push(Block::Code(c.trim_end().to_string()));
    }
    flush(&mut para, &mut out);
    out
}

fn strip_html(s: &str) -> String {
    let mut out = String::new();
    let mut rest = s;
    while let Some(i) = rest.find('<') {
        out.push_str(&rest[..i]);
        let tail = &rest[i..];
        let tag = tail[1..].starts_with(|c: char| c.is_ascii_alphabetic() || c == '/' || c == '!');
        match tail.find('>').filter(|_| tag) {
            Some(end) => rest = &tail[end + 1..],
            None => {
                out.push('<');
                rest = &tail[1..];
            }
        }
    }
    out.push_str(rest);
    for (a, b) in [
        ("&nbsp;", " "),
        ("&lt;", "<"),
        ("&gt;", ">"),
        ("&quot;", "\""),
        ("&#39;", "'"),
        ("&amp;", "&"),
    ] {
        out = out.replace(a, b);
    }
    out
}

/// Splits `[label](target)` at the start of `s`. Returns label, target and the rest.
fn link_parts(s: &str) -> Option<(&str, &str, &str)> {
    let body = s.strip_prefix('[')?;
    let mut depth = 1;
    let close = body.char_indices().find_map(|(i, c)| {
        depth += match c {
            '[' => 1,
            ']' => -1,
            _ => 0,
        };
        (depth == 0).then_some(i)
    })?;
    let after = body[close + 1..].strip_prefix('(')?;
    let end = after.find(')')?;
    Some((&body[..close], &after[..end], &after[end + 1..]))
}

fn plain(spans: Vec<Span>) -> String {
    spans
        .into_iter()
        .map(|s| match s {
            Span::Text(t) | Span::Bold(t) | Span::Code(t) | Span::Link(t, _) => t,
        })
        .collect()
}

fn spans(s: &str) -> Vec<Span> {
    let mut out = Vec::new();
    let mut text = String::new();
    let mut rest = s.trim();
    let push = |out: &mut Vec<Span>, text: &mut String| {
        if !text.is_empty() {
            out.push(Span::Text(std::mem::take(text)));
        }
    };
    while let Some(c) = rest.chars().next() {
        if c == '!' {
            if let Some((_, _, tail)) = link_parts(&rest[1..]) {
                rest = tail;
                continue;
            }
        }
        if c == '[' {
            if let Some((label, target, tail)) = link_parts(rest) {
                let label = plain(spans(label));
                let target = target.split_whitespace().next().unwrap_or("");
                if !label.trim().is_empty() {
                    if target.starts_with("http") {
                        push(&mut out, &mut text);
                        out.push(Span::Link(label, target.to_string()));
                    } else {
                        text.push_str(&label);
                    }
                }
                rest = tail;
                continue;
            }
        }
        let fence = ["**", "__", "`"].into_iter().find(|f| rest.starts_with(f));
        if let Some(f) = fence {
            if let Some(end) = rest[f.len()..].find(f).filter(|e| *e > 0) {
                let inner = &rest[f.len()..f.len() + end];
                push(&mut out, &mut text);
                if f == "`" {
                    out.push(Span::Code(inner.to_string()));
                } else {
                    for s in spans(inner) {
                        out.push(match s {
                            Span::Text(t) => Span::Bold(t),
                            other => other,
                        });
                    }
                }
                rest = &rest[f.len() * 2 + end..];
                continue;
            }
        }
        if c == '\\' && rest[1..].starts_with(|n: char| n.is_ascii_punctuation()) {
            rest = &rest[1..];
            let n = rest.chars().next().unwrap();
            text.push(n);
            rest = &rest[n.len_utf8()..];
            continue;
        }
        if c != '*' {
            text.push(c);
        }
        rest = &rest[c.len_utf8()..];
    }
    push(&mut out, &mut text);
    if out
        .iter()
        .all(|s| matches!(s, Span::Text(t) if t.trim().is_empty()))
    {
        out.clear();
    }
    out
}

/// Draws the blocks. Returns a link target when one was clicked.
pub fn show(ui: &mut Ui, blocks: &[Block]) -> Option<String> {
    let mut clicked = None;
    for block in blocks {
        match block {
            Block::Heading(s) => {
                ui.add_space(8.0);
                inline(ui, s, 16.0, true, &mut clicked);
                ui.add_space(2.0);
            }
            Block::Paragraph(s) => {
                inline(ui, s, 14.0, false, &mut clicked);
                ui.add_space(7.0);
            }
            Block::Bullet(s) => {
                ui.horizontal_top(|ui| {
                    let (r, _) = ui.allocate_exact_size(vec2(12.0, 20.0), egui::Sense::hover());
                    ui.painter()
                        .circle_filled(r.center(), 2.2, theme::ACCENT_HOVER);
                    ui.vertical(|ui| inline(ui, s, 14.0, false, &mut clicked));
                });
                ui.add_space(1.0);
            }
            Block::Code(c) => {
                egui::Frame::none()
                    .fill(theme::BG)
                    .stroke(egui::Stroke::new(1.0_f32, theme::BORDER))
                    .rounding(theme::RADIUS_MD)
                    .inner_margin(12.0)
                    .show(ui, |ui| {
                        ui.label(egui::RichText::new(c).monospace().color(theme::SOFT));
                    });
                ui.add_space(7.0);
            }
        }
    }
    clicked
}

fn inline(ui: &mut Ui, spans: &[Span], size: f32, heading: bool, clicked: &mut Option<String>) {
    let (weight, color) = if heading {
        (Weight::Bold, theme::INK)
    } else {
        (Weight::Regular, theme::SOFT)
    };
    ui.horizontal_wrapped(|ui| {
        ui.spacing_mut().item_spacing = vec2(0.0, 5.0);
        for span in spans {
            match span {
                Span::Text(t) => {
                    ui.label(theme::text(t, size, weight, color));
                }
                Span::Bold(t) => {
                    ui.label(theme::text(t, size, Weight::Semi, theme::INK));
                }
                Span::Code(t) => {
                    ui.label(
                        egui::RichText::new(t)
                            .monospace()
                            .color(theme::INK)
                            .background_color(theme::SURFACE_3),
                    );
                }
                Span::Link(t, target) => {
                    let link =
                        egui::Link::new(theme::text(t, size, Weight::Medium, theme::ACCENT_HOVER));
                    if ui.add(link).on_hover_text(target).clicked() {
                        *clicked = Some(target.clone());
                    }
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_common_parts() {
        let blocks = parse(
            "# Title\n\nHello **bold** and [docs](https://a.test/x).\nmore\n\n- one\n- [![img](https://b.test/i.png)](https://b.test)\n\n```\nlet a;\n```\n---\n<p align=\"center\">Hi &amp; bye</p>",
        );
        assert_eq!(
            blocks,
            vec![
                Block::Heading(vec![Span::Text("Title".into())]),
                Block::Paragraph(vec![
                    Span::Text("Hello ".into()),
                    Span::Bold("bold".into()),
                    Span::Text(" and ".into()),
                    Span::Link("docs".into(), "https://a.test/x".into()),
                    Span::Text(". more".into()),
                ]),
                Block::Bullet(vec![Span::Text("one".into())]),
                Block::Code("let a;".into()),
                Block::Paragraph(vec![Span::Text("Hi & bye".into())]),
            ]
        );
    }

    #[test]
    fn never_panics_on_odd_input() {
        for s in [
            "[",
            "![",
            "**",
            "`",
            "\\",
            "<",
            "a < b",
            "[x](",
            "####",
            "\u{1F600}**\u{1F600}",
            "](",
        ] {
            parse(s);
        }
    }
}
