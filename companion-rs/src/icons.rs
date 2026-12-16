//! The website's 24 by 24 line icons, drawn as vectors. The bundled fonts have no
//! icon glyphs, so every symbol in the app comes from here.
use crate::theme;
use eframe::egui::{
    self, epaint::PathShape, pos2, vec2, Color32, IconData, Painter, Pos2, Rect, Rounding, Stroke,
};
use std::collections::HashMap;
use std::f32::consts::PI;
use std::sync::{Arc, Mutex, OnceLock};

#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)]
pub enum Icon {
    Download,
    Star,
    Search,
    Check,
    Cross,
    Clock,
    Arrow,
    Back,
    ChevronDown,
    Shield,
    Box,
    Home,
    Settings,
    Grid,
    Phone,
    Monitor,
    Folder,
    External,
    Refresh,
    Alert,
    Info,
    Trash,
    Activity,
    Link,
    Sliders,
    Plus,
    Minus,
}

impl Icon {
    fn path(self) -> &'static str {
        match self {
            Icon::Download => "M12 4v11m0 0l-4-4m4 4l4-4M5 20h14",
            Icon::Star => "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
            Icon::Search => "M4.5 11a6.5 6.5 0 1013 0a6.5 6.5 0 10-13 0zM20 20l-4.4-4.4",
            Icon::Check => "M5 12.5l4.5 4.5L19 7.5",
            Icon::Cross => "M6 6l12 12M18 6L6 18",
            Icon::Clock => "M3 12a9 9 0 1018 0a9 9 0 10-18 0zM12 7v5l3 2",
            Icon::Arrow => "M5 12h14m0 0l-5-5m5 5l-5 5",
            Icon::Back => "M19 12H5m0 0l5-5m-5 5l5 5",
            Icon::ChevronDown => "M6 9.5l6 6 6-6",
            Icon::Shield => "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
            Icon::Box => "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5",
            Icon::Home => {
                "M4 11.5L12 4l8 7.5M6 10v9a1 1 0 001 1h3v-5h4v5h3a1 1 0 001-1v-9"
            }
            Icon::Settings => {
                "M9.4 12a2.6 2.6 0 105.2 0a2.6 2.6 0 10-5.2 0zM5.5 12a6.5 6.5 0 1013 0a6.5 6.5 0 10-13 0zM12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"
            }
            Icon::Grid => {
                "M5 3.5h4a1.5 1.5 0 011.5 1.5v4a1.5 1.5 0 01-1.5 1.5h-4a1.5 1.5 0 01-1.5-1.5v-4a1.5 1.5 0 011.5-1.5zM15 3.5h4a1.5 1.5 0 011.5 1.5v4a1.5 1.5 0 01-1.5 1.5h-4a1.5 1.5 0 01-1.5-1.5v-4a1.5 1.5 0 011.5-1.5zM5 13.5h4a1.5 1.5 0 011.5 1.5v4a1.5 1.5 0 01-1.5 1.5h-4a1.5 1.5 0 01-1.5-1.5v-4a1.5 1.5 0 011.5-1.5zM15 13.5h4a1.5 1.5 0 011.5 1.5v4a1.5 1.5 0 01-1.5 1.5h-4a1.5 1.5 0 01-1.5-1.5v-4a1.5 1.5 0 011.5-1.5z"
            }
            Icon::Phone => {
                "M9 2h6a2 2 0 012 2v16a2 2 0 01-2 2h-6a2 2 0 01-2-2v-16a2 2 0 012-2zM11 18h2"
            }
            Icon::Monitor => {
                "M5 4h14a2 2 0 012 2v8a2 2 0 01-2 2h-14a2 2 0 01-2-2v-8a2 2 0 012-2zM8 20h8M12 16v4"
            }
            Icon::Folder => {
                "M5 5h4l2 2.5h8a2 2 0 012 2v8a2 2 0 01-2 2h-14a2 2 0 01-2-2v-10.5a2 2 0 012-2z"
            }
            Icon::External => "M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 01-2 2h-10a2 2 0 01-2-2v-10a2 2 0 012-2h4",
            Icon::Refresh => "M20 11a8 8 0 00-14.3-4L4 9M4 4.5V9h4.5M4 13a8 8 0 0014.3 4L20 15M20 19.5V15h-4.5",
            Icon::Alert => "M12 4l9 15.5h-18zM12 10v4M12 16.8v.2",
            Icon::Info => "M3 12a9 9 0 1018 0a9 9 0 10-18 0zM12 11v5M12 8v.2",
            Icon::Trash => "M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5",
            Icon::Activity => "M3 12h4l3-8 4 16 3-8h4",
            Icon::Link => "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.700-5.700l-1 1M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1-1",
            Icon::Plus => "M12 5v14M5 12h14",
            Icon::Minus => "M5 12h14",
            Icon::Sliders => "M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 104 0a2 2 0 10-4 0zM7 17a2 2 0 104 0a2 2 0 10-4 0z",
        }
    }

    fn lines(self) -> Arc<Vec<Polyline>> {
        static CACHE: OnceLock<Mutex<HashMap<Icon, Arc<Vec<Polyline>>>>> = OnceLock::new();
        let mut cache = CACHE.get_or_init(Default::default).lock().unwrap();
        cache
            .entry(self)
            .or_insert_with(|| Arc::new(flatten(self.path())))
            .clone()
    }

    /// Draws the icon centred on `center`, `size` points wide.
    pub fn paint(self, painter: &Painter, center: Pos2, size: f32, color: Color32) {
        let k = size / 24.0;
        let width = (1.9 * k).max(1.25);
        let map = |p: &Pos2| center + (p.to_vec2() - vec2(12.0, 12.0)) * k;
        for line in self.lines().iter() {
            let points: Vec<Pos2> = line.points.iter().map(map).collect();
            if !line.closed {
                for end in [points[0], points[points.len() - 1]] {
                    painter.circle_filled(end, width * 0.5, color);
                }
            }
            painter.add(PathShape {
                points,
                closed: line.closed,
                fill: Color32::TRANSPARENT,
                stroke: Stroke::new(width, color).into(),
            });
        }
    }
}

struct Polyline {
    points: Vec<Pos2>,
    closed: bool,
}

/// Flattens the small subset of SVG path syntax that the icons use.
fn flatten(path: &str) -> Vec<Polyline> {
    let mut tokens = Tokens {
        s: path.as_bytes(),
        i: 0,
    };
    let mut out: Vec<Polyline> = Vec::new();
    let mut cur = pos2(0.0, 0.0);
    let mut start = cur;
    let mut pts: Vec<Pos2> = Vec::new();
    let mut cmd = b'M';
    let mut last_ctrl: Option<Pos2> = None;
    while let Some(c) = tokens.peek() {
        if c.is_ascii_alphabetic() {
            cmd = c;
            tokens.i += 1;
        }
        let rel = cmd.is_ascii_lowercase();
        let base = if rel { cur.to_vec2() } else { vec2(0.0, 0.0) };
        let mut ctrl = None;
        match cmd.to_ascii_uppercase() {
            b'M' => {
                if pts.len() > 1 {
                    out.push(Polyline {
                        points: std::mem::take(&mut pts),
                        closed: false,
                    });
                }
                cur = tokens.point() + base;
                start = cur;
                pts = vec![cur];
                cmd = if rel { b'l' } else { b'L' };
            }
            b'L' => {
                cur = tokens.point() + base;
                pts.push(cur);
            }
            b'H' => {
                cur.x = tokens.num() + base.x;
                pts.push(cur);
            }
            b'V' => {
                cur.y = tokens.num() + base.y;
                pts.push(cur);
            }
            b'C' | b'S' => {
                let a = if cmd.eq_ignore_ascii_case(&b'C') {
                    tokens.point() + base
                } else {
                    cur + (cur - last_ctrl.unwrap_or(cur))
                };
                let b = tokens.point() + base;
                let end = tokens.point() + base;
                for i in 1..=12 {
                    let t = i as f32 / 12.0;
                    let u = 1.0 - t;
                    let p = cur.to_vec2() * u.powi(3)
                        + a.to_vec2() * 3.0 * u * u * t
                        + b.to_vec2() * 3.0 * u * t * t
                        + end.to_vec2() * t.powi(3);
                    pts.push(p.to_pos2());
                }
                ctrl = Some(b);
                cur = end;
            }
            b'A' => {
                let r = tokens.num();
                tokens.num();
                tokens.num();
                let large = tokens.flag();
                let sweep = tokens.flag();
                let end = tokens.point() + base;
                arc(&mut pts, cur, end, r, large, sweep);
                cur = end;
            }
            _ => {
                if pts.last().is_some_and(|p| p.distance(start) < 0.01) {
                    pts.pop();
                }
                out.push(Polyline {
                    points: std::mem::take(&mut pts),
                    closed: true,
                });
                cur = start;
            }
        }
        last_ctrl = ctrl;
    }
    if pts.len() > 1 {
        out.push(Polyline {
            points: pts,
            closed: false,
        });
    }
    out
}

fn arc(pts: &mut Vec<Pos2>, from: Pos2, to: Pos2, r: f32, large: bool, sweep: bool) {
    let half = (to - from) * 0.5;
    let d2 = half.length_sq();
    let r = r.max(d2.sqrt());
    let mut h = ((r * r - d2) / d2).max(0.0).sqrt();
    if large == sweep {
        h = -h;
    }
    let center = from + half + vec2(-half.y, half.x) * h;
    let a0 = (from - center).angle();
    let mut delta = (to - center).angle() - a0;
    if sweep && delta <= 0.0 {
        delta += 2.0 * PI;
    } else if !sweep && delta >= 0.0 {
        delta -= 2.0 * PI;
    }
    let steps = ((delta.abs() / PI * 18.0).ceil() as usize).max(3);
    for i in 1..=steps {
        let a = a0 + delta * i as f32 / steps as f32;
        pts.push(center + vec2(a.cos(), a.sin()) * r);
    }
}

struct Tokens<'a> {
    s: &'a [u8],
    i: usize,
}

impl Tokens<'_> {
    fn peek(&mut self) -> Option<u8> {
        while matches!(self.s.get(self.i), Some(b' ' | b',')) {
            self.i += 1;
        }
        self.s.get(self.i).copied()
    }
    /// Arc flags may be written without a separator: "0 011.5".
    fn flag(&mut self) -> bool {
        let c = self.peek();
        self.i += 1;
        c == Some(b'1')
    }
    fn num(&mut self) -> f32 {
        self.peek();
        let start = self.i;
        let mut dot = false;
        while let Some(&c) = self.s.get(self.i) {
            let ok = c.is_ascii_digit()
                || (c == b'-' && self.i == start)
                || (c == b'.' && !std::mem::replace(&mut dot, true));
            if !ok {
                break;
            }
            self.i += 1;
        }
        std::str::from_utf8(&self.s[start..self.i])
            .ok()
            .and_then(|s| s.parse().ok())
            .unwrap_or(0.0)
    }
    fn point(&mut self) -> Pos2 {
        let x = self.num();
        pos2(x, self.num())
    }
}

/// Three stacked blocks: x, y, colour and opacity in the 24 by 24 logo box.
const LOGO: [(f32, f32, Color32, f32); 3] = [
    (2.0, 12.0, theme::ACCENT, 1.0),
    (13.0, 12.0, theme::ACCENT_HOVER, 0.55),
    (7.5, 3.0, theme::INK, 1.0),
];

pub fn logo(painter: &Painter, center: Pos2, size: f32) {
    let k = size / 24.0;
    let origin = center - vec2(12.0, 12.0) * k;
    for (x, y, color, opacity) in LOGO {
        let rect = Rect::from_min_size(origin + vec2(x, y) * k, egui::Vec2::splat(9.0 * k));
        painter.rect_filled(rect, Rounding::same(2.0 * k), theme::alpha(color, opacity));
    }
}

/// The same logo on a rounded dark tile, rasterised for the window and taskbar.
pub fn app_icon() -> IconData {
    const N: usize = 128;
    let coverage = |px: f32, py: f32, x: f32, y: f32, size: f32, r: f32| {
        let dx = (px - x - size / 2.0).abs() - size / 2.0 + r;
        let dy = (py - y - size / 2.0).abs() - size / 2.0 + r;
        let d = dx.max(0.0).hypot(dy.max(0.0)) + dx.max(dy).min(0.0) - r;
        (0.5 - d).clamp(0.0, 1.0)
    };
    let mut rgba = Vec::with_capacity(N * N * 4);
    let k = 96.0 / 24.0;
    for j in 0..N {
        for i in 0..N {
            let (px, py) = (i as f32 + 0.5, j as f32 + 0.5);
            let mut c = [0x14 as f32, 0x17 as f32, 0x1b as f32];
            for (x, y, color, opacity) in LOGO {
                let a = opacity * coverage(px, py, 16.0 + x * k, 16.0 + y * k, 9.0 * k, 2.0 * k);
                for (ch, v) in c.iter_mut().zip([color.r(), color.g(), color.b()]) {
                    *ch += (v as f32 - *ch) * a;
                }
            }
            rgba.extend(c.map(|v| v.round() as u8));
            rgba.push((coverage(px, py, 0.0, 0.0, N as f32, 28.0) * 255.0) as u8);
        }
    }
    IconData {
        rgba,
        width: N as u32,
        height: N as u32,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_icon_stays_inside_its_box() {
        use Icon::*;
        for icon in [
            Download,
            Star,
            Search,
            Check,
            Cross,
            Clock,
            Arrow,
            Back,
            ChevronDown,
            Shield,
            Box,
            Home,
            Settings,
            Grid,
            Phone,
            Monitor,
            Folder,
            External,
            Refresh,
            Alert,
            Info,
            Trash,
            Activity,
            Link,
            Sliders,
            Plus,
            Minus,
        ] {
            let lines = icon.lines();
            assert!(!lines.is_empty(), "{icon:?}");
            for p in lines.iter().flat_map(|l| &l.points) {
                assert!(
                    (1.0..=23.0).contains(&p.x) && (1.0..=23.0).contains(&p.y),
                    "{icon:?} {p:?}"
                );
            }
        }
    }
}
