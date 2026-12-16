use crate::app::{plural, CompanionApp};
use crate::art;
use crate::icons::{self, Icon};
use crate::theme::{self, alpha, mix, Weight};
use crate::widgets::{self as w, Btn, Tone};
use eframe::egui::{
    self, pos2, vec2, Align, Color32, Layout, Rect, Rounding, ScrollArea, Sense, Stroke, Ui, Vec2,
};

const STEPS: [&str; 4] = ["Welcome", "Games", "Phone", "Ready"];

impl CompanionApp {
    pub fn onboarding_screen(&mut self, ui: &mut Ui) {
        let Some(step) = self.onboarding.as_ref().map(|o| o.step) else {
            return;
        };
        let full = ui.max_rect();
        let size = vec2(
            (full.width() - 72.0).min(1000.0),
            (full.height() - 72.0).min(600.0),
        );
        let rect = Rect::from_center_size(full.center(), size);
        let p = ui.painter();
        art::glow(p, rect.center(), size * 0.75, theme::ACCENT, 0.14);
        art::surface(p, rect, 20.0, 0.6);

        let split = rect.left() + size.x * 0.42;
        let left = Rect::from_min_max(rect.min, pos2(split, rect.bottom())).shrink(1.0);
        let right = Rect::from_min_max(pos2(split, rect.top()), rect.max).shrink2(vec2(44.0, 36.0));
        self.onboarding_art(ui, left, step);

        // Progress along the top.
        let w_each = (right.width() - 24.0) / STEPS.len() as f32;
        for (i, name) in STEPS.iter().enumerate() {
            let x = right.left() + i as f32 * (w_each + 8.0);
            let bar = Rect::from_min_size(pos2(x, right.top()), vec2(w_each, 4.0));
            let on = ui
                .ctx()
                .animate_bool(ui.id().with(("step", i)), i as u8 <= step);
            let p = ui.painter();
            p.rect_filled(bar, 2.0, alpha(Color32::WHITE, 0.09));
            p.rect_filled(
                Rect::from_min_size(bar.min, vec2(w_each * on, 4.0)),
                2.0,
                theme::ACCENT_HOVER,
            );
            let color = if i as u8 == step {
                theme::INK
            } else {
                theme::DIM
            };
            w::line(
                ui,
                pos2(x, right.top() + 19.0),
                name,
                12.0,
                Weight::Semi,
                color,
                w_each,
            );
        }

        let foot = Rect::from_min_max(pos2(right.left(), right.bottom() - 40.0), right.max);
        let body = Rect::from_min_max(
            pos2(right.left(), right.top() + 58.0),
            pos2(right.right(), foot.top() - 16.0),
        );
        w::inside(ui, body, Layout::top_down(Align::Min), |ui| {
            ui.set_clip_rect(body.expand(8.0));
            ui.set_width(body.width());
            match step {
                0 => welcome(ui),
                1 => self.onboarding_games(ui, body.height()),
                2 => self.onboarding_phone(ui),
                _ => self.onboarding_done(ui),
            }
        });

        let (mut next, mut back, mut skip) = (false, false, false);
        w::inside(ui, foot, Layout::right_to_left(Align::Center), |ui| {
            next = match step {
                0 => Btn::primary("Get started")
                    .icon(Icon::Arrow)
                    .trailing()
                    .show(ui),
                1 => Btn::primary("Continue")
                    .icon(Icon::Arrow)
                    .trailing()
                    .busy(self.scanning)
                    .show(ui),
                2 => {
                    let has = self
                        .onboarding
                        .as_ref()
                        .is_some_and(|o| !o.token.trim().is_empty());
                    if has {
                        Btn::primary("Connect").icon(Icon::Link).show(ui)
                    } else {
                        skip = Btn::ghost("Skip for now").show(ui);
                        false
                    }
                }
                _ => Btn::primary("Open the companion")
                    .icon(Icon::Arrow)
                    .trailing()
                    .show(ui),
            };
            if step > 0 {
                ui.with_layout(Layout::left_to_right(Align::Center), |ui| {
                    back = Btn::ghost("Back").icon(Icon::Back).show(ui);
                });
            }
        });
        if next && step == 2 {
            if let Some(o) = &self.onboarding {
                self.token_draft = o.token.clone();
            }
            self.save_connection();
        }
        if next && step == 3 {
            self.config.onboarding_complete = true;
            self.save_config();
            self.onboarding = None;
            self.nav(crate::app::Screen::Overview);
        } else if let Some(o) = &mut self.onboarding {
            if next || skip {
                o.step += 1;
            } else if back {
                o.step -= 1;
            }
        }
    }

    fn onboarding_art(&mut self, ui: &mut Ui, rect: Rect, step: u8) {
        let round = Rounding {
            nw: 19.0,
            sw: 19.0,
            ne: 0.0,
            se: 0.0,
        };
        let p = ui.painter();
        art::gradient(
            p,
            rect,
            round,
            vec2(0.7, 1.0),
            mix(theme::SURFACE_1, theme::ACCENT, 0.42),
            Color32::from_rgb(0x0b, 0x0d, 0x12),
        );
        let clip = p.with_clip_rect(rect.intersect(p.clip_rect()));
        art::light(
            p,
            rect,
            round,
            rect.right_bottom() + vec2(-40.0, -30.0),
            vec2(300.0, 260.0),
            theme::SUCCESS,
            0.13,
        );
        p.vline(
            rect.right(),
            rect.y_range(),
            Stroke::new(1.0_f32, theme::BORDER),
        );
        let c = rect.center() - vec2(0.0, 34.0);
        if step == 2 {
            let half = (rect.width() / 2.0 - 60.0).min(125.0);
            self.sync_line(ui, c - vec2(half, 0.0), c + vec2(half, 0.0), true);
        } else {
            let t = art::clock(ui);
            for (i, r) in [66.0, 112.0, 162.0].into_iter().enumerate() {
                let a = 0.30 - i as f32 * 0.08;
                clip.circle_stroke(c, r, Stroke::new(1.0_f32, alpha(theme::ACCENT_HOVER, a)));
            }
            art::glow(&clip, c, vec2(120.0, 120.0), theme::ACCENT_HOVER, 0.40);
            let lift = (t * 1.4).sin() * 4.0;
            icons::logo(&clip, c + vec2(0.0, lift), 76.0);
            // Real art of the biggest games in the catalog.
            let mut games: Vec<_> = self
                .remote_games
                .iter()
                .filter(|g| g.icon.is_some())
                .collect();
            games.sort_by_key(|g| std::cmp::Reverse(g.mods));
            let games: Vec<_> = games
                .into_iter()
                .take(7)
                .map(|g| (g.name.clone(), g.icon.clone(), g.hue))
                .collect();
            for (i, (name, icon, hue)) in games.iter().enumerate() {
                let (ring, n, k) = if i < 3 {
                    (112.0, 3, i)
                } else {
                    (162.0, 4, i - 3)
                };
                let spin = if i < 3 { 0.10 } else { -0.07 };
                let a = k as f32 / n as f32 * std::f32::consts::TAU + t * spin + ring;
                let at = c + vec2(a.cos(), a.sin()) * ring;
                let tile = Rect::from_center_size(at, Vec2::splat(if i < 3 { 38.0 } else { 34.0 }));
                if rect.shrink(6.0).contains_rect(tile) {
                    art::shadow(&clip, tile, 9.0, 14.0, Color32::from_black_alpha(160));
                    art::tile(ui, &mut self.images, tile, icon.as_deref(), name, *hue);
                }
            }
        }
        let line = match step {
            0 => "Mods, without the mess.",
            1 => "It knows where mods belong.",
            2 => "Tap on your phone. Done on your PC.",
            _ => "That's everything.",
        };
        let g = w::clamp(
            ui,
            line,
            19.0,
            Weight::Bold,
            theme::INK,
            rect.width() - 64.0,
            2,
        );
        ui.painter().galley(
            pos2(rect.center().x - g.size().x / 2.0, rect.bottom() - 64.0),
            g,
            theme::INK,
        );
    }

    fn onboarding_games(&mut self, ui: &mut Ui, height: f32) {
        let n = self.games.len();
        let title = if self.scanning {
            "Looking for your games".to_string()
        } else if n == 0 {
            "No games found yet".to_string()
        } else {
            format!("Found {n} {}", plural(n, "game", "games"))
        };
        title_block(
            ui,
            &title,
            if n == 0 && !self.scanning {
                "That's fine. You can choose a mod folder for any game on the Games page later."
            } else {
                "We looked in your Steam libraries and the Minecraft folder. Nothing was changed."
            },
        );
        if self.scanning && n == 0 {
            for _ in 0..3 {
                let r = w::block(ui, 54.0);
                art::skeleton(ui, r, theme::RADIUS_LG);
                ui.add_space(4.0);
            }
            return;
        }
        let games = self.games.clone();
        ScrollArea::vertical()
            .max_height(height - 110.0)
            .show(ui, |ui| {
                for g in &games {
                    let remote = self.remote_game(&g.slug, &g.name);
                    let icon = remote.and_then(|r| r.icon.clone());
                    let hue = self.hue(&g.slug, &g.name);
                    let rect = w::block(ui, 56.0);
                    ui.painter().rect(
                        rect.shrink(0.5),
                        theme::RADIUS_LG,
                        alpha(Color32::WHITE, 0.03),
                        Stroke::new(1.0_f32, theme::BORDER),
                    );
                    let tile = Rect::from_center_size(
                        rect.left_center() + vec2(31.0, 0.0),
                        Vec2::splat(34.0),
                    );
                    art::tile(ui, &mut self.images, tile, icon.as_deref(), &g.name, hue);
                    let x = tile.right() + 12.0;
                    let y = rect.center().y;
                    w::line(
                        ui,
                        pos2(x, y - 9.0),
                        &g.name,
                        14.0,
                        Weight::Semi,
                        theme::INK,
                        260.0,
                    );
                    let note = format!(
                        "{} \u{00B7} {} {}",
                        g.source.label(),
                        g.installed_mods,
                        plural(g.installed_mods, "mod", "mods")
                    );
                    w::line(
                        ui,
                        pos2(x, y + 10.0),
                        &note,
                        12.5,
                        Weight::Regular,
                        theme::MUTED,
                        260.0,
                    );
                    let (text, tone) = if g.ready {
                        ("Ready", Tone::Success)
                    } else {
                        ("No mod folder yet", Tone::Warning)
                    };
                    let pw = w::pill_width(ui, text, None);
                    w::pill_at(ui, pos2(rect.right() - 14.0 - pw, y), text, tone, None);
                }
            });
    }

    fn onboarding_phone(&mut self, ui: &mut Ui) {
        title_block(
            ui,
            "Connect your phone",
            "Optional. With a device token this computer installs the mods you send from your phone.",
        );
        for (i, text) in [
            "Open your ModPlatform library and sign in.",
            "Add this computer as a device and copy the token.",
            "Paste it here.",
        ]
        .into_iter()
        .enumerate()
        {
            let rect = w::block(ui, 30.0);
            let c = rect.left_center() + vec2(12.0, 0.0);
            ui.painter().circle(
                c,
                11.0,
                alpha(theme::ACCENT, 0.18),
                Stroke::new(1.0_f32, alpha(theme::ACCENT_HOVER, 0.4)),
            );
            let n = (i + 1).to_string();
            w::center_text(ui, c, &n, 12.0, Weight::Bold, theme::INK);
            let at = rect.left_center() + vec2(34.0, 0.0);
            w::line(
                ui,
                at,
                text,
                14.0,
                Weight::Regular,
                theme::SOFT,
                rect.width() - 34.0,
            );
        }
        ui.add_space(4.0);
        if Btn::ghost("Open my library")
            .icon(Icon::External)
            .small()
            .show(ui)
        {
            let url = self.site("/library");
            self.open_url(&url);
        }
        ui.add_space(12.0);
        let width = ui.available_width();
        if let Some(o) = &mut self.onboarding {
            let icon = Some(Icon::Shield);
            w::input(ui, &mut o.token, "Device token", icon, width, 44.0, true);
        }
        ui.add_space(4.0);
        ui.label(theme::text(
            "Stored on this computer only. You can revoke it in your library at any time.",
            12.5,
            Weight::Regular,
            theme::DIM,
        ));
    }

    fn onboarding_done(&mut self, ui: &mut Ui) {
        title_block(
            ui,
            "You're all set",
            "Everything here can be changed later in Settings.",
        );
        let ready = self.games.iter().filter(|g| g.ready).count();
        let games = match self.games.len() {
            0 => "No games yet. Add one on the Games page.".to_string(),
            n => format!(
                "{n} {} found, {ready} ready for mods",
                plural(n, "game", "games")
            ),
        };
        let (phone, phone_ok) = match &self.connection {
            _ if self.config.token.is_empty() => (
                "Phone not connected. You can do that in Settings.".to_string(),
                false,
            ),
            crate::app::Connection::Bad(e) => (format!("Phone: {e}"), false),
            crate::app::Connection::Testing => ("Checking the phone connection".to_string(), false),
            _ => ("Phone connected".to_string(), true),
        };
        let server = match self.server_online {
            Some(true) => ("The catalog is online".to_string(), true),
            Some(false) => ("The catalog cannot be reached right now".to_string(), false),
            None => ("Checking the catalog".to_string(), false),
        };
        for (text, ok, icon) in [
            (games, ready > 0, Icon::Grid),
            (phone, phone_ok, Icon::Phone),
            (server.0, server.1, Icon::Monitor),
        ] {
            let rect = w::block(ui, 58.0);
            ui.painter().rect(
                rect.shrink(0.5),
                theme::RADIUS_LG,
                alpha(Color32::WHITE, 0.03),
                Stroke::new(1.0_f32, theme::BORDER),
            );
            let color = if ok { theme::SUCCESS } else { theme::WARNING };
            let chip =
                Rect::from_center_size(rect.left_center() + vec2(31.0, 0.0), Vec2::splat(34.0));
            w::icon_chip(ui, chip, if ok { Icon::Check } else { icon }, color);
            let at = pos2(chip.right() + 14.0, rect.center().y);
            let room = rect.right() - 14.0 - at.x;
            w::line(ui, at, &text, 14.0, Weight::Medium, theme::SOFT, room);
        }
    }
}

fn title_block(ui: &mut Ui, title: &str, body: &str) {
    ui.label(theme::tracked(
        title,
        26.0,
        Weight::Bold,
        theme::INK,
        -0.025,
    ));
    ui.label(theme::text(body, 14.5, Weight::Regular, theme::MUTED));
    ui.add_space(14.0);
}

fn welcome(ui: &mut Ui) {
    title_block(
        ui,
        "Welcome to ModPlatform",
        "Three things this companion does for you. Setting it up takes a minute.",
    );
    for (icon, color, title, body) in [
        (
            Icon::Grid,
            theme::ACCENT,
            "Finds your games",
            "Steam and Minecraft are detected, with the right mod folder.",
        ),
        (
            Icon::Shield,
            theme::SUCCESS,
            "Checks what it installs",
            "A file that does not match its checksum is refused.",
        ),
        (
            Icon::Phone,
            Color32::from_rgb(0xb0, 0x7c, 0xf0),
            "Listens to your phone",
            "Send a mod from the sofa and it is waiting on your PC.",
        ),
    ] {
        ui.horizontal_top(|ui| {
            let (r, _) = ui.allocate_exact_size(Vec2::splat(44.0), Sense::hover());
            w::icon_chip(ui, r, icon, color);
            ui.add_space(8.0);
            ui.vertical(|ui| {
                ui.spacing_mut().item_spacing = egui::vec2(0.0, 3.0);
                ui.add_space(2.0);
                ui.label(theme::text(title, 15.0, Weight::Semi, theme::INK));
                ui.label(theme::text(body, 13.5, Weight::Regular, theme::MUTED));
            });
        });
        ui.add_space(12.0);
    }
}
