use super::games::keep_end;
use crate::app::{CompanionApp, Connection};
use crate::art;
use crate::icons::Icon;
use crate::persistence;
use crate::theme::{self, Weight};
use crate::widgets::{self as w, Btn, Tone};
use eframe::egui::{self, pos2, vec2, Align, Layout, Rect, Sense, Ui, UiBuilder, Vec2};

impl CompanionApp {
    pub fn settings_screen(&mut self, ui: &mut Ui) {
        w::page_header(
            ui,
            "Settings",
            "Make it yours",
            "Changes are saved as soon as you make them. Only the connection has its own button.",
            |_| {},
        );
        section(
            ui,
            Icon::Link,
            "Connection",
            "Links this computer to your account, so your phone can send mods to it.",
            |ui| self.connection_card(ui),
        );
        section(
            ui,
            Icon::Grid,
            "Finding games",
            "Where the companion looks, and the folders you chose yourself.",
            |ui| self.detection_card(ui),
        );
        section(
            ui,
            Icon::Download,
            "Downloads",
            "How mods come in and how they are checked.",
            |ui| self.downloads_card(ui),
        );
        section(
            ui,
            Icon::Sliders,
            "Appearance",
            "Size and movement of the interface.",
            |ui| self.appearance_card(ui),
        );
        section(
            ui,
            Icon::Monitor,
            "Startup",
            "Whether the companion launches on its own, and how it opens.",
            |ui| self.startup_card(ui),
        );
        section(
            ui,
            Icon::Settings,
            "Advanced",
            "Files for support, and starting over.",
            |ui| self.advanced_card(ui),
        );
    }

    fn connection_card(&mut self, ui: &mut Ui) {
        let width = ui.available_width();
        label(ui, "Server");
        let hint = "https://modplatform.stratahost.xyz";
        let a = w::input(ui, &mut self.server_draft, hint, None, width, 42.0, false);
        ui.add_space(8.0);
        label(ui, "Device token");
        let hint = "Starts with mpd_";
        let icon = Some(Icon::Shield);
        let b = w::input(ui, &mut self.token_draft, hint, icon, width, 42.0, true);
        ui.add_space(2.0);
        let mut library = false;
        ui.horizontal(|ui| {
            ui.spacing_mut().item_spacing.x = 4.0;
            ui.label(theme::text(
                "Create or revoke tokens in your",
                13.0,
                Weight::Regular,
                theme::MUTED,
            ));
            library = w::link(ui, "ModPlatform library");
        });
        if library {
            let url = self.site("/library");
            self.open_url(&url);
        }
        ui.add_space(8.0);
        let enter =
            (a.lost_focus() || b.lost_focus()) && ui.input(|i| i.key_pressed(egui::Key::Enter));
        let busy = matches!(self.connection, Connection::Testing);
        let mut save = enter;
        let mut forget = false;
        ui.horizontal(|ui| {
            save |= Btn::primary("Save and test").busy(busy).show(ui);
            if !self.config.token.is_empty() {
                forget = Btn::ghost("Disconnect").show(ui);
            }
        });
        if save && !busy {
            self.save_connection();
        }
        if forget {
            self.token_draft.clear();
            self.config.token.clear();
            self.save_config();
            self.connection = Connection::Idle;
            self.toast(
                Tone::Neutral,
                "This computer is disconnected. Revoke the token in your library too.",
            );
        }
        match &self.connection {
            Connection::Good => {
                ui.add_space(8.0);
                let body = if self.config.token.is_empty() {
                    "The server answers. Add a device token to receive mods from your phone."
                } else {
                    "The server answers and accepts this computer."
                };
                w::notice(ui, Tone::Success, Icon::Check, "Connected", body, |_| {});
            }
            Connection::Bad(e) => {
                ui.add_space(8.0);
                w::notice(
                    ui,
                    Tone::Danger,
                    Icon::Alert,
                    "That did not work",
                    e,
                    |_| {},
                );
            }
            _ => {}
        }
    }

    fn detection_card(&mut self, ui: &mut Ui) {
        let mut steam = self.config.scan_steam();
        let mut minecraft = self.config.scan_minecraft();
        let mut changed = switch(
            ui,
            "Steam",
            "Every Steam library on this computer.",
            &mut steam,
        );
        w::divider(ui);
        changed |= switch(
            ui,
            "Minecraft",
            "The folder of the official Minecraft launcher.",
            &mut minecraft,
        );
        if changed {
            self.config.scan_steam = Some(steam);
            self.config.scan_minecraft = Some(minecraft);
            self.save_config();
            self.scan_games();
        }
        let mut paths: Vec<(String, String)> =
            self.config.custom_paths.clone().into_iter().collect();
        paths.sort();
        let mut remove = None;
        for (slug, path) in &paths {
            w::divider(ui);
            let name = self
                .remote_game(slug, slug)
                .map_or_else(|| slug.clone(), |g| g.name.clone());
            let icon = self.remote_game(slug, slug).and_then(|g| g.icon.clone());
            let hue = self.hue(slug, &name);
            let rect = w::block(ui, 60.0);
            let tile =
                Rect::from_center_size(rect.left_center() + vec2(18.0, 0.0), Vec2::splat(36.0));
            art::tile(ui, &mut self.images, tile, icon.as_deref(), &name, hue);
            let x = tile.right() + 12.0;
            let room = rect.right() - 50.0 - x;
            let y = rect.center().y;
            w::line(
                ui,
                pos2(x, y - 10.0),
                &name,
                14.0,
                Weight::Semi,
                theme::INK,
                room,
            );
            let shown = keep_end(ui, path, room);
            w::line(
                ui,
                pos2(x, y + 10.0),
                &shown,
                12.5,
                Weight::Regular,
                theme::MUTED,
                room,
            );
            let right = Rect::from_min_max(pos2(rect.right() - 40.0, rect.top()), rect.max);
            w::inside(ui, right, Layout::right_to_left(Align::Center), |ui| {
                ui.push_id(slug, |ui| {
                    if w::icon_button(ui, Icon::Trash, "Forget this folder") {
                        remove = Some(slug.clone());
                    }
                });
            });
        }
        if let Some(slug) = remove {
            self.remove_custom_path(&slug);
        }
    }

    fn downloads_card(&mut self, ui: &mut Ui) {
        let mut verify = self.config.verify_files;
        if switch(
            ui,
            "Verify files",
            "Compare the SHA-256 checksum and refuse files that do not match.",
            &mut verify,
        ) {
            self.config.verify_files = verify;
            self.save_config();
        }
        w::divider(ui);
        let mut auto = self.config.auto_sync;
        if switch(
            ui,
            "Install from my phone automatically",
            "Looks in your queue on a timer while the companion is open.",
            &mut auto,
        ) {
            self.config.auto_sync = auto;
            self.save_config();
        }
        if auto {
            w::divider(ui);
            let mut minutes = self.config.interval_minutes as u32;
            if stepper(
                ui,
                "Check every",
                "Minutes between two checks.",
                &mut minutes,
                1,
                60,
            ) {
                self.config.interval_minutes = minutes as u64;
                self.save_config();
            }
        }
        w::divider(ui);
        let mut count = self.config.concurrent_downloads;
        if stepper(
            ui,
            "Downloads at once",
            "The rest waits for a free slot.",
            &mut count,
            1,
            6,
        ) {
            self.config.concurrent_downloads = count;
            self.save_config();
        }
    }

    fn appearance_card(&mut self, ui: &mut Ui) {
        let mut compact = self.config.compact_density;
        let mut reduced = self.config.reduced_motion;
        let mut changed = switch(
            ui,
            "Compact",
            "Everything a bit smaller, so more fits.",
            &mut compact,
        );
        w::divider(ui);
        changed |= switch(
            ui,
            "Less movement",
            "Stops the animations and uses less power.",
            &mut reduced,
        );
        if changed {
            self.config.compact_density = compact;
            self.config.reduced_motion = reduced;
            self.save_config();
            theme::apply_preferences(ui.ctx(), compact, reduced);
        }
    }

    fn startup_card(&mut self, ui: &mut Ui) {
        if !crate::autostart::supported() {
            w::muted(ui, "Not available on this platform.");
            return;
        }
        let mut on_boot = self.config.start_on_boot;
        if switch(
            ui,
            "Start when you log in",
            "Launches the companion on its own, with the OS.",
            &mut on_boot,
        ) {
            match crate::autostart::set_enabled(on_boot) {
                Ok(()) => {
                    self.config.start_on_boot = on_boot;
                    self.save_config();
                }
                Err(e) => self.toast(Tone::Danger, format!("Could not change this: {e}")),
            }
        }
        w::divider(ui);
        let mut minimized = self.config.start_minimized;
        if switch(
            ui,
            "Start minimized",
            "Opens in the background instead of popping up every time.",
            &mut minimized,
        ) {
            self.config.start_minimized = minimized;
            self.save_config();
        }
    }

    fn advanced_card(&mut self, ui: &mut Ui) {
        let (mut folder, mut export, mut reset) = (false, false, false);
        setting(
            ui,
            "Settings folder",
            "Where the companion keeps its files.",
            |ui| {
                folder = Btn::ghost("Open").icon(Icon::Folder).small().show(ui);
            },
        );
        w::divider(ui);
        setting(
            ui,
            "Diagnostics",
            "A file you can share with support. Your token is never in it.",
            |ui| export = Btn::ghost("Export").icon(Icon::External).small().show(ui),
        );
        w::divider(ui);
        if self.confirm_reset {
            ui.add_space(8.0);
            let (mut yes, mut no) = (false, false);
            w::notice(
                ui,
                Tone::Danger,
                Icon::Alert,
                "Reset all settings?",
                "Removes your token and chosen folders. This cannot be undone.",
                |ui| {
                    yes = Btn::danger("Reset").small().show(ui);
                    no = Btn::ghost("Cancel").small().show(ui);
                },
            );
            ui.add_space(8.0);
            if yes {
                self.reset(ui.ctx());
            } else if no {
                self.confirm_reset = false;
            }
        } else {
            setting(
                ui,
                "Start over",
                "Back to the default settings. Installed mods stay.",
                |ui| reset = Btn::danger("Reset").small().show(ui),
            );
        }
        if reset {
            self.confirm_reset = true;
        }
        if folder {
            self.open_folder(&persistence::config_folder());
        }
        if export {
            match persistence::export_diagnostics(
                &self.config,
                self.games.len(),
                &self.activity.entries,
            ) {
                Ok(path) => {
                    self.toast(Tone::Success, format!("Saved to {}", path.display()));
                }
                Err(e) => self.toast(Tone::Danger, format!("Could not save it: {e}")),
            }
        }
    }
}

/// Title and explanation on the left, card on the right. Stacked when it gets narrow.
fn section(ui: &mut Ui, icon: Icon, title: &str, body: &str, add: impl FnOnce(&mut Ui)) {
    let width = ui.available_width();
    let top = ui.cursor().min;
    let side = width > 780.0;
    let head_w = if side { 270.0 } else { width };
    let head = Rect::from_min_size(top, vec2(head_w, f32::INFINITY));
    let a = ui.allocate_new_ui(UiBuilder::new().max_rect(head), |ui| {
        ui.set_width(head_w);
        ui.horizontal_top(|ui| {
            let (r, _) = ui.allocate_exact_size(Vec2::splat(36.0), Sense::hover());
            w::icon_chip(ui, r, icon, theme::ACCENT);
            ui.add_space(6.0);
            ui.vertical(|ui| {
                ui.spacing_mut().item_spacing.y = 3.0;
                w::h2(ui, title);
                ui.label(theme::text(body, 13.0, Weight::Regular, theme::MUTED));
            });
        });
    });
    let left_bottom = a.response.rect.bottom();
    let at = if side {
        pos2(top.x + head_w + 30.0, top.y)
    } else {
        pos2(top.x, left_bottom + 12.0)
    };
    let body = Rect::from_min_size(at, vec2(top.x + width - at.x, f32::INFINITY));
    let b = ui.allocate_new_ui(UiBuilder::new().max_rect(body), |ui| {
        ui.set_width(body.width());
        w::card(ui, 20.0, add);
    });
    let bottom = left_bottom.max(b.response.rect.bottom());
    ui.advance_cursor_after_rect(Rect::from_min_max(top, pos2(top.x + width, bottom)));
    ui.add_space(22.0);
}

fn label(ui: &mut Ui, s: &str) {
    ui.label(theme::text(s, 13.0, Weight::Semi, theme::SOFT));
}

/// One setting: name and explanation left, control right.
fn setting(ui: &mut Ui, title: &str, body: &str, control: impl FnOnce(&mut Ui)) {
    let rect = w::block(ui, 60.0);
    let room = rect.width() - 130.0;
    let y = rect.center().y;
    w::line(
        ui,
        pos2(rect.left(), y - 10.0),
        title,
        14.0,
        Weight::Semi,
        theme::INK,
        room,
    );
    w::line(
        ui,
        pos2(rect.left(), y + 11.0),
        body,
        13.0,
        Weight::Regular,
        theme::MUTED,
        room,
    );
    let right = Rect::from_min_max(pos2(rect.right() - 126.0, rect.top()), rect.max);
    w::inside(ui, right, Layout::right_to_left(Align::Center), |ui| {
        ui.push_id(title, control);
    });
}

fn switch(ui: &mut Ui, title: &str, body: &str, on: &mut bool) -> bool {
    let mut changed = false;
    setting(ui, title, body, |ui| changed = w::toggle(ui, on, title));
    changed
}

fn stepper(ui: &mut Ui, title: &str, body: &str, value: &mut u32, min: u32, max: u32) -> bool {
    let before = *value;
    setting(ui, title, body, |ui| {
        ui.spacing_mut().item_spacing.x = 4.0;
        let plus = format!("Increase {}", title.to_lowercase());
        let minus = format!("Decrease {}", title.to_lowercase());
        if w::icon_button(ui, Icon::Plus, &plus) {
            *value += 1;
        }
        let (rect, _) = ui.allocate_exact_size(vec2(34.0, 32.0), Sense::hover());
        let text = value.to_string();
        w::center_text(ui, rect.center(), &text, 15.0, Weight::Bold, theme::INK);
        if w::icon_button(ui, Icon::Minus, &minus) {
            *value = value.saturating_sub(1);
        }
    });
    *value = (*value).clamp(min, max);
    before != *value
}
