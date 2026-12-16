use super::{mod_card, MOD_CARD_HEIGHT};
use crate::api::SearchParams;
use crate::app::CompanionApp;
use crate::art;
use crate::icons::Icon;
use crate::theme::{self, alpha, Weight};
use crate::widgets::{self as w, Btn, Choice, Tone};
use eframe::egui::{self, pos2, vec2, Align2, Key, Rect, Stroke, Ui};

const SORTS: [(&str, &str); 4] = [
    ("", "Most downloaded"),
    ("updated", "Recently updated"),
    ("newest", "Newest"),
    ("rating", "Best rated"),
];
const CATEGORIES: [&str; 5] = ["Gameplay", "Graphics", "Content", "Utility", "Library"];
/// Offered until a game is chosen. After that the game's own loaders are used.
const LOADERS: [&str; 8] = [
    "Fabric",
    "Forge",
    "NeoForge",
    "Quilt",
    "BepInEx",
    "SMAPI",
    "Thunderstore",
    "Workshop",
];

impl CompanionApp {
    pub fn discover_screen(&mut self, ui: &mut Ui) {
        w::page_header(
            ui,
            "Discover",
            "Find mods for your games",
            "The live ModPlatform catalog. Search it, filter it, open what looks good.",
            |_| {},
        );
        let mut run = self.search_bar(ui);
        ui.add_space(6.0);
        run |= self.filters(ui);
        ui.add_space(20.0);
        if run {
            self.search();
        }
        self.results(ui);
    }

    fn search_bar(&mut self, ui: &mut Ui) -> bool {
        let width = ui.available_width();
        let c = &mut self.catalog;
        let mut go = false;
        ui.horizontal(|ui| {
            let field = w::input(
                ui,
                &mut c.params.query,
                "Search mods, games or creators",
                Some(Icon::Search),
                width - 136.0,
                48.0,
                false,
            );
            if c.focus_search {
                field.request_focus();
                c.focus_search = false;
            }
            go = field.lost_focus() && ui.input(|i| i.key_pressed(Key::Enter));
            let right = pos2(field.rect.right() + 12.0, field.rect.center().y);
            if c.params.query.is_empty() {
                if !field.has_focus() {
                    let key = if cfg!(target_os = "macos") {
                        "Cmd K"
                    } else {
                        "Ctrl K"
                    };
                    let r = Rect::from_min_size(right - vec2(66.0, 12.0), vec2(54.0, 24.0));
                    ui.painter().rect(
                        r,
                        6.0,
                        theme::SURFACE_2,
                        Stroke::new(1.0_f32, theme::BORDER_HOVER),
                    );
                    w::center_text(ui, r.center(), key, 11.5, Weight::Semi, theme::MUTED);
                }
            } else {
                let r = Rect::from_center_size(right + vec2(4.0, 0.0), vec2(28.0, 28.0));
                let clear = w::click_area(ui, r, ui.id().with("clear"), "Clear search");
                let tint = theme::mix(theme::MUTED, theme::INK, w::hover(ui, &clear));
                Icon::Cross.paint(ui.painter(), r.center(), 15.0, tint);
                if clear.clicked() {
                    c.params.query.clear();
                    go = true;
                }
            }
            ui.add_space(2.0);
            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                go |= Btn::primary("Search").tall().full().show(ui);
            });
        });
        go
    }

    fn filters(&mut self, ui: &mut Ui) -> bool {
        let mut games = vec![Choice::plain("", "All games")];
        // Games on this computer come first.
        let local = |slug: &str, name: &str| self.local_game(slug, name).is_some();
        let (mine, rest): (Vec<_>, Vec<_>) = self
            .remote_games
            .iter()
            .filter(|g| g.mods > 0)
            .partition(|g| local(&g.slug, &g.name));
        let mine_count = mine.len();
        for (i, g) in mine.into_iter().chain(rest).enumerate() {
            games.push(Choice {
                value: g.slug.clone(),
                label: g.name.clone(),
                note: if i < mine_count {
                    "On this PC".into()
                } else {
                    crate::app::compact(g.mods)
                },
                art: Some((g.icon.clone(), g.hue)),
            });
        }
        let picked = self
            .remote_games
            .iter()
            .find(|g| g.slug == self.catalog.params.game)
            .map(|g| g.loaders.clone())
            .filter(|l| !l.is_empty())
            .unwrap_or_else(|| LOADERS.map(String::from).to_vec());
        let mut loaders = vec![Choice::plain("", "Any loader")];
        loaders.extend(picked.iter().map(|l| Choice::plain(l, l)));
        let mut categories = vec![Choice::plain("", "All categories")];
        categories.extend(CATEGORIES.map(|c| Choice::plain(c, c)));
        let sorts = SORTS.map(|(v, l)| Choice::plain(v, l));

        let p = &mut self.catalog.params;
        let images = &mut self.images;
        let mut changed = false;
        let width = (ui.available_width() - 14.0 * 3.0) / 4.0;
        ui.horizontal(|ui| {
            ui.spacing_mut().item_spacing.x = 14.0;
            if let Some(v) = w::select(ui, images, "game", "All games", &p.game, &games, width) {
                changed |= v != p.game;
                p.loader.clear();
                p.game = v;
            }
            let title = "All categories";
            if let Some(v) = w::select(
                ui,
                images,
                "category",
                title,
                &p.category,
                &categories,
                width,
            ) {
                changed |= v != p.category;
                p.category = v;
            }
            let title = "Any loader";
            if let Some(v) = w::select(ui, images, "loader", title, &p.loader, &loaders, width) {
                changed |= v != p.loader;
                p.loader = v;
            }
            let title = SORTS[0].1;
            if let Some(v) = w::select(ui, images, "sort", title, &p.sort, &sorts, width) {
                changed |= v != p.sort;
                p.sort = v;
            }
        });
        changed
    }

    fn results(&mut self, ui: &mut Ui) {
        let c = &self.catalog;
        if c.loading {
            ui.add_space(40.0);
            w::grid(ui, 8, 250.0, 4, MOD_CARD_HEIGHT, |ui, _, rect| {
                art::skeleton(ui, rect, theme::RADIUS_LG);
            });
            return;
        }
        if let Some(error) = c.error.clone().filter(|_| c.mods.is_empty()) {
            let mut again = false;
            w::notice(
                ui,
                Tone::Danger,
                Icon::Alert,
                "The catalog could not be loaded",
                &error,
                |ui| again = Btn::ghost("Try again").icon(Icon::Refresh).small().show(ui),
            );
            if again {
                self.search();
            }
            return;
        }
        let filtered = c.params != SearchParams::default();
        if c.mods.is_empty() {
            let mut clear = false;
            w::empty_state(
                ui,
                Icon::Search,
                "No mods match that",
                "Try a shorter word, another spelling or fewer filters.",
                |ui| {
                    if filtered {
                        clear = Btn::ghost("Clear all filters").show(ui);
                    }
                },
            );
            if clear {
                self.catalog.params = SearchParams::default();
                self.search();
            }
            return;
        }

        let mut clear = false;
        let title = format!("{} mods", thousands(c.total));
        w::section_header(ui, &title, "", |ui| {
            if filtered {
                clear = w::link(ui, "Clear filters");
            }
        });
        let mods = std::mem::take(&mut self.catalog.mods);
        let mut open = None;
        w::grid(ui, mods.len(), 250.0, 4, MOD_CARD_HEIGHT, |ui, i, rect| {
            let (hue, art) = self.game_art(&mods[i].game_slug, &mods[i].game);
            if mod_card(ui, &mut self.images, rect, &mods[i], hue, art.as_deref()) {
                open = Some(mods[i].clone());
            }
        });
        self.catalog.mods = mods;
        ui.add_space(14.0);
        self.load_more(ui);
        if clear {
            self.catalog.params = SearchParams::default();
            self.search();
        } else if let Some(m) = open {
            self.open_mod(m);
        }
    }

    /// Fetches the next page when the end of the list comes into view.
    fn load_more(&mut self, ui: &mut Ui) {
        let shown = self.catalog.mods.len();
        if shown as i64 >= self.catalog.total {
            return;
        }
        let rect = w::block(ui, 48.0);
        if !ui.is_rect_visible(rect.expand(300.0)) {
            return;
        }
        if self.catalog.error.is_some() {
            w::inside(
                ui,
                Rect::from_center_size(rect.center(), vec2(150.0, 40.0)),
                egui::Layout::left_to_right(egui::Align::Center),
                |ui| {
                    if Btn::ghost("Load more").icon(Icon::Refresh).full().show(ui) {
                        self.search_more();
                    }
                },
            );
            return;
        }
        if !self.catalog.loading_more {
            self.search_more();
        }
        art::spinner(
            ui,
            rect.center() - vec2(62.0, 0.0),
            8.0,
            theme::ACCENT_HOVER,
        );
        ui.painter().text(
            rect.center() - vec2(42.0, 0.0),
            Align2::LEFT_CENTER,
            "Loading more mods",
            theme::font(13.5, Weight::Medium),
            alpha(theme::SOFT, 0.9),
        );
    }
}

fn thousands(n: i64) -> String {
    let digits = n.max(0).to_string();
    let mut out = String::new();
    for (i, c) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i).is_multiple_of(3) {
            out.push(',');
        }
        out.push(c);
    }
    out
}

#[cfg(test)]
mod tests {
    #[test]
    fn thousands_are_grouped() {
        for (n, want) in [
            (7, "7"),
            (999, "999"),
            (10_902, "10,902"),
            (1_000_000, "1,000,000"),
        ] {
            assert_eq!(super::thousands(n), want);
        }
    }
}
