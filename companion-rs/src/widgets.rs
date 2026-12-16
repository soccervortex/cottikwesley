//! Themed controls shared by every screen. All of them size themselves from the
//! real text layout, animate on hover and show a ring for keyboard focus.
use crate::art;
use crate::icons::Icon;
use crate::images::Images;
use crate::theme::{self, alpha, mix, Weight};
use eframe::egui::{
    self, pos2, text::TextWrapping, vec2, Align, Align2, Color32, CursorIcon, Galley, Id, Layout,
    Margin, PopupCloseBehavior, Pos2, Rect, Response, Rounding, ScrollArea, Sense, Shape, Stroke,
    TextEdit, Ui, UiBuilder, Vec2, WidgetInfo, WidgetType,
};
use std::sync::Arc;

// ----- text -----

/// Lays text out in at most `rows` lines of `width`, ending in an ellipsis when cut.
pub fn clamp(
    ui: &Ui,
    s: &str,
    size: f32,
    weight: Weight,
    color: Color32,
    width: f32,
    rows: usize,
) -> Arc<Galley> {
    let mut job = theme::tracked(s, size, weight, color, 0.0);
    job.wrap = TextWrapping {
        max_width: width.max(1.0),
        max_rows: rows,
        break_anywhere: rows == 1,
        overflow_character: Some('\u{2026}'),
    };
    if rows > 1 {
        for section in &mut job.sections {
            section.format.line_height = Some(size * 1.5);
        }
    }
    ui.fonts(|f| f.layout_job(job))
}

/// One line, painted with its vertical middle on `pos.y`. Returns the width used.
pub fn line(
    ui: &Ui,
    pos: Pos2,
    s: &str,
    size: f32,
    weight: Weight,
    color: Color32,
    width: f32,
) -> f32 {
    let g = clamp(ui, s, size, weight, color, width, 1);
    let used = g.size().x;
    ui.painter()
        .galley(pos - vec2(0.0, g.size().y / 2.0), g, color);
    used
}

pub fn eyebrow(ui: &mut Ui, s: &str) {
    ui.label(theme::tracked(
        &s.to_uppercase(),
        11.5,
        Weight::Semi,
        theme::ACCENT_HOVER,
        0.08,
    ));
}

pub fn h2(ui: &mut Ui, s: &str) {
    ui.label(theme::tracked(s, 17.0, Weight::Bold, theme::INK, -0.015));
}

pub fn muted(ui: &mut Ui, s: &str) {
    ui.label(theme::text(s, 13.5, Weight::Regular, theme::MUTED));
}

/// Page title block. `right` is laid out from the right edge inwards.
pub fn page_header(ui: &mut Ui, label: &str, title: &str, lede: &str, right: impl FnOnce(&mut Ui)) {
    ui.horizontal(|ui| {
        ui.vertical(|ui| {
            ui.spacing_mut().item_spacing.y = 5.0;
            eyebrow(ui, label);
            ui.label(theme::tracked(
                title,
                29.0,
                Weight::Bold,
                theme::INK,
                -0.027,
            ));
            ui.label(theme::text(lede, 14.5, Weight::Regular, theme::MUTED));
        });
        ui.with_layout(Layout::right_to_left(Align::Max), right);
    });
    ui.add_space(24.0);
}

pub fn section_header(ui: &mut Ui, title: &str, note: &str, right: impl FnOnce(&mut Ui)) {
    ui.horizontal(|ui| {
        ui.set_min_height(32.0);
        h2(ui, title);
        if !note.is_empty() {
            ui.add_space(2.0);
            ui.label(theme::text(note, 13.0, Weight::Medium, theme::DIM));
        }
        ui.with_layout(Layout::right_to_left(Align::Center), right);
    });
    ui.add_space(8.0);
}

// ----- interaction helpers -----

/// Hover amount from 0 to 1, animated.
pub fn hover(ui: &Ui, r: &Response) -> f32 {
    let on = r.hovered() || r.has_focus();
    ui.ctx().animate_bool_with_time(r.id.with("hover"), on, {
        if theme::motion() {
            0.16
        } else {
            0.0
        }
    })
}

pub fn focus_ring(ui: &Ui, r: &Response, rect: Rect, radius: f32) {
    if r.has_focus() {
        ui.painter().rect_stroke(
            rect.expand(2.5),
            radius + 2.5,
            Stroke::new(2.0_f32, alpha(theme::ACCENT_HOVER, 0.8)),
        );
    }
}

fn name(r: &Response, kind: WidgetType, label: &str) {
    r.widget_info(|| WidgetInfo::labeled(kind, true, label));
}

/// Makes a whole rect clickable. Widgets added later on top of it keep their own clicks.
pub fn click_area(ui: &Ui, rect: Rect, id: Id, label: &str) -> Response {
    let r = ui
        .interact(rect, id, Sense::click())
        .on_hover_cursor(CursorIcon::PointingHand);
    name(&r, WidgetType::Button, label);
    r
}

/// Places widgets inside an exact rect without moving the parent's cursor.
pub fn inside<R>(ui: &mut Ui, rect: Rect, layout: Layout, add: impl FnOnce(&mut Ui) -> R) -> R {
    let mut child = ui.new_child(UiBuilder::new().max_rect(rect).layout(layout));
    add(&mut child)
}

/// Reserves `height` points over the full width.
pub fn block(ui: &mut Ui, height: f32) -> Rect {
    let width = ui.available_width();
    ui.allocate_exact_size(vec2(width, height), Sense::hover())
        .0
}

/// Equal cells in as many columns as fit. Cells outside the view are skipped.
pub fn grid(
    ui: &mut Ui,
    count: usize,
    min_width: f32,
    max_cols: usize,
    height: f32,
    mut cell: impl FnMut(&mut Ui, usize, Rect),
) {
    const GAP: f32 = 14.0;
    if count == 0 {
        return;
    }
    let width = ui.available_width();
    let cols = (((width + GAP) / (min_width + GAP)) as usize).clamp(1, max_cols);
    let cell_w = (width - GAP * (cols - 1) as f32) / cols as f32;
    let rows = count.div_ceil(cols);
    let area = block(ui, rows as f32 * (height + GAP) - GAP);
    for i in 0..count {
        let rect = Rect::from_min_size(
            area.min
                + vec2(
                    (i % cols) as f32 * (cell_w + GAP),
                    (i / cols) as f32 * (height + GAP),
                ),
            vec2(cell_w, height),
        );
        if ui.is_rect_visible(rect.expand(40.0)) {
            cell(ui, i, rect);
        }
    }
}

// ----- containers -----

/// Card around content of unknown height.
pub fn card<R>(ui: &mut Ui, pad: f32, add: impl FnOnce(&mut Ui) -> R) -> R {
    let at = ui.painter().add(Shape::Noop);
    let out = egui::Frame::none()
        .inner_margin(Margin::same(pad))
        .show(ui, |ui| {
            ui.set_min_width(ui.available_width());
            add(ui)
        });
    ui.painter().set(
        at,
        Shape::Vec(art::surface_shapes(
            out.response.rect,
            theme::RADIUS_LG,
            0.0,
        )),
    );
    out.inner
}

pub fn divider(ui: &mut Ui) {
    let rect = block(ui, 1.0);
    ui.painter().rect_filled(rect, 0.0, theme::BORDER);
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Tone {
    Success,
    Warning,
    Danger,
    Accent,
    Neutral,
}

impl Tone {
    pub fn color(self) -> Color32 {
        match self {
            Tone::Success => theme::SUCCESS_HOVER,
            Tone::Warning => theme::WARNING,
            Tone::Danger => theme::DANGER,
            Tone::Accent => theme::ACCENT_HOVER,
            Tone::Neutral => theme::MUTED,
        }
    }
}

/// Status pill. Returns its rect.
pub fn pill(ui: &mut Ui, label: &str, tone: Tone, icon: Option<Icon>) -> Rect {
    let width = pill_width(ui, label, icon);
    let (rect, _) = ui.allocate_exact_size(vec2(width, 24.0), Sense::hover());
    pill_at(ui, rect.left_center(), label, tone, icon);
    rect
}

pub fn pill_width(ui: &Ui, label: &str, icon: Option<Icon>) -> f32 {
    let g = clamp(ui, label, 12.0, Weight::Semi, theme::INK, 400.0, 1);
    g.size().x + 20.0 + if icon.is_some() { 17.0 } else { 0.0 }
}

pub fn pill_at(ui: &Ui, left: Pos2, label: &str, tone: Tone, icon: Option<Icon>) -> f32 {
    let width = pill_width(ui, label, icon);
    let rect = Rect::from_min_size(left - vec2(0.0, 12.0), vec2(width, 24.0));
    let color = tone.color();
    let (fill, edge) = if tone == Tone::Neutral {
        (alpha(Color32::WHITE, 0.05), theme::BORDER_HOVER)
    } else {
        (alpha(color, 0.13), alpha(color, 0.32))
    };
    let p = ui.painter();
    p.rect(rect.shrink(0.5), 12.0, fill, Stroke::new(1.0_f32, edge));
    let mut x = rect.left() + 10.0;
    if let Some(icon) = icon {
        icon.paint(p, pos2(x + 6.0, rect.center().y), 13.0, color);
        x += 17.0;
    }
    let text = if tone == Tone::Neutral {
        theme::SOFT
    } else {
        mix(color, Color32::WHITE, 0.25)
    };
    line(
        ui,
        pos2(x, rect.center().y),
        label,
        12.0,
        Weight::Semi,
        text,
        400.0,
    );
    width
}

/// Coloured rounded square with an icon in it.
pub fn icon_chip(ui: &Ui, rect: Rect, icon: Icon, color: Color32) {
    let p = ui.painter();
    let r = rect.width() * 0.28;
    art::gradient(
        p,
        rect,
        Rounding::same(r),
        vec2(0.6, 1.0),
        alpha(color, 0.34),
        alpha(color, 0.10),
    );
    p.rect_stroke(
        rect.shrink(0.5),
        r,
        Stroke::new(1.0_f32, alpha(color, 0.38)),
    );
    icon.paint(
        p,
        rect.center(),
        rect.width() * 0.53,
        mix(color, Color32::WHITE, 0.35),
    );
}

// ----- buttons -----

#[derive(Clone, Copy, PartialEq, Eq)]
enum Kind {
    Primary,
    Ghost,
    Danger,
}

pub struct Btn<'a> {
    label: &'a str,
    icon: Option<Icon>,
    trailing: bool,
    kind: Kind,
    small: bool,
    tall: bool,
    full: bool,
    busy: bool,
}

impl<'a> Btn<'a> {
    fn new(label: &'a str, kind: Kind) -> Self {
        Self {
            label,
            icon: None,
            trailing: false,
            kind,
            small: false,
            tall: false,
            full: false,
            busy: false,
        }
    }
    pub fn primary(label: &'a str) -> Self {
        Self::new(label, Kind::Primary)
    }
    pub fn ghost(label: &'a str) -> Self {
        Self::new(label, Kind::Ghost)
    }
    pub fn danger(label: &'a str) -> Self {
        Self::new(label, Kind::Danger)
    }
    pub fn icon(mut self, icon: Icon) -> Self {
        self.icon = Some(icon);
        self
    }
    /// Puts the icon behind the label.
    pub fn trailing(mut self) -> Self {
        self.trailing = true;
        self
    }
    pub fn small(mut self) -> Self {
        self.small = true;
        self
    }
    /// As high as the large search field.
    pub fn tall(mut self) -> Self {
        self.tall = true;
        self
    }
    /// Uses the whole available width.
    pub fn full(mut self) -> Self {
        self.full = true;
        self
    }
    /// Shows a spinner and ignores clicks.
    pub fn busy(mut self, busy: bool) -> Self {
        self.busy = busy;
        self
    }

    /// Draws the button and returns true when it was pressed.
    pub fn show(self, ui: &mut Ui) -> bool {
        let (h, size, pad) = if self.small {
            (32.0, 13.0, 12.0)
        } else if self.tall {
            (48.0, 14.0, 20.0)
        } else {
            (40.0, 13.5, 17.0)
        };
        let galley = clamp(
            ui,
            self.label,
            size,
            Weight::Semi,
            Color32::PLACEHOLDER,
            600.0,
            1,
        );
        let has_icon = self.icon.is_some() || self.busy;
        let content = galley.size().x + if has_icon { 23.0 } else { 0.0 };
        let width = if self.full {
            ui.available_width()
        } else {
            content + pad * 2.0
        };
        let sense = if self.busy {
            Sense::hover()
        } else {
            Sense::click()
        };
        let (rect, r) = ui.allocate_exact_size(vec2(width, h), sense);
        name(&r, WidgetType::Button, self.label);
        let hov = if self.busy { 0.0 } else { hover(ui, &r) };
        let down = r.is_pointer_button_down_on();
        let body = if down { rect.shrink(1.0) } else { rect };
        let radius = theme::RADIUS_MD + 1.0;
        let p = ui.painter();
        let text = match self.kind {
            Kind::Primary => {
                let base = mix(theme::ACCENT, theme::ACCENT_HOVER, hov * 0.75);
                art::shadow(
                    p,
                    body.translate(vec2(0.0, 4.0)).shrink(3.0),
                    radius,
                    18.0,
                    alpha(theme::ACCENT, 0.28 + hov * 0.32),
                );
                art::gradient(
                    p,
                    body,
                    Rounding::same(radius),
                    vec2(0.0, 1.0),
                    mix(base, Color32::WHITE, 0.10),
                    mix(base, Color32::BLACK, 0.12),
                );
                p.rect_stroke(
                    body.shrink(0.5),
                    radius,
                    Stroke::new(1.0_f32, alpha(Color32::WHITE, 0.16)),
                );
                p.add(art::top_light(body, radius, 0.40));
                if hov > 0.0 && hov < 1.0 && r.hovered() {
                    let clip = p.with_clip_rect(body.intersect(p.clip_rect()));
                    let x = body.left() - 30.0 + (body.width() + 60.0) * hov;
                    art::sweep(&clip, body, x, 34.0, 0.28);
                }
                Color32::WHITE
            }
            Kind::Ghost => {
                p.rect(
                    body.shrink(0.5),
                    radius,
                    mix(alpha(Color32::WHITE, 0.025), theme::SURFACE_3, hov),
                    Stroke::new(1.0_f32, mix(theme::BORDER_HOVER, theme::DIM, hov * 0.6)),
                );
                p.add(art::top_light(body, radius, 0.06));
                mix(theme::SOFT, theme::INK, hov)
            }
            Kind::Danger => {
                p.rect(
                    body.shrink(0.5),
                    radius,
                    alpha(theme::DANGER, 0.10 + hov * 0.14),
                    Stroke::new(1.0_f32, alpha(theme::DANGER, 0.40 + hov * 0.35)),
                );
                mix(theme::DANGER, Color32::WHITE, 0.3)
            }
        };
        let mut x = body.center().x - content / 2.0;
        let y = body.center().y;
        let shift = if self.trailing { hov * 2.0 } else { 0.0 };
        let icon_x = if self.trailing {
            x + galley.size().x + 15.0 + shift
        } else {
            x + 7.5
        };
        if self.busy {
            art::spinner(ui, pos2(icon_x, y), 6.0, text);
        } else if let Some(icon) = self.icon {
            icon.paint(p, pos2(icon_x, y), 16.0, text);
        }
        if has_icon && !self.trailing {
            x += 23.0;
        }
        p.galley_with_override_text_color(pos2(x, y - galley.size().y / 2.0), galley, text);
        focus_ring(ui, &r, rect, radius);
        r.on_hover_cursor(CursorIcon::PointingHand).clicked()
    }
}

/// Square icon-only button with a tooltip, which is also its accessible name.
pub fn icon_button(ui: &mut Ui, icon: Icon, tip: &str) -> bool {
    let (rect, r) = ui.allocate_exact_size(Vec2::splat(32.0), Sense::click());
    name(&r, WidgetType::Button, tip);
    let hov = hover(ui, &r);
    let p = ui.painter();
    p.rect(
        rect.shrink(0.5),
        theme::RADIUS_MD,
        alpha(theme::SURFACE_3, hov),
        Stroke::new(1.0_f32, alpha(theme::BORDER_HOVER, hov)),
    );
    icon.paint(p, rect.center(), 16.0, mix(theme::MUTED, theme::INK, hov));
    focus_ring(ui, &r, rect, theme::RADIUS_MD);
    r.on_hover_cursor(CursorIcon::PointingHand)
        .on_hover_text(tip)
        .clicked()
}

/// Text link in the accent colour.
pub fn link(ui: &mut Ui, label: &str) -> bool {
    let g = clamp(
        ui,
        label,
        13.5,
        Weight::Semi,
        Color32::PLACEHOLDER,
        500.0,
        1,
    );
    let (rect, r) = ui.allocate_exact_size(g.size() + vec2(0.0, 4.0), Sense::click());
    name(&r, WidgetType::Link, label);
    let hov = hover(ui, &r);
    let color = mix(theme::ACCENT_HOVER, theme::INK, hov * 0.7);
    let p = ui.painter();
    p.galley_with_override_text_color(rect.min, g, color);
    p.hline(
        rect.left()..=rect.left() + rect.width() * hov,
        rect.bottom() - 2.0,
        Stroke::new(1.0_f32, color),
    );
    focus_ring(ui, &r, rect, 3.0);
    r.on_hover_cursor(CursorIcon::PointingHand).clicked()
}

pub fn toggle(ui: &mut Ui, on: &mut bool, label: &str) -> bool {
    let (rect, r) = ui.allocate_exact_size(vec2(42.0, 24.0), Sense::click());
    if r.clicked() {
        *on = !*on;
    }
    let state = *on;
    r.widget_info(|| WidgetInfo::selected(WidgetType::Checkbox, true, state, label));
    let t = ui.ctx().animate_bool(r.id, *on);
    let hov = hover(ui, &r);
    let p = ui.painter();
    if t > 0.0 {
        art::shadow(
            p,
            rect.shrink(2.0),
            12.0,
            14.0,
            alpha(theme::ACCENT, 0.45 * t),
        );
    }
    p.rect(
        rect.shrink(0.5),
        12.0,
        mix(theme::SURFACE_3, theme::ACCENT, t),
        Stroke::new(
            1.0_f32,
            mix(
                mix(theme::BORDER_HOVER, theme::DIM, hov),
                theme::ACCENT_HOVER,
                t,
            ),
        ),
    );
    let x = egui::lerp(rect.left() + 12.0..=rect.right() - 12.0, t);
    p.circle_filled(
        pos2(x, rect.center().y),
        8.0,
        mix(theme::MUTED, Color32::WHITE, t.max(hov * 0.5)),
    );
    focus_ring(ui, &r, rect, 12.0);
    r.on_hover_cursor(CursorIcon::PointingHand).clicked()
}

/// Row of choices with a sliding highlight. Returns true when the choice changed.
pub fn segmented(ui: &mut Ui, id: &str, options: &[String], selected: &mut usize) -> bool {
    let galleys: Vec<_> = options
        .iter()
        .map(|o| clamp(ui, o, 13.0, Weight::Semi, Color32::PLACEHOLDER, 300.0, 1))
        .collect();
    let width: f32 = galleys.iter().map(|g| g.size().x + 26.0).sum::<f32>() + 6.0;
    let (rect, base) = ui.allocate_exact_size(vec2(width, 36.0), Sense::hover());
    ui.painter().rect(
        rect.shrink(0.5),
        theme::RADIUS_MD + 2.0,
        theme::SURFACE_1,
        Stroke::new(1.0_f32, theme::BORDER),
    );
    let before = *selected;
    let mut cells = Vec::new();
    let mut x = rect.left() + 3.0;
    for (i, g) in galleys.iter().enumerate() {
        let cell = Rect::from_min_size(
            pos2(x, rect.top() + 3.0),
            vec2(g.size().x + 26.0, rect.height() - 6.0),
        );
        x = cell.right();
        let r = click_area(ui, cell, base.id.with((id, i)), &options[i]);
        if r.clicked() {
            *selected = i;
        }
        cells.push((cell, r));
    }
    let target = cells[*selected].0;
    let time = if theme::motion() { 0.18 } else { 0.0 };
    let ctx = ui.ctx();
    let left = ctx.animate_value_with_time(base.id.with("l"), target.left() - rect.left(), time);
    let w = ctx.animate_value_with_time(base.id.with("w"), target.width(), time);
    let thumb = Rect::from_min_size(
        pos2(rect.left() + left, target.top()),
        vec2(w, target.height()),
    );
    let p = ui.painter();
    p.rect(
        thumb.shrink(0.5),
        theme::RADIUS_MD,
        theme::SURFACE_3,
        Stroke::new(1.0_f32, theme::BORDER_HOVER),
    );
    p.add(art::top_light(thumb, theme::RADIUS_MD, 0.10));
    for (i, ((cell, r), g)) in cells.iter().zip(galleys).enumerate() {
        let color = if i == *selected {
            theme::INK
        } else {
            mix(theme::MUTED, theme::INK, hover(ui, r))
        };
        p.galley_with_override_text_color(cell.center() - g.size() / 2.0, g, color);
        focus_ring(ui, r, *cell, theme::RADIUS_MD);
    }
    before != *selected
}

// ----- inputs -----

/// Text field with an optional leading icon. Returns the response of the editor.
pub fn input(
    ui: &mut Ui,
    value: &mut String,
    hint: &str,
    icon: Option<Icon>,
    width: f32,
    height: f32,
    password: bool,
) -> Response {
    let (rect, _) = ui.allocate_exact_size(vec2(width, height), Sense::hover());
    let at = ui.painter().add(Shape::Noop);
    let left = if icon.is_some() { 40.0 } else { 13.0 };
    let field = Rect::from_min_max(
        rect.min + vec2(left, 0.0),
        rect.max
            - vec2(
                if value.is_empty() || password {
                    12.0
                } else {
                    36.0
                },
                0.0,
            ),
    );
    let size = if height > 44.0 { 15.0 } else { 14.0 };
    // A child keeps the parent's cursor behind the whole field, not the text in it.
    let mut child = ui.new_child(UiBuilder::new().max_rect(field));
    let r = child.add(
        TextEdit::singleline(value)
            .frame(false)
            .margin(Margin::ZERO)
            .font(theme::font(size, Weight::Regular))
            .text_color(theme::INK)
            .hint_text(theme::text(hint, size, Weight::Regular, theme::DIM))
            .vertical_align(Align::Center)
            .desired_width(field.width())
            .min_size(field.size())
            .password(password),
    );
    r.widget_info(|| WidgetInfo::labeled(WidgetType::TextEdit, true, hint));
    let f = ui.ctx().animate_bool(r.id.with("f"), r.has_focus());
    let radius = theme::RADIUS_MD + 2.0;
    let mut shapes = Vec::new();
    if f > 0.0 {
        shapes.push(Shape::rect_filled(
            rect.expand(3.0),
            radius + 3.0,
            alpha(theme::ACCENT, 0.20 * f),
        ));
    }
    shapes.push(Shape::rect_filled(rect, radius, theme::SURFACE_1));
    shapes.push(Shape::rect_stroke(
        rect.shrink(0.5),
        radius,
        Stroke::new(
            1.0_f32,
            mix(
                if r.hovered() {
                    theme::DIM
                } else {
                    theme::BORDER_HOVER
                },
                theme::ACCENT_HOVER,
                f,
            ),
        ),
    ));
    ui.painter().set(at, Shape::Vec(shapes));
    if let Some(icon) = icon {
        icon.paint(
            ui.painter(),
            pos2(rect.left() + 21.0, rect.center().y),
            17.0,
            mix(theme::MUTED, theme::ACCENT_HOVER, f),
        );
    }
    r
}

pub struct Choice {
    pub value: String,
    pub label: String,
    pub note: String,
    /// Icon path, name and hue for choices that have artwork.
    pub art: Option<(Option<String>, f32)>,
}

impl Choice {
    pub fn plain(value: &str, label: &str) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            note: String::new(),
            art: None,
        }
    }
}

/// Dropdown. Long lists get a filter box. Returns the chosen value.
pub fn select(
    ui: &mut Ui,
    images: &mut Images,
    id: &str,
    title: &str,
    current: &str,
    choices: &[Choice],
    width: f32,
) -> Option<String> {
    let id = ui.make_persistent_id(id);
    let (rect, r) = ui.allocate_exact_size(vec2(width, 40.0), Sense::click());
    let open = ui.memory(|m| m.is_popup_open(id));
    let chosen = choices.iter().find(|c| c.value == current);
    let active = !current.is_empty();
    r.widget_info(|| WidgetInfo::labeled(WidgetType::ComboBox, true, title));
    let hov = hover(ui, &r).max(if open { 1.0 } else { 0.0 });
    let p = ui.painter();
    let radius = theme::RADIUS_MD + 2.0;
    p.rect(
        rect.shrink(0.5),
        radius,
        if active {
            alpha(theme::ACCENT, 0.14)
        } else {
            mix(theme::SURFACE_1, theme::SURFACE_2, hov)
        },
        Stroke::new(
            1.0_f32,
            if active || open {
                alpha(theme::ACCENT_HOVER, 0.65)
            } else {
                mix(theme::BORDER_HOVER, theme::DIM, hov * 0.6)
            },
        ),
    );
    let label = chosen.map_or(title, |c| c.label.as_str());
    line(
        ui,
        rect.left_center() + vec2(13.0, 0.0),
        label,
        13.5,
        Weight::Medium,
        if active { theme::INK } else { theme::SOFT },
        width - 44.0,
    );
    Icon::ChevronDown.paint(
        p,
        rect.right_center() - vec2(17.0, 0.0),
        15.0,
        mix(theme::MUTED, theme::INK, hov),
    );
    focus_ring(ui, &r, rect, radius);
    let r = r.on_hover_cursor(CursorIcon::PointingHand);
    let query_id = id.with("query");
    if r.clicked() {
        ui.data_mut(|d| d.insert_temp(query_id, String::new()));
        ui.memory_mut(|m| m.toggle_popup(id));
    }

    let mut picked = None;
    egui::popup::popup_below_widget(ui, id, &r, PopupCloseBehavior::CloseOnClickOutside, |ui| {
        let wide = width.max(if choices.len() > 12 { 290.0 } else { 190.0 });
        ui.set_min_width(wide);
        ui.set_max_width(wide);
        ui.spacing_mut().item_spacing.y = 2.0;
        let mut query: String = ui.data(|d| d.get_temp(query_id)).unwrap_or_default();
        if choices.len() > 12 {
            let field = input(
                ui,
                &mut query,
                "Type to filter",
                Some(Icon::Search),
                wide,
                36.0,
                false,
            );
            if r.clicked() {
                field.request_focus();
            }
            ui.add_space(5.0);
        }
        let q = query.to_lowercase();
        let shown: Vec<&Choice> = choices
            .iter()
            .filter(|c| q.is_empty() || c.label.to_lowercase().contains(&q))
            .collect();
        if shown.is_empty() {
            muted(ui, "Nothing matches that.");
        }
        ScrollArea::vertical()
            .max_height(330.0)
            .show_rows(ui, 34.0, shown.len(), |ui, range| {
                ui.set_min_width(wide);
                for c in &shown[range] {
                    if option_row(ui, images, c, c.value == current) {
                        picked = Some(c.value.clone());
                    }
                }
            });
        ui.data_mut(|d| d.insert_temp(query_id, query));
    });
    if picked.is_some() {
        ui.memory_mut(|m| m.close_popup());
    }
    picked
}

fn option_row(ui: &mut Ui, images: &mut Images, c: &Choice, selected: bool) -> bool {
    let (rect, r) = ui.allocate_exact_size(vec2(ui.available_width(), 34.0), Sense::click());
    name(&r, WidgetType::SelectableLabel, &c.label);
    let on = r.hovered() || r.has_focus();
    if on || selected {
        ui.painter().rect_filled(
            rect,
            theme::RADIUS_MD,
            if on {
                theme::SURFACE_3
            } else {
                alpha(theme::ACCENT, 0.14)
            },
        );
    }
    let mut x = rect.left() + 10.0;
    if let Some((icon, hue)) = &c.art {
        let tile = Rect::from_center_size(pos2(x + 10.0, rect.center().y), Vec2::splat(22.0));
        art::tile(ui, images, tile, icon.as_deref(), &c.label, *hue);
        x += 30.0;
    }
    let right = if selected {
        Icon::Check.paint(
            ui.painter(),
            rect.right_center() - vec2(15.0, 0.0),
            15.0,
            theme::ACCENT_HOVER,
        );
        rect.right() - 30.0
    } else if !c.note.is_empty() {
        let g = clamp(ui, &c.note, 12.0, Weight::Regular, theme::DIM, 90.0, 1);
        let left = rect.right() - 10.0 - g.size().x;
        ui.painter().galley(
            pos2(left, rect.center().y - g.size().y / 2.0),
            g,
            theme::DIM,
        );
        left - 8.0
    } else {
        rect.right() - 10.0
    };
    line(
        ui,
        pos2(x, rect.center().y),
        &c.label,
        13.5,
        Weight::Medium,
        if on || selected {
            theme::INK
        } else {
            theme::SOFT
        },
        right - x,
    );
    r.on_hover_cursor(CursorIcon::PointingHand).clicked()
}

// ----- messages -----

/// Quiet illustration for a list that has nothing in it yet.
pub fn empty_state(
    ui: &mut Ui,
    icon: Icon,
    title: &str,
    body: &str,
    actions: impl FnOnce(&mut Ui),
) {
    let width = ui.available_width();
    card(ui, 30.0, |ui| {
        let top = block(ui, 62.0);
        let c = top.center();
        art::glow(ui.painter(), c, vec2(150.0, 78.0), theme::ACCENT, 0.22);
        for (i, size) in [86.0, 64.0].into_iter().enumerate() {
            ui.painter().rect_stroke(
                Rect::from_center_size(c, Vec2::splat(size)),
                size * 0.28,
                Stroke::new(1.0_f32, alpha(theme::ACCENT_HOVER, 0.10 + i as f32 * 0.10)),
            );
        }
        icon_chip(
            ui,
            Rect::from_center_size(c, Vec2::splat(44.0)),
            icon,
            theme::ACCENT,
        );
        ui.add_space(20.0);
        ui.vertical_centered(|ui| {
            h2(ui, title);
            ui.set_max_width(460.0_f32.min(width - 60.0));
            muted(ui, body);
        });
        ui.add_space(8.0);
        // Centre the actions using the width they had in the previous frame.
        let id = ui.id().with((title, "actions"));
        let known: f32 = ui.data(|d| d.get_temp(id)).unwrap_or(0.0);
        ui.horizontal(|ui| {
            ui.add_space(((ui.available_width() - known) / 2.0).max(0.0));
            let used = ui.horizontal(actions).response.rect.width();
            if (used - known).abs() > 0.5 {
                ui.data_mut(|d| d.insert_temp(id, used));
                ui.ctx().request_repaint();
            }
        });
    });
}

/// Full width message with an icon. `right` holds the action, if any.
pub fn notice(
    ui: &mut Ui,
    tone: Tone,
    icon: Icon,
    title: &str,
    body: &str,
    right: impl FnOnce(&mut Ui),
) {
    let color = tone.color();
    egui::Frame::none()
        .fill(alpha(color, 0.08))
        .stroke(Stroke::new(1.0_f32, alpha(color, 0.30)))
        .rounding(Rounding::same(theme::RADIUS_LG))
        .inner_margin(Margin::symmetric(16.0, 13.0))
        .show(ui, |ui| {
            ui.horizontal(|ui| {
                let (rect, _) = ui.allocate_exact_size(Vec2::splat(20.0), Sense::hover());
                icon.paint(ui.painter(), rect.center(), 18.0, color);
                ui.add_space(4.0);
                let text_width = (ui.available_width() - 190.0).max(200.0);
                ui.vertical(|ui| {
                    ui.set_max_width(text_width);
                    ui.spacing_mut().item_spacing.y = 2.0;
                    ui.label(theme::text(title, 13.5, Weight::Semi, theme::INK));
                    if !body.is_empty() {
                        ui.label(theme::text(body, 13.0, Weight::Regular, theme::SOFT));
                    }
                });
                ui.with_layout(Layout::right_to_left(Align::Center), right);
            });
        });
}

/// Text centred in a rect, for badges drawn on top of art.
pub fn center_text(ui: &Ui, at: Pos2, s: &str, size: f32, weight: Weight, color: Color32) {
    ui.painter().text(
        at,
        Align2::CENTER_CENTER,
        s,
        theme::font(size, weight),
        color,
    );
}
