use super::{history_row, RowAction};
use crate::app::{human_size, CompanionApp, Screen};
use crate::art;
use crate::icons::Icon;
use crate::models::{DownloadItem, DownloadSource, DownloadState};
use crate::theme::{self, alpha, mix, Weight};
use crate::widgets::{self as w, Btn, Tone};
use eframe::egui::{pos2, vec2, Color32, Rect, Stroke, Ui, Vec2};

impl CompanionApp {
    pub fn downloads_screen(&mut self, ui: &mut Ui) {
        let connected = !self.config.token.is_empty();
        let mut check = false;
        w::page_header(
            ui,
            "Downloads",
            "Every mod, tracked",
            "From the first byte to the right folder, including what you sent from your phone.",
            |ui| {
                if connected {
                    check = Btn::ghost("Check my queue")
                        .icon(Icon::Refresh)
                        .busy(self.checking_queue)
                        .show(ui);
                }
            },
        );
        if check {
            self.sync_queue(false);
        }

        let active: Vec<DownloadItem> = self.downloads.active().cloned().collect();
        let finished: Vec<DownloadItem> = self.downloads.finished().cloned().collect();
        if active.is_empty() && finished.is_empty() {
            let mut go = false;
            w::empty_state(
                ui,
                Icon::Download,
                "No downloads yet",
                "Mods you install here or send from your phone show up on this page, with their progress and the folder they went to.",
                |ui| go = Btn::primary("Find mods").icon(Icon::Search).show(ui),
            );
            if go {
                self.nav(Screen::Discover);
            }
            return;
        }
        if !active.is_empty() {
            let note = format!("{} in progress", active.len());
            w::section_header(ui, "Active", &note, |_| {});
            for item in &active {
                self.active_card(ui, item);
                ui.add_space(6.0);
            }
            ui.add_space(22.0);
        }
        if finished.is_empty() {
            return;
        }

        let installed = finished.iter().filter(|i| i.is_installed()).count();
        let failed = finished.len() - installed;
        let mut clear = false;
        w::section_header(ui, "History", "", |ui| {
            clear = Btn::ghost("Clear history")
                .icon(Icon::Trash)
                .small()
                .show(ui);
        });
        let options = [
            format!("All {}", finished.len()),
            format!("Installed {installed}"),
            format!("Failed {failed}"),
        ];
        w::segmented(ui, "history", &options, &mut self.download_filter);
        ui.add_space(8.0);
        let filter = self.download_filter;
        let shown: Vec<_> = finished
            .iter()
            .filter(|i| match filter {
                1 => i.is_installed(),
                2 => i.is_failed(),
                _ => true,
            })
            .collect();
        if shown.is_empty() {
            w::muted(ui, "Nothing in this list.");
        }
        for item in shown {
            let hue = self.hue(&item.game_slug, &item.game);
            let action = history_row(ui, &mut self.images, item, hue);
            self.row_action(action);
            ui.add_space(4.0);
        }
        if clear {
            self.downloads.clear_finished();
            self.toast(
                Tone::Neutral,
                "History cleared. Installed files stay where they are.",
            );
        }
    }

    pub fn row_action(&mut self, action: Option<RowAction>) {
        match action {
            Some(RowAction::Remove(id)) => self.downloads.remove(id),
            Some(RowAction::Retry(id)) => self.retry(id),
            Some(RowAction::Reveal(path)) => {
                if let Some(dir) = std::path::Path::new(&path).parent() {
                    self.open_folder(dir);
                }
            }
            Some(RowAction::Page(slug)) => {
                let url = self.site(&format!("/mods/{}", crate::api::urlencode(&slug)));
                self.open_url(&url);
            }
            None => {}
        }
    }

    fn active_card(&mut self, ui: &mut Ui, item: &DownloadItem) {
        let rect = w::block(ui, 138.0);
        let waiting = item.state == DownloadState::Queued;
        let p = ui.painter();
        if !waiting {
            art::shadow(
                p,
                rect.shrink(6.0),
                theme::RADIUS_XL,
                40.0,
                alpha(theme::ACCENT, 0.20),
            );
        }
        art::surface(p, rect, theme::RADIUS_XL, 0.0);
        if !waiting {
            let clip = p.with_clip_rect(rect.shrink(1.0).intersect(p.clip_rect()));
            art::glow(
                &clip,
                rect.left_top(),
                vec2(340.0, 190.0),
                theme::ACCENT,
                0.16,
            );
            p.rect_stroke(
                rect.shrink(0.5),
                theme::RADIUS_XL,
                Stroke::new(1.0_f32, alpha(theme::ACCENT_HOVER, 0.38)),
            );
        }
        let icon = Rect::from_min_size(rect.min + vec2(20.0, 20.0), Vec2::splat(52.0));
        let hue = self.hue(&item.game_slug, &item.game);
        let art_path = item.icon.as_deref();
        art::tile(ui, &mut self.images, icon, art_path, &item.mod_name, hue);

        let (fraction, left, right) = match item.state {
            DownloadState::Downloading { downloaded, total } if total > 0 => {
                let f = downloaded as f32 / total as f32;
                let mut parts = vec![format!(
                    "{} of {}",
                    human_size(downloaded),
                    human_size(total)
                )];
                if let Some(speed) = self.downloads.speed(item.id) {
                    parts.push(format!("{}/s", human_size(speed as u64)));
                    parts.push(time_left((total - downloaded) as f64 / speed));
                }
                (
                    Some(f),
                    parts.join(" \u{00B7} "),
                    format!("{:.0}%", f * 100.0),
                )
            }
            DownloadState::Downloading { downloaded, .. } => {
                (None, human_size(downloaded), String::new())
            }
            DownloadState::Queued => (
                Some(0.0),
                "Waiting for a free slot".to_string(),
                String::new(),
            ),
            DownloadState::Preparing => (None, "Looking up the file".into(), String::new()),
            DownloadState::Verifying => (Some(1.0), "Comparing the checksum".into(), "100%".into()),
            _ => (Some(1.0), "Moving it into place".into(), "100%".into()),
        };

        // Steps on the right: download, verify, install.
        let step = match item.state {
            DownloadState::Queued => 0,
            DownloadState::Preparing | DownloadState::Downloading { .. } => 1,
            DownloadState::Verifying => 2,
            _ => 3,
        };
        let mut x = rect.right() - 22.0;
        for (i, (icon, label)) in [
            (Icon::Download, "Download"),
            (Icon::Shield, "Verify"),
            (Icon::Box, "Install"),
        ]
        .into_iter()
        .enumerate()
        .rev()
        {
            let n = i + 1;
            let (color, text) = match n.cmp(&step) {
                std::cmp::Ordering::Less => (theme::SUCCESS_HOVER, theme::SOFT),
                std::cmp::Ordering::Equal => (theme::ACCENT_HOVER, theme::INK),
                std::cmp::Ordering::Greater => (theme::DIM, theme::DIM),
            };
            let g = w::clamp(ui, label, 12.5, Weight::Semi, text, 100.0, 1);
            x -= g.size().x;
            let y = rect.top() + 46.0;
            ui.painter().galley(pos2(x, y - g.size().y / 2.0), g, text);
            x -= 18.0;
            let c = pos2(x, y);
            let p = ui.painter();
            p.circle_filled(c, 12.0, mix(theme::SURFACE_1, color, 0.22));
            let done = n < step;
            (if done { Icon::Check } else { icon }).paint(p, c, 13.0, color);
            x -= 12.0;
            if i > 0 {
                let line = if n <= step {
                    theme::SUCCESS
                } else {
                    theme::BORDER_HOVER
                };
                p.hline(x - 24.0..=x - 8.0, y, Stroke::new(1.5_f32, line));
                x -= 32.0;
            }
        }

        let tx = icon.right() + 16.0;
        let width = x - 24.0 - tx;
        let y = icon.center().y;
        w::line(
            ui,
            pos2(tx, y - 12.0),
            &item.mod_name,
            16.0,
            Weight::Bold,
            theme::INK,
            width,
        );
        let mut meta = super::meta(item);
        if item.source == DownloadSource::Phone {
            meta.push_str(" \u{00B7} from your phone");
        }
        w::line(
            ui,
            pos2(tx, y + 12.0),
            &meta,
            13.0,
            Weight::Regular,
            theme::MUTED,
            width,
        );

        let bar = Rect::from_min_max(
            pos2(rect.left() + 20.0, rect.bottom() - 48.0),
            pos2(rect.right() - 20.0, rect.bottom() - 40.0),
        );
        if waiting {
            ui.painter()
                .rect_filled(bar, 4.0, alpha(Color32::WHITE, 0.07));
        } else {
            art::progress(ui, bar, fraction, theme::ACCENT_HOVER);
        }
        let y = rect.bottom() - 20.0;
        w::line(
            ui,
            pos2(bar.left(), y),
            &left,
            12.5,
            Weight::Medium,
            theme::SOFT,
            bar.width() - 60.0,
        );
        let g = w::clamp(ui, &right, 12.5, Weight::Bold, theme::INK, 60.0, 1);
        ui.painter().galley(
            pos2(bar.right() - g.size().x, y - g.size().y / 2.0),
            g,
            theme::INK,
        );
    }
}

fn time_left(seconds: f64) -> String {
    let s = seconds.ceil().max(1.0) as u64;
    if s < 60 {
        format!("{s} s left")
    } else if s < 3600 {
        format!("{} min left", s.div_ceil(60))
    } else {
        "over an hour left".into()
    }
}
