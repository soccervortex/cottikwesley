use super::{art_chip, stat};
use crate::app::{ago, compact, human_size, CompanionApp, Detail, DetailData, Screen};
use crate::art;
use crate::icons::Icon;
use crate::markdown;
use crate::theme::{self, alpha, mix, Weight};
use crate::widgets::{self as w, Btn, Choice, Tone};
use eframe::egui::{
    self, pos2, vec2, Align, Color32, CursorIcon, Id, Key, Layout, Rect, Rounding, Sense, Stroke,
    Ui, UiBuilder, Vec2,
};

enum Act {
    Install(String),
    Url(String),
    PickFolder,
    Retry,
}

impl CompanionApp {
    pub fn detail_screen(&mut self, ui: &mut Ui) {
        let Some(mut d) = self.detail.take() else {
            return;
        };
        let mut back = false;
        ui.horizontal(|ui| {
            let label = if d.from == Screen::Overview {
                "Back to overview"
            } else {
                "Back to results"
            };
            back = Btn::ghost(label).icon(Icon::Back).small().show(ui);
        });
        ui.add_space(8.0);
        self.detail_hero(ui, &d);
        ui.add_space(20.0);

        let mut act = None;
        let width = ui.available_width();
        let side = if width > 860.0 { 340.0 } else { 300.0 };
        let top = ui.cursor().min;
        let main = Rect::from_min_size(top, vec2(width - side - 22.0, f32::INFINITY));
        let aside =
            Rect::from_min_size(pos2(main.right() + 22.0, top.y), vec2(side, f32::INFINITY));
        let a = ui.allocate_new_ui(UiBuilder::new().max_rect(main), |ui| {
            ui.set_width(main.width());
            self.detail_main(ui, &mut d, &mut act);
        });
        let b = ui.allocate_new_ui(UiBuilder::new().max_rect(aside), |ui| {
            ui.set_width(aside.width());
            self.detail_aside(ui, &mut d, &mut act);
        });
        let bottom = a.response.rect.bottom().max(b.response.rect.bottom());
        ui.advance_cursor_after_rect(Rect::from_min_max(top, pos2(top.x + width, bottom)));

        let seed = d.seed.clone();
        self.detail = Some(d);
        if back {
            self.close_detail();
            return;
        }
        match act {
            Some(Act::Install(version)) => self.install_mod(&seed, &version),
            Some(Act::Url(url)) => self.open_url(&url),
            Some(Act::PickFolder) => self.pick_folder(&seed.game_slug, &seed.game),
            Some(Act::Retry) => self.load_detail(seed.slug),
            None => {}
        }
    }

    fn detail_hero(&mut self, ui: &mut Ui, d: &Detail) {
        let m = &d.seed;
        let hue = self.hue(&m.game_slug, &m.game);
        let rect = w::block(ui, 236.0);
        let round = Rounding::same(theme::RADIUS_XL);
        let game_banner = self
            .remote_game(&m.game_slug, &m.game)
            .and_then(|g| g.banner.clone());
        let shot = m.gallery.first().cloned().or(game_banner);
        art::shadow(
            ui.painter(),
            rect.shrink(8.0),
            theme::RADIUS_XL,
            46.0,
            alpha(theme::hue(hue, 0.6, 0.8), 0.20),
        );
        art::banner(ui, &mut self.images, rect, round, shot.as_deref(), hue, 1.0);
        let p = ui.painter();
        let dark = Color32::from_rgb(0x0a, 0x0c, 0x0f);
        p.rect_filled(rect, round, alpha(dark, 0.30));
        art::gradient(
            p,
            rect,
            round,
            vec2(0.0, 1.0),
            alpha(dark, 0.0),
            alpha(dark, 0.94),
        );
        art::gradient(
            p,
            rect,
            round,
            vec2(1.0, 0.0),
            alpha(dark, 0.62),
            alpha(dark, 0.0),
        );
        p.rect_stroke(
            rect.shrink(0.5),
            round,
            Stroke::new(1.0_f32, alpha(Color32::WHITE, 0.13)),
        );
        p.add(art::top_light(rect, theme::RADIUS_XL, 0.30));

        let icon = Rect::from_min_size(
            pos2(rect.left() + 28.0, rect.bottom() - 28.0 - 92.0),
            Vec2::splat(92.0),
        );
        art::shadow(
            p,
            icon.translate(vec2(0.0, 8.0)),
            20.0,
            30.0,
            Color32::from_black_alpha(190),
        );
        art::tile(ui, &mut self.images, icon, m.icon.as_deref(), &m.name, hue);
        let x = icon.right() + 22.0;
        let width = rect.right() - 28.0 - x;
        let title = theme::tracked(&m.name, 30.0, Weight::Bold, Color32::WHITE, -0.025);
        let mut job = title;
        job.wrap = egui::text::TextWrapping::truncate_at_width(width);
        let g = ui.fonts(|f| f.layout_job(job));
        ui.painter()
            .galley(pos2(x, icon.top() - 2.0), g, Color32::WHITE);
        w::line(
            ui,
            pos2(x, icon.top() + 49.0),
            &format!("{} \u{00B7} by {}", m.game, m.author),
            14.0,
            Weight::Medium,
            theme::SOFT,
            width,
        );
        let y = icon.bottom() - 12.0;
        let mut sx = x;
        let count = format!("{} downloads", compact(m.downloads));
        sx += stat(
            ui,
            pos2(sx, y),
            Icon::Download,
            &count,
            theme::SUCCESS_HOVER,
        );
        if m.rating > 0.0 {
            let rating = format!("{:.1}", m.rating);
            sx += stat(ui, pos2(sx, y), Icon::Star, &rating, theme::WARNING);
        }
        if !m.updated.is_empty() {
            let when = format!("Updated {}", ago(&m.updated, true));
            stat(ui, pos2(sx, y), Icon::Clock, &when, theme::MUTED);
        }
        if m.premium {
            art_chip(ui, rect.right_top() + vec2(-66.0, 16.0), "Plus", true);
        }
    }

    fn detail_main(&mut self, ui: &mut Ui, d: &mut Detail, act: &mut Option<Act>) {
        let m = &d.seed;
        ui.label(theme::text(&m.summary, 15.5, Weight::Medium, theme::INK));
        let mut tags: Vec<&String> = vec![&m.category];
        tags.extend(m.tags.iter().filter(|t| **t != m.category));
        tags.retain(|t| !t.is_empty());
        if !tags.is_empty() {
            ui.add_space(6.0);
            ui.horizontal_wrapped(|ui| {
                ui.spacing_mut().item_spacing = vec2(6.0, 6.0);
                for t in tags.iter().take(12) {
                    w::pill(ui, t, Tone::Neutral, None);
                }
            });
        }
        ui.add_space(18.0);
        let gallery = match &d.data {
            Some(Ok(data)) if !data.info.gallery.is_empty() => data.info.gallery.clone(),
            _ => m.gallery.clone(),
        };
        if !gallery.is_empty() {
            w::section_header(ui, "Gallery", "", |_| {});
            let hue = self.hue(&m.game_slug, &m.game);
            let h = 112.0;
            w::grid(ui, gallery.len().min(8), 170.0, 4, h, |ui, i, rect| {
                let label = format!("Open picture {}", i + 1);
                let r = w::click_area(ui, rect, ui.id().with(("shot", i)), &label);
                let hov = w::hover(ui, &r);
                let round = Rounding::same(theme::RADIUS_LG);
                let shot = Some(gallery[i].as_str());
                art::banner(
                    ui,
                    &mut self.images,
                    rect,
                    round,
                    shot,
                    hue,
                    1.0 + hov * 0.04,
                );
                let edge = mix(theme::BORDER_HOVER, theme::ACCENT_HOVER, hov);
                ui.painter()
                    .rect_stroke(rect.shrink(0.5), round, Stroke::new(1.0_f32, edge));
                w::focus_ring(ui, &r, rect, theme::RADIUS_LG);
                if r.clicked() {
                    d.lightbox = Some(i);
                }
            });
            ui.add_space(22.0);
        }
        w::section_header(ui, "About this mod", "", |_| {});
        match &d.data {
            None => {
                for f in [1.0, 0.94, 0.97, 0.6] {
                    let row = w::block(ui, 15.0);
                    let r = Rect::from_min_size(row.min, vec2(row.width() * f, 13.0));
                    art::skeleton(ui, r, 5.0);
                    ui.add_space(3.0);
                }
            }
            Some(Err(e)) => {
                w::notice(
                    ui,
                    Tone::Danger,
                    Icon::Alert,
                    "The details could not be loaded",
                    e,
                    |ui| {
                        if Btn::ghost("Try again").icon(Icon::Refresh).small().show(ui) {
                            *act = Some(Act::Retry);
                        }
                    },
                );
            }
            Some(Ok(data)) if data.description.is_empty() => {
                w::muted(ui, "The author has not written a description.");
            }
            Some(Ok(data)) => {
                if let Some(url) = markdown::show(ui, &data.description) {
                    *act = Some(Act::Url(url));
                }
            }
        }
    }

    fn detail_aside(&mut self, ui: &mut Ui, d: &mut Detail, act: &mut Option<Act>) {
        let page = self.site(&format!("/mods/{}", crate::api::urlencode(&d.seed.slug)));
        w::card(ui, 20.0, |ui| {
            w::h2(ui, "Install");
            ui.add_space(6.0);
            match &d.data {
                None => {
                    for h in [40.0, 18.0, 18.0, 40.0] {
                        let r = w::block(ui, h);
                        art::skeleton(ui, r, theme::RADIUS_MD);
                        ui.add_space(4.0);
                    }
                }
                Some(Ok(data)) if !data.versions.is_empty() => {
                    self.install_panel(ui, &d.seed, data, &mut d.version, &page, act);
                }
                _ => {
                    w::muted(
                        ui,
                        "There is no file to install here. The mod page may have more.",
                    );
                    ui.add_space(8.0);
                    if Btn::primary("Open the mod page")
                        .icon(Icon::External)
                        .full()
                        .show(ui)
                    {
                        *act = Some(Act::Url(page.clone()));
                    }
                }
            }
        });
        let Some(Ok(data)) = &d.data else { return };
        ui.add_space(10.0);
        w::card(ui, 20.0, |ui| {
            w::h2(ui, "Details");
            ui.add_space(4.0);
            let info = &data.info;
            fact(ui, "Loaders", &join(&info.loaders, 4));
            fact(ui, "Game versions", &join(&info.game_versions, 4));
            fact(
                ui,
                "License",
                info.license.trim_start_matches("LicenseRef-"),
            );
            fact(ui, "Files", &data.versions.len().to_string());
            ui.add_space(6.0);
            if w::link(ui, "View on ModPlatform") {
                *act = Some(Act::Url(page.clone()));
            }
            if let Some(origin) = info.origin_url.as_ref().filter(|o| o.starts_with("http")) {
                if w::link(ui, &format!("View on {}", host(origin))) {
                    *act = Some(Act::Url(origin.clone()));
                }
            }
        });
    }

    fn install_panel(
        &mut self,
        ui: &mut Ui,
        seed: &crate::models::CatalogMod,
        data: &DetailData,
        index: &mut usize,
        page: &str,
        act: &mut Option<Act>,
    ) {
        let choices: Vec<Choice> = data
            .versions
            .iter()
            .enumerate()
            .map(|(i, v)| Choice {
                value: i.to_string(),
                label: v.version.clone(),
                note: if v.channel == "release" {
                    String::new()
                } else {
                    v.channel.clone()
                },
                art: None,
            })
            .collect();
        let current = index.to_string();
        let width = ui.available_width();
        let id = "version";
        if let Some(v) = w::select(
            ui,
            &mut self.images,
            id,
            "Version",
            &current,
            &choices,
            width,
        ) {
            *index = v.parse().unwrap_or(0);
        }
        let v = &data.versions[(*index).min(data.versions.len() - 1)];
        ui.add_space(6.0);
        fact(ui, "File", &v.file_name);
        if v.size > 0 {
            fact(ui, "Size", &human_size(v.size as u64));
        }
        if !v.direct_file {
            let source = data
                .info
                .origin_url
                .as_deref()
                .filter(|o| o.starts_with("http"))
                .map_or_else(|| "its author".to_string(), host);
            ui.add_space(8.0);
            info_line(
                ui,
                Icon::Info,
                theme::ACCENT_HOVER,
                &format!(
                    "This file is hosted by {source}, without a checksum to verify. Download it on the mod page and put it in your mod folder."
                ),
            );
            ui.add_space(10.0);
            if Btn::primary("Open the mod page")
                .icon(Icon::External)
                .full()
                .show(ui)
            {
                *act = Some(Act::Url(page.to_string()));
            }
            let folder = self
                .local_game(&seed.game_slug, &seed.game)
                .and_then(|g| g.path.clone());
            if let Some(path) = folder {
                ui.add_space(2.0);
                if Btn::ghost("Open my mod folder")
                    .icon(Icon::Folder)
                    .full()
                    .show(ui)
                {
                    self.open_folder(std::path::Path::new(&path));
                }
            }
            return;
        }
        let place = self.install_dir(&seed.game_slug, &seed.game);
        if let Some(dir) = &place {
            let room = ui.available_width() - 70.0;
            let dir = dir.display().to_string();
            fact(ui, "Folder", &super::games::keep_end(ui, &dir, room));
        }
        ui.add_space(8.0);
        let (icon, color, text) = match (&v.sha256, self.config.verify_files) {
            (Some(_), true) => (
                Icon::Shield,
                theme::SUCCESS_HOVER,
                "The SHA-256 checksum is compared before anything is installed.",
            ),
            (Some(_), false) => (
                Icon::Alert,
                theme::WARNING,
                "File verification is switched off in Settings.",
            ),
            (None, _) => (
                Icon::Alert,
                theme::WARNING,
                "The server has no checksum for this file, so it cannot be verified.",
            ),
        };
        info_line(ui, icon, color, text);
        ui.add_space(10.0);
        if place.is_some() {
            if Btn::primary("Install mod")
                .icon(Icon::Download)
                .full()
                .show(ui)
            {
                *act = Some(Act::Install(v.version.clone()));
            }
        } else {
            info_line(
                ui,
                Icon::Folder,
                theme::WARNING,
                &format!(
                    "{} was not found here. Choose its mod folder first.",
                    seed.game
                ),
            );
            ui.add_space(8.0);
            if Btn::primary("Choose mod folder")
                .icon(Icon::Folder)
                .full()
                .show(ui)
            {
                *act = Some(Act::PickFolder);
            }
        }
    }

    /// Full window picture viewer.
    pub fn lightbox(&mut self, ctx: &egui::Context) {
        let Some(d) = &mut self.detail else { return };
        let Some(i) = d.lightbox else { return };
        let gallery = match &d.data {
            Some(Ok(data)) if !data.info.gallery.is_empty() => &data.info.gallery,
            _ => &d.seed.gallery,
        };
        let n = gallery.len();
        if n == 0 {
            d.lightbox = None;
            return;
        }
        let i = i.min(n - 1);
        let mut next = Some(i);
        let screen = ctx.screen_rect();
        let image = self.images.get(Some(&gallery[i]), 1600);
        egui::Area::new(Id::new("lightbox"))
            .order(egui::Order::Foreground)
            .fixed_pos(screen.min)
            .show(ctx, |ui| {
                let bg = ui.allocate_rect(screen, Sense::click());
                ui.painter()
                    .rect_filled(screen, 0.0, Color32::from_black_alpha(225));
                match image {
                    Some((tex, fade)) => {
                        let room = screen.shrink2(vec2(84.0, 64.0)).size();
                        let s = tex.size_vec2();
                        let k = (room.x / s.x).min(room.y / s.y).min(2.0);
                        let r = Rect::from_center_size(screen.center(), s * k);
                        let tint = alpha(Color32::WHITE, fade.min(1.0));
                        art::cover(ui.painter(), r, Rounding::same(12.0), &tex, 1.0, tint);
                        if fade < 1.0 {
                            ui.ctx().request_repaint();
                        }
                    }
                    None => {
                        art::spinner(ui, screen.center(), 14.0, theme::ACCENT_HOVER);
                    }
                }
                let label = format!("{} / {n}", i + 1);
                let at = screen.center_bottom() - vec2(0.0, 30.0);
                w::center_text(ui, at, &label, 13.0, Weight::Semi, theme::SOFT);
                let step = |by: usize| Some((i + by) % n);
                if bg.on_hover_cursor(CursorIcon::Default).clicked() {
                    next = None;
                }
                let spots = [
                    (
                        screen.left_center() + vec2(42.0, 0.0),
                        Icon::Back,
                        "Previous",
                        step(n - 1),
                    ),
                    (
                        screen.right_center() - vec2(42.0, 0.0),
                        Icon::Arrow,
                        "Next",
                        step(1),
                    ),
                    (
                        screen.right_top() + vec2(-42.0, 38.0),
                        Icon::Cross,
                        "Close",
                        None,
                    ),
                ];
                for (at, icon, tip, to) in spots {
                    if tip != "Close" && n < 2 {
                        continue;
                    }
                    let r = Rect::from_center_size(at, Vec2::splat(44.0));
                    let hit = w::click_area(ui, r, ui.id().with(tip), tip);
                    let hov = w::hover(ui, &hit);
                    ui.painter().circle(
                        at,
                        21.0,
                        mix(theme::SURFACE_1, theme::SURFACE_3, hov),
                        Stroke::new(1.0_f32, theme::BORDER_HOVER),
                    );
                    icon.paint(ui.painter(), at, 19.0, theme::INK);
                    if hit.clicked() {
                        next = to;
                    }
                }
                let (l, r) = ui.input(|k| {
                    (
                        k.key_pressed(Key::ArrowLeft),
                        k.key_pressed(Key::ArrowRight),
                    )
                });
                if l {
                    next = step(n - 1);
                } else if r {
                    next = step(1);
                }
            });
        d.lightbox = next;
    }
}

fn host(url: &str) -> String {
    let h = url
        .split("://")
        .nth(1)
        .and_then(|r| r.split('/').next())
        .unwrap_or("the source")
        .trim_start_matches("www.");
    match h {
        "modrinth.com" => "Modrinth".into(),
        "github.com" => "GitHub".into(),
        "steamcommunity.com" => "Steam".into(),
        "thunderstore.io" => "Thunderstore".into(),
        other => other.to_string(),
    }
}

fn join(items: &[String], max: usize) -> String {
    let mut out = items
        .iter()
        .take(max)
        .cloned()
        .collect::<Vec<_>>()
        .join(", ");
    if items.len() > max {
        out.push_str(&format!(" and {} more", items.len() - max));
    }
    out
}

/// Label on the left, value on the right. Long values show in full on hover.
fn fact(ui: &mut Ui, label: &str, value: &str) {
    if value.is_empty() {
        return;
    }
    let rect = w::block(ui, 24.0);
    let y = rect.center().y;
    let used = w::line(
        ui,
        pos2(rect.left(), y),
        label,
        13.0,
        Weight::Regular,
        theme::MUTED,
        140.0,
    );
    let room = rect.width() - used - 18.0;
    let g = w::clamp(ui, value, 13.0, Weight::Medium, theme::SOFT, room, 1);
    let at = pos2(rect.right() - g.size().x, y - g.size().y / 2.0);
    let cut = g.elided;
    ui.painter().galley(at, g, theme::SOFT);
    if cut {
        ui.interact(rect, ui.id().with(("fact", label)), Sense::hover())
            .on_hover_text(value);
    }
}

fn info_line(ui: &mut Ui, icon: Icon, color: Color32, text: &str) {
    ui.with_layout(Layout::left_to_right(Align::Min), |ui| {
        let (r, _) = ui.allocate_exact_size(Vec2::splat(18.0), Sense::hover());
        icon.paint(ui.painter(), r.center(), 16.0, color);
        ui.vertical(|ui| ui.label(theme::text(text, 13.0, Weight::Regular, theme::SOFT)));
    });
}
