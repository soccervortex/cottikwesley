//! "Obsidian Signal" design tokens. They mirror the ModPlatform website's
//! Tailwind palette and typography so the desktop app shares the same identity.
use eframe::egui::{
    self, text::LayoutJob, Color32, FontData, FontDefinitions, FontFamily, FontId, RichText,
    Rounding, Stroke, TextFormat,
};
use std::sync::atomic::{AtomicBool, Ordering};

pub const BG: Color32 = Color32::from_rgb(0x08, 0x09, 0x0b);
pub const SURFACE_1: Color32 = Color32::from_rgb(0x0f, 0x11, 0x14);
pub const SURFACE_2: Color32 = Color32::from_rgb(0x14, 0x17, 0x1b);
pub const SURFACE_3: Color32 = Color32::from_rgb(0x1a, 0x1e, 0x24);
pub const BORDER: Color32 = Color32::from_rgb(0x23, 0x27, 0x2e);
pub const BORDER_HOVER: Color32 = Color32::from_rgb(0x32, 0x38, 0x43);
pub const INK: Color32 = Color32::from_rgb(0xf4, 0xf5, 0xf7);
pub const SOFT: Color32 = Color32::from_rgb(0xc5, 0xca, 0xd3);
pub const MUTED: Color32 = Color32::from_rgb(0x8b, 0x92, 0xa0);
/// A step lighter than the website's dim tone: small text has to stay readable.
pub const DIM: Color32 = Color32::from_rgb(0x74, 0x7c, 0x8a);
pub const ACCENT: Color32 = Color32::from_rgb(0x6d, 0x78, 0xe0);
pub const ACCENT_HOVER: Color32 = Color32::from_rgb(0x8b, 0x95, 0xff);
pub const SUCCESS: Color32 = Color32::from_rgb(0x2f, 0xb4, 0x57);
pub const SUCCESS_HOVER: Color32 = Color32::from_rgb(0x3c, 0xc9, 0x65);
pub const WARNING: Color32 = Color32::from_rgb(0xe3, 0xa0, 0x3f);
pub const DANGER: Color32 = Color32::from_rgb(0xe8, 0x6a, 0x6a);

pub const RADIUS_MD: f32 = 7.0;
pub const RADIUS_LG: f32 = 12.0;
pub const RADIUS_XL: f32 = 16.0;

static REDUCED_MOTION: AtomicBool = AtomicBool::new(false);

pub fn set_reduced_motion(on: bool) {
    REDUCED_MOTION.store(on, Ordering::Relaxed);
}

pub fn motion() -> bool {
    !REDUCED_MOTION.load(Ordering::Relaxed)
}

/// `color` with the given opacity, 0 to 1.
pub fn alpha(color: Color32, a: f32) -> Color32 {
    color.gamma_multiply(a.clamp(0.0, 1.0))
}

pub fn mix(a: Color32, b: Color32, t: f32) -> Color32 {
    let t = t.clamp(0.0, 1.0);
    let l = |x: u8, y: u8| (x as f32 + (y as f32 - x as f32) * t).round() as u8;
    Color32::from_rgba_premultiplied(
        l(a.r(), b.r()),
        l(a.g(), b.g()),
        l(a.b(), b.b()),
        l(a.a(), b.a()),
    )
}

/// The website gives every game a hue. This is that hue in the app's tonal range.
pub fn hue(degrees: f32, saturation: f32, value: f32) -> Color32 {
    egui::ecolor::Hsva::new((degrees / 360.0).rem_euclid(1.0), saturation, value, 1.0).into()
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Weight {
    Regular,
    Medium,
    Semi,
    Bold,
}

pub fn font(size: f32, weight: Weight) -> FontId {
    let family = match weight {
        Weight::Regular => FontFamily::Proportional,
        Weight::Medium => FontFamily::Name("medium".into()),
        Weight::Semi => FontFamily::Name("semibold".into()),
        Weight::Bold => FontFamily::Name("bold".into()),
    };
    FontId::new(size, family)
}

pub fn text(s: impl Into<String>, size: f32, weight: Weight, color: Color32) -> RichText {
    RichText::new(s)
        .font(font(size, weight))
        .color(color)
        .line_height(Some((size * 1.45).round()))
}

/// Text with the website's tight heading tracking, or wide tracking for eyebrows.
pub fn tracked(s: &str, size: f32, weight: Weight, color: Color32, em: f32) -> LayoutJob {
    let mut job = LayoutJob::default();
    job.append(
        s,
        0.0,
        TextFormat {
            font_id: font(size, weight),
            color,
            extra_letter_spacing: em * size,
            ..Default::default()
        },
    );
    job
}

fn install_fonts(ctx: &egui::Context) {
    let mut fonts = FontDefinitions::default();
    let fallback = fonts.families[&FontFamily::Proportional].clone();
    for (name, bytes) in [
        ("inter", &include_bytes!("../assets/Inter-Regular.ttf")[..]),
        ("medium", &include_bytes!("../assets/Inter-Medium.ttf")[..]),
        (
            "semibold",
            &include_bytes!("../assets/Inter-SemiBold.ttf")[..],
        ),
        ("bold", &include_bytes!("../assets/Inter-Bold.ttf")[..]),
    ] {
        fonts
            .font_data
            .insert(name.into(), FontData::from_static(bytes));
        let mut chain = vec![name.to_string()];
        chain.extend(fallback.iter().cloned());
        let family = if name == "inter" {
            FontFamily::Proportional
        } else {
            FontFamily::Name(name.into())
        };
        fonts.families.insert(family, chain);
    }
    ctx.set_fonts(fonts);
}

pub fn apply(ctx: &egui::Context) {
    install_fonts(ctx);
    let mut v = egui::Visuals::dark();
    v.override_text_color = None;
    v.panel_fill = BG;
    v.window_fill = SURFACE_1;
    v.extreme_bg_color = Color32::from_rgb(0x0b, 0x0d, 0x10);
    v.faint_bg_color = SURFACE_2;
    v.window_stroke = Stroke::new(1.0_f32, BORDER_HOVER);
    v.window_rounding = Rounding::same(RADIUS_LG);
    v.menu_rounding = Rounding::same(RADIUS_LG);
    v.popup_shadow = egui::Shadow {
        offset: egui::vec2(0.0, 14.0),
        blur: 36.0,
        spread: 0.0,
        color: Color32::from_black_alpha(170),
    };
    v.window_shadow = v.popup_shadow;
    v.hyperlink_color = ACCENT_HOVER;
    v.selection.bg_fill = alpha(ACCENT, 0.45);
    v.selection.stroke = Stroke::new(1.0_f32, INK);
    v.text_cursor.stroke = Stroke::new(1.5_f32, ACCENT_HOVER);
    let set = |w: &mut egui::style::WidgetVisuals, bg: Color32, line: Color32, fg: Color32| {
        w.bg_fill = bg;
        w.weak_bg_fill = bg;
        w.bg_stroke = Stroke::new(1.0_f32, line);
        w.fg_stroke = Stroke::new(1.0_f32, fg);
        w.rounding = Rounding::same(RADIUS_MD);
        w.expansion = 0.0;
    };
    set(&mut v.widgets.noninteractive, SURFACE_1, BORDER, SOFT);
    set(&mut v.widgets.inactive, SURFACE_3, BORDER, SOFT);
    set(&mut v.widgets.hovered, BORDER_HOVER, BORDER_HOVER, INK);
    set(&mut v.widgets.active, ACCENT, ACCENT_HOVER, INK);
    set(&mut v.widgets.open, SURFACE_2, BORDER_HOVER, INK);
    ctx.set_visuals(v);

    ctx.style_mut(|s| {
        s.spacing.item_spacing = egui::vec2(8.0, 6.0);
        s.spacing.menu_margin = egui::Margin::same(6.0);
        s.spacing.scroll = egui::style::ScrollStyle {
            bar_width: 8.0,
            floating: true,
            floating_allocated_width: 0.0,
            foreground_color: false,
            ..egui::style::ScrollStyle::floating()
        };
        s.interaction.selectable_labels = false;
        s.url_in_tooltip = true;
        use egui::TextStyle::*;
        s.text_styles = [
            (Small, font(12.0, Weight::Regular)),
            (Body, font(14.0, Weight::Regular)),
            (Button, font(13.5, Weight::Semi)),
            (Heading, font(18.0, Weight::Bold)),
            (Monospace, FontId::new(12.5, FontFamily::Monospace)),
        ]
        .into();
    });
}

/// Applies the settings that can change while the app runs.
pub fn apply_preferences(ctx: &egui::Context, compact: bool, reduced_motion: bool) {
    set_reduced_motion(reduced_motion);
    ctx.set_zoom_factor(if compact { 0.9 } else { 1.0 });
    ctx.style_mut(|s| s.animation_time = if reduced_motion { 0.0 } else { 0.16 });
}
