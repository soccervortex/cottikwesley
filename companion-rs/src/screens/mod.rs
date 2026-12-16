//! One file per page. Pieces that several pages use live here.
mod activity;
mod detail;
mod discover;
mod downloads;
mod games;
mod onboarding;
mod overview;
mod settings;

use crate::app::{ago, compact};
use crate::art;
use crate::icons::Icon;
use crate::images::Images;
use crate::installer::InstallError;
use crate::models::{CatalogMod, DownloadItem, DownloadSource, DownloadState};
use crate::theme::{self, alpha, mix, Weight};
use crate::widgets::{self as w, Tone};
use eframe::egui::{pos2, vec2, Color32, Rect, Rounding, Stroke, Ui, Vec2};

pub const MOD_CARD_HEIGHT: f32 = 284.0;
const ART_HEIGHT: f32 = 118.0;

/// Catalog card. `fallback` is the picture for a mod that has none. Returns true when it was opened.
pub fn mod_card(
    ui: &mut Ui,
    images: &mut Images,
    rect: Rect,
    m: &CatalogMod,
    hue: f32,
    fallback: Option<&str>,
) -> bool {
    let r = w::click_area(ui, rect, ui.id().with(("mod", &m.slug)), &m.name);
    let hov = w::hover(ui, &r);
    let rect = rect.translate(vec2(0.0, -3.0 * hov));
    let radius = theme::RADIUS_LG;
    art::surface(ui.painter(), rect, radius, hov);

    let picture = Rect::from_min_size(rect.min, vec2(rect.width(), ART_HEIGHT)).shrink(1.0);
    let top = Rounding {
        nw: radius - 1.0,
        ne: radius - 1.0,
        sw: 0.0,
        se: 0.0,
    };
    let shot = m.gallery.first().map(String::as_str).or(fallback);
    art::banner(ui, images, picture, top, shot, hue, 1.0 + hov * 0.03);
    let fade = Rect::from_min_max(
        pos2(picture.left(), picture.bottom() - 62.0),
        picture.right_bottom(),
    );
    art::gradient(
        ui.painter(),
        fade,
        Rounding::ZERO,
        vec2(0.0, 1.0),
        Color32::TRANSPARENT,
        Color32::from_rgb(0x12, 0x15, 0x19),
    );
    let mut chip_right = picture.right() - 10.0;
    for label in [m.loader.as_deref(), m.premium.then_some("Plus")]
        .into_iter()
        .flatten()
    {
        let width = art_chip_width(ui, label);
        chip_right -= width;
        art_chip(
            ui,
            pos2(chip_right, picture.top() + 10.0),
            label,
            label == "Plus",
        );
        chip_right -= 6.0;
    }

    let x = rect.left() + 16.0;
    let inner = rect.width() - 32.0;
    let icon = Rect::from_min_size(pos2(x, rect.top() + ART_HEIGHT - 24.0), Vec2::splat(52.0));
    art::shadow(
        ui.painter(),
        icon.translate(vec2(0.0, 4.0)),
        13.0,
        16.0,
        Color32::from_black_alpha(150),
    );
    art::tile(ui, images, icon, m.icon.as_deref(), &m.name, hue);

    let tx = icon.right() + 12.0;
    let tw = rect.right() - 14.0 - tx;
    let name = mix(theme::INK, theme::ACCENT_HOVER, hov * 0.35);
    w::line(
        ui,
        pos2(tx, rect.top() + ART_HEIGHT + 13.0),
        &m.name,
        15.0,
        Weight::Bold,
        name,
        tw,
    );
    let summary = m.summary.split_whitespace().collect::<Vec<_>>().join(" ");
    let y = rect.top() + ART_HEIGHT + 50.0;
    w::line(
        ui,
        pos2(x, y),
        &format!("{} \u{00B7} {}", m.game, m.author),
        12.5,
        Weight::Medium,
        theme::MUTED,
        inner,
    );
    let g = w::clamp(ui, &summary, 13.0, Weight::Regular, theme::SOFT, inner, 2);
    ui.painter().galley(pos2(x, y + 15.0), g, theme::SOFT);

    let y = rect.bottom() - 22.0;
    ui.painter().hline(
        x..=rect.right() - 16.0,
        rect.bottom() - 43.0,
        Stroke::new(1.0_f32, theme::BORDER),
    );
    let mut sx = x;
    sx += stat(
        ui,
        pos2(sx, y),
        Icon::Download,
        &compact(m.downloads),
        theme::SUCCESS_HOVER,
    );
    if m.rating > 0.0 {
        let rating = format!("{:.1}", m.rating);
        sx += stat(ui, pos2(sx, y), Icon::Star, &rating, theme::WARNING);
    }
    if !m.updated.is_empty() {
        stat(
            ui,
            pos2(sx, y),
            Icon::Clock,
            &ago(&m.updated, true),
            theme::MUTED,
        );
    }
    Icon::Arrow.paint(
        ui.painter(),
        pos2(rect.right() - 25.0 + hov * 3.0, y),
        16.0,
        mix(theme::DIM, theme::ACCENT_HOVER, hov),
    );
    w::focus_ring(ui, &r, rect, radius);
    r.clicked()
}

/// Small icon with a value behind it. Returns the space used, gap included.
pub fn stat(ui: &Ui, left: eframe::egui::Pos2, icon: Icon, value: &str, color: Color32) -> f32 {
    icon.paint(ui.painter(), left + vec2(6.5, 0.0), 13.5, color);
    19.0 + w::line(
        ui,
        left + vec2(18.0, 0.0),
        value,
        12.5,
        Weight::Semi,
        mix(theme::SOFT, color, 0.25),
        150.0,
    ) + 13.0
}

fn art_chip_width(ui: &Ui, label: &str) -> f32 {
    w::pill_width(ui, label, None)
}

/// Chip that stays readable on top of a screenshot.
pub fn art_chip(ui: &Ui, min: eframe::egui::Pos2, label: &str, accent: bool) {
    let rect = Rect::from_min_size(min, vec2(art_chip_width(ui, label), 24.0));
    let fill = if accent {
        theme::ACCENT
    } else {
        Color32::from_black_alpha(185)
    };
    ui.painter().rect(
        rect,
        12.0,
        fill,
        Stroke::new(1.0_f32, alpha(Color32::WHITE, 0.14)),
    );
    w::center_text(ui, rect.center(), label, 12.0, Weight::Semi, theme::INK);
}

pub enum RowAction {
    Remove(u64),
    Retry(u64),
    Reveal(String),
    Page(String),
}

pub const ROW_HEIGHT: f32 = 72.0;

/// One finished download, used by the history and the overview.
pub fn history_row(
    ui: &mut Ui,
    images: &mut Images,
    item: &DownloadItem,
    hue: f32,
) -> Option<RowAction> {
    let rect = w::block(ui, ROW_HEIGHT);
    art::surface(ui.painter(), rect, theme::RADIUS_LG, 0.0);
    let icon = Rect::from_center_size(rect.left_center() + vec2(38.0, 0.0), Vec2::splat(44.0));
    art::tile(ui, images, icon, item.icon.as_deref(), &item.mod_name, hue);

    let mut action = None;
    let right = Rect::from_min_max(
        pos2(rect.center().x - 20.0, rect.top()),
        rect.max - vec2(14.0, 0.0),
    );
    let layout = eframe::egui::Layout::right_to_left(eframe::egui::Align::Center);
    let left_edge = w::inside(ui, right, layout, |ui| {
        ui.push_id(("row", item.id), |ui| {
            ui.spacing_mut().item_spacing.x = 6.0;
            if w::icon_button(ui, Icon::Trash, "Remove from history") {
                action = Some(RowAction::Remove(item.id));
            }
            match &item.state {
                DownloadState::Installed { path, verified } => {
                    if w::icon_button(ui, Icon::Folder, "Show in folder") {
                        action = Some(RowAction::Reveal(path.clone()));
                    }
                    ui.add_space(4.0);
                    w::pill(ui, "Installed", Tone::Success, Some(Icon::Check));
                    if *verified {
                        w::pill(ui, "SHA-256", Tone::Neutral, Some(Icon::Shield));
                    }
                }
                DownloadState::Failed { reason } => {
                    if w::icon_button(ui, Icon::External, "Open the mod page") {
                        action = Some(RowAction::Page(item.mod_slug.clone()));
                    }
                    // Trying again cannot help when there is no file to fetch.
                    let hopeless = *reason == InstallError::NoDirectFile.to_string();
                    if !hopeless && w::icon_button(ui, Icon::Refresh, "Try again") {
                        action = Some(RowAction::Retry(item.id));
                    }
                    ui.add_space(4.0);
                    w::pill(ui, "Failed", Tone::Danger, Some(Icon::Alert));
                }
                _ => {}
            }
            if item.source == DownloadSource::Phone {
                w::pill(ui, "From phone", Tone::Accent, Some(Icon::Phone));
            }
            ui.min_rect().left()
        })
        .inner
    });

    let x = icon.right() + 14.0;
    let width = left_edge - 14.0 - x;
    let y = rect.center().y;
    w::line(
        ui,
        pos2(x, y - 11.0),
        &item.mod_name,
        14.5,
        Weight::Semi,
        theme::INK,
        width,
    );
    let (second, color) = match &item.state {
        DownloadState::Failed { reason } => (reason.clone(), mix(theme::DANGER, theme::SOFT, 0.3)),
        _ => (meta(item), theme::MUTED),
    };
    let r = ui.interact(
        Rect::from_min_size(pos2(x, y), vec2(width.max(1.0), 24.0)),
        ui.id().with(("meta", item.id)),
        eframe::egui::Sense::hover(),
    );
    r.on_hover_text(&second);
    w::line(
        ui,
        pos2(x, y + 11.0),
        &second,
        12.5,
        Weight::Regular,
        color,
        width,
    );
    action
}

pub fn meta(item: &DownloadItem) -> String {
    let when = item.finished_at.as_deref().map(|t| ago(t, false));
    [Some(item.game.clone()), Some(item.version.clone()), when]
        .into_iter()
        .flatten()
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join(" \u{00B7} ")
}
