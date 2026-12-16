use crate::app::{compact, plural, CompanionApp, Screen};
use crate::art;
use crate::icons::Icon;
use crate::models::{DetectedGame, RemoteGame};
use crate::theme::{self, alpha, mix, Weight};
use crate::widgets::{self as w, Btn, Tone};
use eframe::egui::{self, pos2, vec2, Color32, Rect, Rounding, Stroke, Ui, Vec2};

const CARD_H: f32 = 232.0;

enum Act {
    Open(String),
    Pick(String, String),
    Browse(String),
}

impl CompanionApp {
    pub fn games_screen(&mut self, ui: &mut Ui) {
        let mut scan = false;
        w::page_header(
            ui,
            "Games",
            "Your game library",
            "Found automatically in Steam and Minecraft. Anything else takes one folder.",
            |ui| {
                scan = Btn::primary(if self.scanning {
                    "Scanning"
                } else {
                    "Scan again"
                })
                .icon(Icon::Refresh)
                .busy(self.scanning)
                .show(ui);
            },
        );
        if scan {
            self.scan_games();
        }
        let ready = self.games.iter().filter(|g| g.ready).count();
        let note = if self.games.is_empty() {
            String::new()
        } else {
            format!("{ready} of {} ready for mods", self.games.len())
        };
        w::section_header(ui, "On this computer", &note, |_| {});
        self.game_cards(ui, None);
        ui.add_space(34.0);
        self.add_games(ui);
    }

    /// Cards for the games that were found. `limit` shows only the first few.
    pub fn game_cards(&mut self, ui: &mut Ui, limit: Option<usize>) {
        if self.games.is_empty() && self.scanning {
            w::grid(ui, 3, 300.0, 3, CARD_H, |ui, _, rect| {
                art::skeleton(ui, rect, theme::RADIUS_LG);
            });
            return;
        }
        if self.games.is_empty() {
            let (mut scan, mut choose) = (false, false);
            let overview = limit.is_some();
            let places = match self.looked_in.len() {
                0 => "There is no Steam or Minecraft folder on this computer.".to_string(),
                _ => format!("We looked in {}.", self.looked_in.join(" and ")),
            };
            let body = format!("{places} You can also choose a mod folder yourself.");
            w::empty_state(ui, Icon::Grid, "No games found yet", &body, |ui| {
                scan = Btn::ghost("Scan again").icon(Icon::Refresh).show(ui);
                if overview {
                    choose = Btn::primary("Add a game").icon(Icon::Folder).show(ui);
                }
            });
            if scan {
                self.scan_games();
            }
            if choose {
                self.nav(Screen::Games);
            }
            return;
        }
        // Ready games first, then by number of mods.
        let mut games = self.games.clone();
        games.sort_by_key(|g| (!g.ready, std::cmp::Reverse(g.installed_mods)));
        games.truncate(limit.unwrap_or(usize::MAX));
        let remote: Vec<Option<RemoteGame>> = games
            .iter()
            .map(|g| self.remote_game(&g.slug, &g.name).cloned())
            .collect();
        let mut act = None;
        w::grid(ui, games.len(), 290.0, 3, CARD_H, |ui, i, rect| {
            if let Some(a) = self.game_card(ui, rect, &games[i], remote[i].as_ref()) {
                act = Some(a);
            }
        });
        self.game_act(act);
    }

    fn game_act(&mut self, act: Option<Act>) {
        match act {
            Some(Act::Open(path)) => self.open_folder(std::path::Path::new(&path)),
            Some(Act::Pick(slug, name)) => self.pick_folder(&slug, &name),
            Some(Act::Browse(slug)) => self.browse_game(&slug),
            None => {}
        }
    }

    fn game_card(
        &mut self,
        ui: &mut Ui,
        rect: Rect,
        g: &DetectedGame,
        remote: Option<&RemoteGame>,
    ) -> Option<Act> {
        let name = remote.map_or(g.name.as_str(), |r| r.name.as_str());
        let hue = remote.map_or_else(|| art::hue_of(name), |r| r.hue);
        let hit = ui.interact(rect, ui.id().with(("game", &g.slug)), egui::Sense::hover());
        let over = hit.contains_pointer();
        let time = if theme::motion() { 0.18 } else { 0.0 };
        let hov = ui.ctx().animate_bool_with_time(hit.id, over, time);
        let rect = rect.translate(vec2(0.0, -2.0 * hov));
        let radius = theme::RADIUS_LG;
        art::surface(ui.painter(), rect, radius, hov);
        let top = Rect::from_min_size(rect.min, vec2(rect.width(), 108.0)).shrink(1.0);
        let round = Rounding {
            nw: radius - 1.0,
            ne: radius - 1.0,
            sw: 0.0,
            se: 0.0,
        };
        let banner = remote.and_then(|r| r.banner.as_deref());
        art::banner(
            ui,
            &mut self.images,
            top,
            round,
            banner,
            hue,
            1.0 + hov * 0.03,
        );
        art::gradient(
            ui.painter(),
            top,
            round,
            vec2(0.0, 1.0),
            alpha(Color32::BLACK, 0.12),
            Color32::from_rgb(0x11, 0x14, 0x18),
        );
        let (label, tone, icon) = if g.ready {
            ("Ready", Tone::Success, Icon::Check)
        } else {
            ("No mod folder yet", Tone::Warning, Icon::Folder)
        };
        let pw = w::pill_width(ui, label, Some(icon));
        let at = pos2(top.right() - 12.0 - pw, top.top() + 24.0);
        let back = Rect::from_min_size(at - vec2(0.0, 12.0), vec2(pw, 24.0));
        ui.painter()
            .rect_filled(back, 12.0, Color32::from_black_alpha(190));
        w::pill_at(ui, at, label, tone, Some(icon));

        let x = rect.left() + 18.0;
        let tile = Rect::from_min_size(pos2(x, rect.top() + 72.0), Vec2::splat(54.0));
        art::shadow(
            ui.painter(),
            tile.translate(vec2(0.0, 4.0)),
            13.0,
            18.0,
            Color32::from_black_alpha(160),
        );
        let art_path = remote.and_then(|r| r.icon.as_deref());
        art::tile(ui, &mut self.images, tile, art_path, name, hue);
        let tx = tile.right() + 13.0;
        let tw = rect.right() - 14.0 - tx;
        w::line(
            ui,
            pos2(tx, tile.top() + 19.0),
            name,
            16.5,
            Weight::Bold,
            theme::INK,
            tw,
        );
        let count = format!(
            "{} {} \u{00B7} {}",
            g.installed_mods,
            plural(g.installed_mods, "mod", "mods"),
            g.source.label()
        );
        w::line(
            ui,
            pos2(tx, tile.top() + 41.0),
            &count,
            13.0,
            Weight::Medium,
            theme::MUTED,
            tw,
        );

        let path = g.path.as_deref().unwrap_or("No folder chosen");
        let line =
            Rect::from_min_size(pos2(x, rect.top() + 140.0), vec2(rect.width() - 36.0, 22.0));
        Icon::Folder.paint(
            ui.painter(),
            line.left_center() + vec2(7.0, 0.0),
            14.0,
            theme::DIM,
        );
        let shown = keep_end(ui, path, line.width() - 22.0);
        w::line(
            ui,
            line.left_center() + vec2(20.0, 0.0),
            &shown,
            12.5,
            Weight::Regular,
            theme::MUTED,
            line.width() - 18.0,
        );
        ui.interact(line, hit.id.with("path"), egui::Sense::hover())
            .on_hover_text(path);

        let mut act = None;
        let row = Rect::from_min_max(
            pos2(x, rect.bottom() - 50.0),
            pos2(rect.right() - 12.0, rect.bottom() - 16.0),
        );
        let layout = egui::Layout::left_to_right(egui::Align::Center);
        w::inside(ui, row, layout, |ui| {
            ui.push_id(("actions", &g.slug), |ui| {
                ui.spacing_mut().item_spacing.x = 6.0;
                if let Some(r) = remote.filter(|r| r.mods > 0) {
                    let label = format!("{} mods", compact(r.mods));
                    if Btn::ghost(&label).icon(Icon::Search).small().show(ui) {
                        act = Some(Act::Browse(r.slug.clone()));
                    }
                }
                if let (true, Some(path)) = (g.ready, &g.path) {
                    if Btn::ghost("Folder").icon(Icon::Folder).small().show(ui) {
                        act = Some(Act::Open(path.clone()));
                    }
                }
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    if w::icon_button(ui, Icon::Sliders, "Choose another mod folder") {
                        let slug = remote.map_or(&g.slug, |r| &r.slug);
                        act = Some(Act::Pick(slug.clone(), name.to_string()));
                    }
                });
            });
        });
        act
    }

    fn add_games(&mut self, ui: &mut Ui) {
        w::section_header(ui, "Add another game", "", |_| {});
        w::muted(
            ui,
            "Pick a game from the catalog and point to the folder where its mods belong.",
        );
        ui.add_space(8.0);
        if let Some(error) = self.remote_games_error.clone() {
            let mut again = false;
            w::notice(
                ui,
                Tone::Danger,
                Icon::Alert,
                "The game list could not be loaded",
                &error,
                |ui| again = Btn::ghost("Try again").icon(Icon::Refresh).small().show(ui),
            );
            if again {
                self.fetch_remote_games();
            }
            return;
        }
        let width = ui.available_width();
        let before = self.game_query.clone();
        let hint = "Search all games";
        w::input(
            ui,
            &mut self.game_query,
            hint,
            Some(Icon::Search),
            width,
            44.0,
            false,
        );
        if before != self.game_query {
            self.game_limit = 24;
        }
        ui.add_space(8.0);
        if self.remote_games.is_empty() {
            w::grid(ui, 9, 290.0, 3, 74.0, |ui, _, rect| {
                art::skeleton(ui, rect, theme::RADIUS_LG);
            });
            return;
        }
        let q = self.game_query.trim().to_lowercase();
        let matches: Vec<RemoteGame> = self
            .remote_games
            .iter()
            .filter(|g| q.is_empty() || g.name.to_lowercase().contains(&q))
            .filter(|g| self.local_game(&g.slug, &g.name).is_none())
            .cloned()
            .collect();
        if matches.is_empty() {
            w::empty_state(
                ui,
                Icon::Search,
                "No other game matches that",
                "It may already be in your library above, or it has no mods in the catalog yet.",
                |_| {},
            );
            return;
        }
        let shown = matches.len().min(self.game_limit);
        let mut act = None;
        w::grid(ui, shown, 290.0, 3, 74.0, |ui, i, rect| {
            let g = &matches[i];
            let label = format!("Choose the mod folder for {}", g.name);
            let r = w::click_area(ui, rect, ui.id().with(("add", &g.slug)), &label);
            let hov = w::hover(ui, &r);
            art::surface(ui.painter(), rect, theme::RADIUS_LG, hov * 0.8);
            let tile =
                Rect::from_center_size(rect.left_center() + vec2(37.0, 0.0), Vec2::splat(44.0));
            art::tile(
                ui,
                &mut self.images,
                tile,
                g.icon.as_deref(),
                &g.name,
                g.hue,
            );
            let x = tile.right() + 13.0;
            let room = rect.right() - 48.0 - x;
            let y = rect.center().y;
            w::line(
                ui,
                pos2(x, y - 10.0),
                &g.name,
                14.0,
                Weight::Semi,
                theme::INK,
                room,
            );
            let note = [g.genre.clone(), format!("{} mods", compact(g.mods))]
                .into_iter()
                .filter(|s| !s.is_empty())
                .collect::<Vec<_>>()
                .join(" \u{00B7} ");
            w::line(
                ui,
                pos2(x, y + 11.0),
                &note,
                12.5,
                Weight::Regular,
                theme::MUTED,
                room,
            );
            let c = rect.right_center() - vec2(27.0, 0.0);
            ui.painter().circle(
                c,
                14.0,
                alpha(theme::ACCENT, 0.08 + hov * 0.5),
                Stroke::new(1.0_f32, alpha(theme::ACCENT_HOVER, 0.25 + hov * 0.5)),
            );
            let tint = mix(theme::ACCENT_HOVER, theme::INK, hov);
            Icon::Folder.paint(ui.painter(), c, 14.0, tint);
            w::focus_ring(ui, &r, rect, theme::RADIUS_LG);
            if r.on_hover_text(g.tagline.as_str()).clicked() {
                act = Some(Act::Pick(g.slug.clone(), g.name.clone()));
            }
        });
        if matches.len() > shown {
            ui.add_space(8.0);
            let left = matches.len() - shown;
            if Btn::ghost(&format!("Show {} more", left.min(24)))
                .full()
                .show(ui)
            {
                self.game_limit += 24;
            }
        }
        self.game_act(act);
    }
}

/// The end of a path says more than its start, so cut it at the front.
pub fn keep_end(ui: &Ui, path: &str, width: f32) -> String {
    let fits = |s: &str| !w::clamp(ui, s, 12.5, Weight::Regular, theme::MUTED, width, 1).elided;
    if fits(path) {
        return path.to_string();
    }
    let sep = if path.contains('\\') { '\\' } else { '/' };
    let mut rest = path;
    while let Some(i) = rest[1..].find(sep) {
        rest = &rest[i + 1..];
        let short = format!("\u{2026}{rest}");
        if fits(&short) {
            return short;
        }
    }
    path.to_string()
}
