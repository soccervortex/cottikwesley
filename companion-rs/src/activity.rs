use crate::models::{ActivityEntry, ActivityKind};
use crate::persistence;

pub struct ActivityLog {
    pub entries: Vec<ActivityEntry>,
}

impl ActivityLog {
    pub fn load() -> Self {
        Self {
            entries: persistence::load_activity(),
        }
    }

    pub fn push(&mut self, kind: ActivityKind, message: impl Into<String>) {
        let timestamp = chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
        self.entries.insert(
            0,
            ActivityEntry {
                timestamp,
                message: message.into(),
                kind,
            },
        );
        self.entries.truncate(200);
        persistence::save_activity(&self.entries);
    }

    pub fn clear(&mut self) {
        self.entries.clear();
        let _ = persistence::clear_activity();
    }
}
