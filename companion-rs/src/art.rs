//! Painting helpers egui does not ship: gradients on rounded shapes, soft glows,
//! cover-cropped images and the moving details.
use crate::images::Images;
use crate::theme::{self, alpha, mix, Weight};
use eframe::egui::{
    epaint::{Mesh, RectShape},
    pos2, vec2, Align2, Color32, Painter, Pos2, Rect, Rounding, Shape, Stroke, TextureHandle, Ui,
    Vec2,
};
use std::f32::consts::PI;

/// Seconds since start, and keeps the animation going while the window has focus.
/// Frozen when motion is reduced.
pub fn clock(ui: &Ui) -> f32 {
    if !theme::motion() {
        return 0.0;
    }
    let (time, focused) = ui.input(|i| (i.time, i.focused));
    ui.ctx()
        .request_repaint_after(std::time::Duration::from_millis(if focused {
            33
        } else {
            500
        }));
    (time % 3600.0) as f32
}

fn outline(rect: Rect, r: Rounding) -> Vec<Pos2> {
    let max = rect.width().min(rect.height()) / 2.0;
    let mut pts = Vec::with_capacity(40);
    for (corner, radius, from) in [
        (rect.left_top(), r.nw, PI),
        (rect.right_top(), r.ne, 1.5 * PI),
        (rect.right_bottom(), r.se, 0.0),
        (rect.left_bottom(), r.sw, 0.5 * PI),
    ] {
        let radius = radius.min(max);
        let sx = if corner.x == rect.left() { 1.0 } else { -1.0 };
        let sy = if corner.y == rect.top() { 1.0 } else { -1.0 };
        let c = corner + vec2(sx, sy) * radius;
        let steps = if radius < 0.5 { 0 } else { 8 };
        for i in 0..=steps {
            let a = from + 0.5 * PI * i as f32 / steps.max(1) as f32;
            pts.push(c + vec2(a.cos(), a.sin()) * radius);
        }
    }
    pts
}

/// Linear gradient across a rounded rectangle, `from` at the start of `dir`.
pub fn gradient(p: &Painter, rect: Rect, r: Rounding, dir: Vec2, from: Color32, to: Color32) {
    p.add(gradient_shape(rect, r, dir, from, to));
}

fn gradient_shape(rect: Rect, r: Rounding, dir: Vec2, from: Color32, to: Color32) -> Shape {
    let dir = dir.normalized();
    let half = (rect.width() * dir.x.abs() + rect.height() * dir.y.abs()) / 2.0;
    let at = |q: Pos2| {
        let t = (q - rect.center()).dot(dir) / (2.0 * half.max(0.1)) + 0.5;
        mix(from, to, t)
    };
    let pts = outline(rect, r);
    let mut mesh = Mesh::default();
    mesh.colored_vertex(rect.center(), at(rect.center()));
    for q in &pts {
        mesh.colored_vertex(*q, at(*q));
    }
    let n = pts.len() as u32;
    for i in 0..n {
        mesh.add_triangle(0, 1 + i, 1 + (i + 1) % n);
    }
    Shape::mesh(mesh)
}

/// Soft radial light, strongest in the middle.
pub fn glow(p: &Painter, center: Pos2, radius: Vec2, color: Color32, strength: f32) {
    const RINGS: usize = 14;
    const SEGMENTS: usize = 48;
    let mut mesh = Mesh::default();
    mesh.colored_vertex(center, alpha(color, strength));
    for ring in 1..=RINGS {
        let t = ring as f32 / RINGS as f32;
        let fall = (1.0 - t * t).powi(2);
        for s in 0..SEGMENTS {
            let a = 2.0 * PI * s as f32 / SEGMENTS as f32;
            mesh.colored_vertex(
                center + vec2(a.cos(), a.sin()) * t * radius,
                alpha(color, strength * fall),
            );
        }
    }
    let idx = |ring: usize, s: usize| (1 + (ring - 1) * SEGMENTS + s % SEGMENTS) as u32;
    for s in 0..SEGMENTS {
        mesh.add_triangle(0, idx(1, s), idx(1, s + 1));
        for ring in 1..RINGS {
            mesh.add_triangle(idx(ring, s), idx(ring + 1, s), idx(ring + 1, s + 1));
            mesh.add_triangle(idx(ring, s), idx(ring + 1, s + 1), idx(ring, s + 1));
        }
    }
    p.add(Shape::mesh(mesh));
}

/// A glow that stays inside a rounded shape. `at` may lie outside of it.
pub fn light(
    p: &Painter,
    rect: Rect,
    r: Rounding,
    at: Pos2,
    radius: Vec2,
    color: Color32,
    strength: f32,
) {
    const RINGS: usize = 18;
    let shade = |q: Pos2| {
        let d = (q - at) / radius;
        let t = d.length().min(1.0);
        alpha(color, strength * (1.0 - t * t).powi(2))
    };
    // Rays run from the brightest point inside the shape to its outline.
    let core = at.clamp(rect.min + Vec2::splat(1.0), rect.max - Vec2::splat(1.0));
    let core = core + (rect.center() - core) * 0.04;
    let mut edge = Vec::new();
    let corners = outline(rect, r);
    for (i, a) in corners.iter().enumerate() {
        let b = corners[(i + 1) % corners.len()];
        let n = ((b - *a).length() / 24.0).ceil().max(1.0) as usize;
        edge.extend((0..n).map(|k| *a + (b - *a) * (k as f32 / n as f32)));
    }
    let n = edge.len();
    let mut mesh = Mesh::default();
    mesh.colored_vertex(core, shade(core));
    for ring in 1..=RINGS {
        let t = ring as f32 / RINGS as f32;
        for e in &edge {
            let q = core + (*e - core) * t;
            mesh.colored_vertex(q, shade(q));
        }
    }
    let idx = |ring: usize, s: usize| (1 + (ring - 1) * n + s % n) as u32;
    for s in 0..n {
        mesh.add_triangle(0, idx(1, s), idx(1, s + 1));
        for ring in 1..RINGS {
            mesh.add_triangle(idx(ring, s), idx(ring + 1, s), idx(ring + 1, s + 1));
            mesh.add_triangle(idx(ring, s), idx(ring + 1, s + 1), idx(ring, s + 1));
        }
    }
    p.add(Shape::mesh(mesh));
}

/// Blurred shape under a raised or lit element.
pub fn shadow(p: &Painter, rect: Rect, radius: f32, blur: f32, color: Color32) {
    p.add(shadow_shape(rect, radius, blur, color));
}

fn shadow_shape(rect: Rect, radius: f32, blur: f32, color: Color32) -> Shape {
    RectShape::filled(rect, Rounding::same(radius), color)
        .with_blur_width(blur)
        .into()
}

/// The window backdrop: two lights from the website's hero.
pub fn backdrop(p: &Painter, rect: Rect) {
    p.rect_filled(rect, 0.0, theme::BG);
    let w = rect.width();
    glow(
        p,
        rect.left_top() + vec2(w * 0.14, -70.0),
        vec2(w * 0.62, 470.0),
        theme::ACCENT,
        0.20,
    );
    glow(
        p,
        rect.right_top() + vec2(20.0, -40.0),
        vec2(w * 0.42, 340.0),
        theme::SUCCESS,
        0.085,
    );
}

/// Card surface: light falling from the top, a hairline border and a lit top edge.
/// `hover` runs from 0 to 1.
pub fn surface(p: &Painter, rect: Rect, radius: f32, hover: f32) {
    p.extend(surface_shapes(rect, radius, hover));
}

pub fn surface_shapes(rect: Rect, radius: f32, hover: f32) -> Vec<Shape> {
    let mut out = Vec::with_capacity(5);
    if hover > 0.0 {
        out.push(shadow_shape(
            rect.translate(vec2(0.0, 10.0)).shrink(6.0),
            radius,
            34.0,
            Color32::from_black_alpha((hover * 150.0) as u8),
        ));
        out.push(shadow_shape(
            rect.shrink(2.0),
            radius,
            26.0,
            alpha(theme::ACCENT, hover * 0.16),
        ));
    }
    out.push(gradient_shape(
        rect,
        Rounding::same(radius),
        vec2(0.0, 1.0),
        mix(
            Color32::from_rgb(0x15, 0x18, 0x1d),
            theme::SURFACE_3,
            hover * 0.7,
        ),
        mix(Color32::from_rgb(0x0d, 0x0f, 0x12), theme::SURFACE_1, hover),
    ));
    out.push(Shape::rect_stroke(
        rect.shrink(0.5),
        radius,
        Stroke::new(1.0_f32, mix(theme::BORDER, theme::BORDER_HOVER, hover)),
    ));
    out.push(top_light(rect, radius, 0.07 + hover * 0.08));
    out
}

/// One bright pixel row along the top edge, fading out to the corners.
pub fn top_light(rect: Rect, radius: f32, strength: f32) -> Shape {
    let y = rect.top() + 1.0;
    let (l, r) = (rect.left() + radius, rect.right() - radius);
    let white = alpha(Color32::WHITE, strength);
    let mut mesh = Mesh::default();
    for (x, c) in [
        (l, Color32::TRANSPARENT),
        ((l + r) / 2.0, white),
        (r, Color32::TRANSPARENT),
    ] {
        mesh.colored_vertex(pos2(x, y), c);
        mesh.colored_vertex(pos2(x, y + 1.0), c);
    }
    for i in [0, 2] {
        mesh.add_triangle(i, i + 1, i + 2);
        mesh.add_triangle(i + 1, i + 2, i + 3);
    }
    Shape::mesh(mesh)
}

/// Image scaled to cover `rect`, cropped around the middle. `zoom` is 1 or a bit more.
pub fn cover(p: &Painter, rect: Rect, r: Rounding, tex: &TextureHandle, zoom: f32, tint: Color32) {
    let s = tex.size_vec2();
    let k = (rect.width() / s.x).max(rect.height() / s.y) * zoom;
    let part = vec2(rect.width() / (s.x * k), rect.height() / (s.y * k));
    let uv = Rect::from_center_size(pos2(0.5, 0.5), part);
    p.add(Shape::Rect(RectShape {
        rect,
        rounding: r,
        fill: tint,
        stroke: Stroke::NONE,
        blur_width: 0.0,
        fill_texture_id: tex.id(),
        uv,
    }));
}

/// Stable hue for anything the server gives no colour for.
pub fn hue_of(name: &str) -> f32 {
    let sum = name
        .bytes()
        .fold(7u32, |h, b| h.wrapping_mul(31).wrapping_add(b as u32));
    (sum % 360) as f32
}

/// Square icon. Shows the initial on a hue gradient until the real one is loaded.
pub fn tile(ui: &Ui, images: &mut Images, rect: Rect, path: Option<&str>, name: &str, hue: f32) {
    let p = ui.painter();
    let radius = (rect.width() * 0.24).min(16.0);
    let image = images.get(path, 192);
    let fade = image.as_ref().map_or(0.0, |i| i.1.min(1.0));
    if fade < 1.0 {
        gradient(
            p,
            rect,
            Rounding::same(radius),
            vec2(1.0, 1.0),
            theme::hue(hue, 0.55, 0.62),
            theme::hue(hue + 28.0, 0.70, 0.26),
        );
        if let Some(c) = name.chars().find(|c| c.is_alphanumeric()) {
            p.text(
                rect.center(),
                Align2::CENTER_CENTER,
                c.to_uppercase(),
                theme::font(rect.width() * 0.46, Weight::Bold),
                alpha(Color32::WHITE, 0.92 * (1.0 - fade)),
            );
        }
    }
    if let Some((tex, _)) = image {
        if fade < 1.0 {
            ui.ctx().request_repaint();
        } else {
            p.rect_filled(rect, radius, theme::SURFACE_2);
        }
        cover(
            p,
            rect,
            Rounding::same(radius),
            &tex,
            1.0,
            alpha(Color32::WHITE, fade),
        );
    }
    p.rect_stroke(
        rect.shrink(0.5),
        radius,
        Stroke::new(1.0_f32, alpha(Color32::WHITE, 0.12)),
    );
}

/// Wide art. Falls back to a hue gradient with diagonal light when there is none.
pub fn banner(
    ui: &Ui,
    images: &mut Images,
    rect: Rect,
    r: Rounding,
    path: Option<&str>,
    hue: f32,
    zoom: f32,
) {
    let p = ui.painter();
    let image = images.get(path, 900);
    let fade = image.as_ref().map_or(0.0, |i| i.1.min(1.0));
    if fade < 1.0 {
        gradient(
            p,
            rect,
            r,
            vec2(1.0, 0.7),
            theme::hue(hue, 0.55, 0.28),
            theme::hue(hue + 40.0, 0.60, 0.11),
        );
        light(
            p,
            rect,
            r,
            rect.left_top() + vec2(rect.width() * 0.22, 0.0),
            vec2(rect.width() * 0.5, rect.height()),
            theme::hue(hue - 14.0, 0.45, 0.8),
            0.22,
        );
    }
    if let Some((tex, _)) = image {
        if fade < 1.0 {
            ui.ctx().request_repaint();
        }
        cover(p, rect, r, &tex, zoom, alpha(Color32::WHITE, fade));
    }
}

/// Status light with a slow ripple when `live`.
pub fn pulse(ui: &Ui, center: Pos2, color: Color32, live: bool) {
    let p = ui.painter();
    if live {
        let t = (clock(ui) / 2.2).fract();
        if theme::motion() {
            p.circle_filled(
                center,
                3.5 + t * 6.5,
                alpha(color, (1.0 - t).powi(2) * 0.45),
            );
        }
    }
    p.circle_filled(center, 3.5, color);
}

/// Spinner in the app's own style.
pub fn spinner(ui: &Ui, center: Pos2, radius: f32, color: Color32) {
    let t = clock(ui);
    let p = ui.painter();
    p.circle_stroke(center, radius, Stroke::new(2.0_f32, alpha(color, 0.18)));
    let pts: Vec<Pos2> = (0..=20)
        .map(|i| {
            let a = t * 5.2 + i as f32 / 20.0 * 1.7;
            center + vec2(a.cos(), a.sin()) * radius
        })
        .collect();
    p.add(Shape::line(pts, Stroke::new(2.0_f32, color)));
}

/// Progress track with a glowing head. `fraction` None means the size is unknown.
pub fn progress(ui: &Ui, rect: Rect, fraction: Option<f32>, color: Color32) {
    let p = ui.painter();
    let r = rect.height() / 2.0;
    p.rect_filled(rect, r, alpha(Color32::WHITE, 0.07));
    let t = clock(ui);
    let fill = match fraction {
        Some(f) => Rect::from_min_size(
            rect.min,
            vec2(
                (rect.width() * f.clamp(0.0, 1.0)).max(rect.height()),
                rect.height(),
            ),
        ),
        None => {
            let w = rect.width() * 0.28;
            let x = rect.left() + (rect.width() + w) * (t / 1.6).fract() - w;
            Rect::from_min_size(pos2(x, rect.top()), vec2(w, rect.height())).intersect(rect)
        }
    };
    if !fill.is_positive() {
        return;
    }
    shadow(p, fill, r, 12.0, alpha(color, 0.45));
    gradient(
        p,
        fill,
        Rounding::same(r),
        vec2(1.0, 0.0),
        mix(color, theme::BG, 0.25),
        mix(color, Color32::WHITE, 0.18),
    );
    if theme::motion() && fraction.is_some() {
        let clip = p.with_clip_rect(fill.intersect(p.clip_rect()));
        let x = fill.left() - 60.0 + (fill.width() + 120.0) * (t / 1.9).fract();
        sweep(&clip, rect, x, 30.0, 0.35);
    }
}

/// Band of light at `x`, used by buttons, progress bars and skeletons.
pub fn sweep(p: &Painter, rect: Rect, x: f32, half: f32, strength: f32) {
    let lean = rect.height() * 0.35;
    let white = alpha(Color32::WHITE, strength);
    let mut mesh = Mesh::default();
    for (dx, c) in [
        (-half, Color32::TRANSPARENT),
        (0.0, white),
        (half, Color32::TRANSPARENT),
    ] {
        mesh.colored_vertex(pos2(x + dx + lean, rect.top()), c);
        mesh.colored_vertex(pos2(x + dx - lean, rect.bottom()), c);
    }
    for i in [0, 2] {
        mesh.add_triangle(i, i + 1, i + 2);
        mesh.add_triangle(i + 1, i + 2, i + 3);
    }
    p.add(Shape::mesh(mesh));
}

pub fn skeleton(ui: &Ui, rect: Rect, radius: f32) {
    let p = ui.painter();
    p.rect_filled(rect, radius, theme::SURFACE_2);
    if theme::motion() {
        let clip = p.with_clip_rect(rect.intersect(p.clip_rect()));
        let span = ui.ctx().screen_rect();
        let x = span.left() - 200.0 + (span.width() + 400.0) * (clock(ui) / 1.7).fract();
        sweep(&clip, rect, x, 130.0, 0.05);
    }
}
