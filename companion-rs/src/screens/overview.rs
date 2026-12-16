use super::{history_row, mod_card, MOD_CARD_HEIGHT};
use crate::app::{plural, CompanionApp, Screen};
use crate::art;
use crate::icons::Icon;
use crate::theme::{self, alpha, mix, Weight};
use crate::widgets::{self as w, Btn};
use eframe::egui::{pos2, vec2, Color32, Layout, Rect, Rounding, Shape, Stroke, Ui, Vec2};

impl CompanionApp {
    pub fn overview_screen(&mut self, ui: &mut Ui) {
        w::page_header(
            ui,
            "Overview",
            "Good to see you.",
            "Your games, mods and downloads in one calm place.",
            |_| {},
        );
        self.stats(ui);
        ui.add_space(16.0);
        self.hero(ui);
        ui.add_space(30.0);

        let mut go = None;
        let note = if self.games.is_empty() {
            String::new()
        } else {
            format!("{} on this computer", self.games.len())
        };
        w::section_header(ui, "Your games", &note, |ui| {
            if w::link(ui, "All games") {
                go = Some(Screen::Games);
            }
        });
        self.game_cards(ui, Some(3));
        ui.add_space(30.0);

        w::section_header(ui, "Most downloaded", "Live from the catalog", |ui| {
            if w::link(ui, "Open Discover") {
                go = Some(Screen::Discover);
            }
        });
        self.popular_row(ui);

        let recent: Vec<_> = self
            .downloads
            .finished()
            .filter(|d| d.is_installed())
            .take(3)
            .cloned()
            .collect();
        if !recent.is_empty() {
            ui.add_space(30.0);
            w::section_header(ui, "Recently installed", "", |ui| {
                if w::link(ui, "Full history") {
                    go = Some(Screen::Downloads);
                }
            });
            for item in recent {
                let hue = self.hue(&item.game_slug, &item.game);
                let action = history_row(ui, &mut self.images, &item, hue);
                self.row_action(action);
                ui.add_space(4.0);
            }
        }
        if let Some(s) = go {
            self.nav(s);
        }
    }

    pub fn hue(&self, slug: &str, name: &str) -> f32 {
        self.remote_game(slug, name)
            .map_or_else(|| art::hue_of(name), |g| g.hue)
    }

    /// Colour and wide picture of a game, for mods that have no picture themselves.
    pub fn game_art(&self, slug: &str, name: &str) -> (f32, Option<String>) {
        let banner = self.remote_game(slug, name).and_then(|g| g.banner.clone());
        (self.hue(slug, name), banner)
    }

    fn stats(&mut self, ui: &mut Ui) {
        let ready = self.games.iter().filter(|g| g.ready).count();
        let files: usize = self.games.iter().map(|g| g.installed_mods).sum();
        let active = self.downloads.active().count();
        let tiles = [
            (
                Icon::Grid,
                theme::ACCENT,
                self.games.len(),
                "Games found",
                "on this computer",
                Screen::Games,
            ),
            (
                Icon::Check,
                theme::SUCCESS,
                ready,
                "Ready to mod",
                "mod folder in place",
                Screen::Games,
            ),
            (
                Icon::Box,
                Color32::from_rgb(0xb0, 0x7c, 0xf0),
                files,
                "Mods on disk",
                "in your mod folders",
                Screen::Games,
            ),
            (
                Icon::Download,
                theme::WARNING,
                active,
                "Downloading",
                "right now",
                Screen::Downloads,
            ),
        ];
        let mut go = None;
        w::grid(ui, tiles.len(), 190.0, 4, 112.0, |ui, i, rect| {
            let (icon, color, value, label, hint, screen) = tiles[i];
            let r = w::click_area(ui, rect, ui.id().with(("stat", i)), label);
            let hov = w::hover(ui, &r);
            let rect = rect.translate(vec2(0.0, -2.0 * hov));
            art::surface(ui.painter(), rect, theme::RADIUS_LG, hov);
            art::light(
                ui.painter(),
                rect.shrink(1.0),
                Rounding::same(theme::RADIUS_LG - 1.0),
                rect.right_top() + vec2(-24.0, 14.0),
                vec2(110.0, 82.0),
                color,
                0.13 + hov * 0.10,
            );
            let chip = Rect::from_min_size(
                pos2(rect.right() - 50.0, rect.top() + 16.0),
                Vec2::splat(34.0),
            );
            w::icon_chip(ui, chip, icon, color);
            let x = rect.left() + 18.0;
            // Numbers count up once when the page opens.
            let shown = ui.ctx().animate_value_with_time(
                ui.id().with(("value", i)),
                value as f32,
                if theme::motion() { 0.45 } else { 0.0 },
            );
            w::line(
                ui,
                pos2(x, rect.top() + 36.0),
                &format!("{shown:.0}"),
                31.0,
                Weight::Bold,
                theme::INK,
                120.0,
            );
            w::line(
                ui,
                pos2(x, rect.top() + 68.0),
                label,
                13.5,
                Weight::Semi,
                theme::SOFT,
                rect.width() - 36.0,
            );
            w::line(
                ui,
                pos2(x, rect.top() + 88.0),
                hint,
                12.5,
                Weight::Regular,
                theme::DIM,
                rect.width() - 36.0,
            );
            w::focus_ring(ui, &r, rect, theme::RADIUS_LG);
            if r.clicked() {
                go = Some(screen);
            }
        });
        if let Some(s) = go {
            self.nav(s);
        }
    }

    /// Two panels side by side: what to do next, and the phone link.
    fn hero(&mut self, ui: &mut Ui) {
        let narrow = ui.available_width() < 960.0;
        let height = if narrow { 244.0 } else { 218.0 };
        let area = w::block(ui, height);
        let left = Rect::from_min_size(area.min, vec2((area.width() - 14.0) * 0.56, height));
        let right = Rect::from_min_max(pos2(left.right() + 14.0, area.top()), area.max);

        let p = ui.painter();
        art::shadow(
            p,
            left.shrink(6.0),
            theme::RADIUS_XL,
            40.0,
            alpha(theme::ACCENT, 0.16),
        );
        art::gradient(
            p,
            left,
            Rounding::same(theme::RADIUS_XL),
            vec2(1.0, 0.9),
            mix(theme::SURFACE_1, theme::ACCENT, 0.34),
            Color32::from_rgb(0x10, 0x12, 0x17),
        );
        art::light(
            p,
            left,
            Rounding::same(theme::RADIUS_XL),
            left.right_bottom() + vec2(-70.0, -10.0),
            vec2(280.0, 200.0),
            theme::ACCENT_HOVER,
            0.22,
        );
        let reach = if narrow { 64.0 } else { 108.0 };
        self.orbit(ui, pos2(left.right() - reach, left.center().y), left);
        let p = ui.painter();
        p.rect_stroke(
            left.shrink(0.5),
            theme::RADIUS_XL,
            Stroke::new(1.0_f32, alpha(theme::ACCENT_HOVER, 0.36)),
        );
        p.add(art::top_light(left, theme::RADIUS_XL, 0.35));

        let ready = self.games.iter().filter(|g| g.ready).count();
        let (title, body) = match (self.games.len(), ready) {
            (0, _) => (
                "Let's find your games".to_string(),
                "No games found yet. Scan again, or choose a mod folder yourself.",
            ),
            (_, 0) => (
                "Almost there".to_string(),
                "Your games are here, but none has a mod folder yet.",
            ),
            (_, n) => (
                format!("{n} {} ready for mods", plural(n, "game is", "games are")),
                "Pick something from the catalog. Every install goes straight to the right folder.",
            ),
        };
        let inner = left.shrink2(vec2(26.0, 24.0));
        let mut discover = false;
        let mut scan = false;
        w::inside(
            ui,
            Rect::from_min_max(
                inner.min,
                pos2(
                    inner.right() - if narrow { 128.0 } else { 178.0 },
                    inner.bottom(),
                ),
            ),
            Layout::top_down(eframe::egui::Align::Min),
            |ui| {
                w::eyebrow(ui, "Your setup");
                ui.add_space(4.0);
                ui.label(theme::tracked(
                    &title,
                    22.0,
                    Weight::Bold,
                    theme::INK,
                    -0.02,
                ));
                ui.add_space(2.0);
                ui.label(theme::text(body, 14.0, Weight::Regular, theme::SOFT));
            },
        );
        let row = Rect::from_min_max(pos2(inner.left(), inner.bottom() - 40.0), inner.max);
        w::inside(
            ui,
            row,
            Layout::left_to_right(eframe::egui::Align::Center),
            |ui| {
                discover = Btn::primary("Find mods").icon(Icon::Search).show(ui);
                scan = Btn::ghost(if self.scanning {
                    "Scanning"
                } else {
                    "Scan games"
                })
                .icon(Icon::Refresh)
                .busy(self.scanning)
                .show(ui);
            },
        );
        if discover {
            self.nav(Screen::Discover);
        }
        if scan {
            self.scan_games();
        }
        self.sync_panel(ui, right);
    }

    /// The logo with the player's own games circling it.
    fn orbit(&mut self, ui: &mut Ui, c: eframe::egui::Pos2, clip: Rect) {
        let t = art::clock(ui);
        let p = ui
            .painter()
            .with_clip_rect(clip.shrink(1.0).intersect(ui.clip_rect()));
        for (i, r) in [44.0, 76.0, 112.0].into_iter().enumerate() {
            let a = 0.22 - i as f32 * 0.06;
            p.circle_stroke(c, r, Stroke::new(1.0_f32, alpha(theme::ACCENT_HOVER, a)));
        }
        art::glow(&p, c, vec2(64.0, 64.0), theme::ACCENT_HOVER, 0.35);
        crate::icons::logo(&p, c, 42.0);
        let games: Vec<(String, Option<String>, f32)> = self
            .games
            .iter()
            .take(4)
            .map(|g| {
                let remote = self.remote_game(&g.slug, &g.name);
                (
                    g.name.clone(),
                    remote.and_then(|r| r.icon.clone()),
                    remote.map_or_else(|| art::hue_of(&g.name), |r| r.hue),
                )
            })
            .collect();
        let n = games.len().max(1) as f32;
        for (i, (name, icon, hue)) in games.iter().enumerate() {
            // No room for the ring in a small window, so the games wait in Your games.
            if clip.width() < 500.0 {
                break;
            }
            let a = i as f32 / n * std::f32::consts::TAU - 0.6 + t * 0.12;
            let at = c + vec2(a.cos(), a.sin()) * 76.0;
            let tile = Rect::from_center_size(at, Vec2::splat(30.0));
            art::shadow(&p, tile, 8.0, 12.0, Color32::from_black_alpha(160));
            art::tile(ui, &mut self.images, tile, icon.as_deref(), name, *hue);
        }
    }

    fn sync_panel(&mut self, ui: &mut Ui, rect: Rect) {
        art::surface(ui.painter(), rect, theme::RADIUS_XL, 0.0);
        let connected = !self.config.token.is_empty();
        let inner = rect.shrink2(vec2(24.0, 22.0));
        let x = inner.left();
        w::line(
            ui,
            pos2(x, inner.top() + 10.0),
            "Phone to PC",
            17.0,
            Weight::Bold,
            theme::INK,
            200.0,
        );
        let state = if connected {
            "Connected"
        } else {
            "Not connected"
        };
        let tone = if connected {
            w::Tone::Success
        } else {
            w::Tone::Warning
        };
        let pw = w::pill_width(ui, state, None);
        w::pill_at(
            ui,
            pos2(inner.right() - pw, inner.top() + 10.0),
            state,
            tone,
            None,
        );

        let y = inner.top() + 68.0;
        self.sync_line(
            ui,
            pos2(x + 24.0, y),
            pos2(inner.right() - 24.0, y),
            connected,
        );

        let text = if connected && self.config.auto_sync {
            format!(
                "Mods you send from your phone are installed here, checked every {} {}.",
                self.config.interval_minutes,
                plural(self.config.interval_minutes as usize, "minute", "minutes")
            )
        } else if connected {
            "Automatic checks are off. Look in your queue whenever you want.".into()
        } else {
            "Send a mod from your phone and find it installed on this computer.".into()
        };
        let g = w::clamp(
            ui,
            &text,
            13.0,
            Weight::Regular,
            theme::MUTED,
            inner.width(),
            2,
        );
        ui.painter().galley(pos2(x, y + 33.0), g, theme::MUTED);

        let row = Rect::from_min_max(pos2(x, inner.bottom() - 34.0), inner.max + vec2(0.0, 2.0));
        let mut pressed = false;
        w::inside(
            ui,
            row,
            Layout::left_to_right(eframe::egui::Align::Center),
            |ui| {
                pressed = if connected {
                    Btn::ghost("Check my queue")
                        .icon(Icon::Refresh)
                        .small()
                        .busy(self.checking_queue)
                        .show(ui)
                } else {
                    Btn::ghost("Connect this computer")
                        .icon(Icon::Link)
                        .small()
                        .show(ui)
                };
            },
        );
        if pressed && connected {
            self.sync_queue(false);
        } else if pressed {
            self.nav(Screen::Settings);
        }
    }

    /// Phone and computer with packets travelling between them.
    pub fn sync_line(&self, ui: &Ui, a: eframe::egui::Pos2, b: eframe::egui::Pos2, live: bool) {
        let p = ui.painter();
        let color = if live {
            theme::SUCCESS_HOVER
        } else {
            theme::DIM
        };
        let (from, to) = (a.x + 32.0, b.x - 32.0);
        p.extend(Shape::dashed_line(
            &[pos2(from, a.y), pos2(to, a.y)],
            Stroke::new(1.5_f32, alpha(color, 0.45)),
            5.0,
            5.0,
        ));
        if live && theme::motion() {
            let t = art::clock(ui) / 2.6;
            for k in 0..2 {
                let f = (t + k as f32 * 0.5).fract();
                let at = pos2(from + (to - from) * f, a.y);
                let show = (f.min(1.0 - f) * 8.0).min(1.0);
                art::glow(p, at, vec2(13.0, 13.0), color, 0.6 * show);
                p.circle_filled(at, 3.2, alpha(color, show));
            }
        }
        for (at, icon, tint) in [
            (a, Icon::Phone, theme::ACCENT),
            (
                b,
                Icon::Monitor,
                if live { theme::SUCCESS } else { theme::DIM },
            ),
        ] {
            let r = Rect::from_center_size(at, Vec2::splat(46.0));
            p.rect_filled(r, 13.0, theme::SURFACE_1);
            w::icon_chip(ui, r, icon, tint);
        }
    }

    fn popular_row(&mut self, ui: &mut Ui) {
        if self.popular_error {
            let mut again = false;
            w::notice(
                ui,
                w::Tone::Danger,
                Icon::Alert,
                "The catalog could not be loaded",
                "Check your connection and try again.",
                |ui| again = Btn::ghost("Try again").icon(Icon::Refresh).small().show(ui),
            );
            if again {
                self.fetch_popular();
                self.check_health();
            }
            return;
        }
        let width = ui.available_width();
        let cols = (((width + 14.0) / 264.0) as usize).clamp(1, 4);
        if self.popular.is_empty() {
            w::grid(ui, cols, 250.0, 4, MOD_CARD_HEIGHT, |ui, _, rect| {
                art::skeleton(ui, rect, theme::RADIUS_LG);
            });
            return;
        }
        let mods: Vec<_> = self.popular.iter().take(cols).cloned().collect();
        let mut open = None;
        w::grid(ui, mods.len(), 250.0, 4, MOD_CARD_HEIGHT, |ui, i, rect| {
            let (hue, art) = self.game_art(&mods[i].game_slug, &mods[i].game);
            if mod_card(ui, &mut self.images, rect, &mods[i], hue, art.as_deref()) {
                open = Some(i);
            }
        });
        if let Some(i) = open {
            self.open_mod(mods[i].clone());
        }
    }
}
