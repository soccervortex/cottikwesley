use crate::app::CompanionApp;
use crate::art;
use crate::icons::Icon;
use crate::models::{ActivityEntry, ActivityKind};
use crate::theme::{self, alpha, Weight};
use crate::widgets::{self as w, Btn, Tone};
use eframe::egui::{pos2, vec2, Rect, Stroke, Ui};

impl CompanionApp {
    pub fn activity_screen(&mut self, ui: &mut Ui) {
        let any = !self.activity.entries.is_empty();
        let mut clear = false;
        w::page_header(
            ui,
            "Activity",
            "What the companion did",
            "A log of every install, kept on this computer only.",
            |ui| {
                if any && !self.confirm_clear {
                    clear = Btn::ghost("Clear log").icon(Icon::Trash).show(ui);
                }
            },
        );
        if clear {
            self.confirm_clear = true;
        }
        if self.confirm_clear {
            let (mut yes, mut no) = (false, false);
            w::notice(
                ui,
                Tone::Warning,
                Icon::Alert,
                "Clear the whole log?",
                "This cannot be undone. Your mods stay installed.",
                |ui| {
                    yes = Btn::danger("Clear log").small().show(ui);
                    no = Btn::ghost("Keep it").small().show(ui);
                },
            );
            ui.add_space(14.0);
            if yes {
                self.activity.clear();
            }
            if yes || no {
                self.confirm_clear = false;
            }
        }
        if self.activity.entries.is_empty() {
            w::empty_state(
                ui,
                Icon::Activity,
                "Nothing has happened yet",
                "Every install, from this computer or your phone, is written down here with its result.",
                |_| {},
            );
            return;
        }

        let problem =
            |e: &ActivityEntry| matches!(e.kind, ActivityKind::Error | ActivityKind::Warning);
        let entries = &self.activity.entries;
        let installs = entries
            .iter()
            .filter(|e| e.kind == ActivityKind::Success)
            .count();
        let problems = entries.iter().filter(|e| problem(e)).count();
        let options = [
            format!("Everything {}", entries.len()),
            format!("Installs {installs}"),
            format!("Problems {problems}"),
        ];
        w::segmented(ui, "activity", &options, &mut self.activity_filter);
        ui.add_space(14.0);

        let filter = self.activity_filter;
        let shown: Vec<&ActivityEntry> = self
            .activity
            .entries
            .iter()
            .filter(|e| match filter {
                1 => e.kind == ActivityKind::Success,
                2 => problem(e),
                _ => true,
            })
            .collect();
        if shown.is_empty() {
            w::muted(ui, "Nothing in this list.");
        }
        for day in shown.chunk_by(|a, b| date(a) == date(b)) {
            w::section_header(ui, &day_name(date(day[0])), "", |_| {});
            w::card(ui, 8.0, |ui| {
                ui.spacing_mut().item_spacing.y = 0.0;
                for (i, e) in day.iter().enumerate() {
                    row(ui, e, i > 0, i + 1 < day.len());
                }
            });
            ui.add_space(18.0);
        }
    }
}

fn row(ui: &mut Ui, e: &ActivityEntry, above: bool, below: bool) {
    let (icon, color) = match e.kind {
        ActivityKind::Success => (Icon::Check, theme::SUCCESS_HOVER),
        ActivityKind::Warning => (Icon::Alert, theme::WARNING),
        ActivityKind::Error => (Icon::Cross, theme::DANGER),
        ActivityKind::Info => (Icon::Info, theme::ACCENT_HOVER),
    };
    let width = ui.available_width() - 150.0;
    let g = w::clamp(ui, &e.message, 14.0, Weight::Medium, theme::SOFT, width, 3);
    let rect = w::block(ui, (g.size().y + 28.0).max(52.0));
    let c = pos2(rect.left() + 28.0, rect.center().y);
    let p = ui.painter();
    let line = Stroke::new(1.5_f32, theme::BORDER_HOVER);
    if above {
        p.vline(c.x, rect.top()..=c.y - 14.0, line);
    }
    if below {
        p.vline(c.x, c.y + 14.0..=rect.bottom(), line);
    }
    art::glow(p, c, vec2(24.0, 24.0), color, 0.22);
    p.circle(
        c,
        13.0,
        theme::mix(theme::SURFACE_1, color, 0.16),
        Stroke::new(1.0_f32, alpha(color, 0.45)),
    );
    icon.paint(p, c, 14.0, color);
    let at = pos2(rect.left() + 56.0, rect.center().y - g.size().y / 2.0);
    p.galley(at, g, theme::SOFT);
    let time = e.timestamp.get(11..16).unwrap_or("");
    let g = w::clamp(ui, time, 12.5, Weight::Medium, theme::DIM, 80.0, 1);
    let at = pos2(
        rect.right() - 14.0 - g.size().x,
        rect.center().y - g.size().y / 2.0,
    );
    ui.painter().galley(at, g, theme::DIM);
    let hit = Rect::from_min_max(pos2(rect.right() - 80.0, rect.top()), rect.max);
    ui.interact(
        hit,
        ui.id().with((rect.top() as i32, "time")),
        eframe::egui::Sense::hover(),
    )
    .on_hover_text(&e.timestamp);
}

fn date(e: &ActivityEntry) -> &str {
    e.timestamp.get(..10).unwrap_or(&e.timestamp)
}

fn day_name(date: &str) -> String {
    let Ok(day) = chrono::NaiveDate::parse_from_str(date, "%Y-%m-%d") else {
        return date.to_string();
    };
    let today = chrono::Local::now().date_naive();
    match (today - day).num_days() {
        0 => "Today".into(),
        1 => "Yesterday".into(),
        2..=6 => day.format("%A").to_string(),
        _ => day.format("%-d %B %Y").to_string(),
    }
}
