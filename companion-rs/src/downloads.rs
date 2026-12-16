use crate::models::{DownloadItem, DownloadState};
use crate::persistence;
use std::collections::HashMap;
use std::time::Instant;

const HISTORY: usize = 100;

/// Live transfers plus the finished history, which is kept between sessions.
pub struct DownloadManager {
    pub items: Vec<DownloadItem>,
    next_id: u64,
    speeds: HashMap<u64, Speed>,
}

struct Speed {
    at: Instant,
    bytes: u64,
    rate: f64,
}

impl DownloadManager {
    pub fn load() -> Self {
        let items = persistence::load_downloads();
        Self {
            next_id: items.iter().map(|i| i.id).max().unwrap_or(0),
            items,
            speeds: HashMap::new(),
        }
    }

    /// Adds an item on top of the list and returns its id.
    pub fn start(&mut self, mut item: DownloadItem) -> u64 {
        self.next_id += 1;
        item.id = self.next_id;
        self.items.insert(0, item);
        self.next_id
    }

    pub fn get(&self, id: u64) -> Option<&DownloadItem> {
        self.items.iter().find(|i| i.id == id)
    }

    pub fn update(&mut self, id: u64, state: DownloadState) {
        if let DownloadState::Downloading { downloaded, .. } = state {
            self.measure(id, downloaded);
        }
        let Some(item) = self.items.iter_mut().find(|i| i.id == id) else {
            return;
        };
        item.state = state;
        if item.is_finished() {
            item.finished_at = Some(chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string());
            self.speeds.remove(&id);
            self.save();
        }
    }

    fn measure(&mut self, id: u64, downloaded: u64) {
        let s = self.speeds.entry(id).or_insert(Speed {
            at: Instant::now(),
            bytes: downloaded,
            rate: 0.0,
        });
        let secs = s.at.elapsed().as_secs_f64();
        if secs >= 0.5 {
            let now = downloaded.saturating_sub(s.bytes) as f64 / secs;
            s.rate = if s.rate == 0.0 {
                now
            } else {
                s.rate * 0.6 + now * 0.4
            };
            s.at = Instant::now();
            s.bytes = downloaded;
        }
    }

    /// Bytes per second, once there is enough to measure.
    pub fn speed(&self, id: u64) -> Option<f64> {
        self.speeds.get(&id).map(|s| s.rate).filter(|r| *r > 0.0)
    }

    pub fn set_icon(&mut self, id: u64, icon: String) {
        if let Some(item) = self.items.iter_mut().find(|i| i.id == id) {
            item.icon = Some(icon);
            self.save();
        }
    }

    pub fn active(&self) -> impl Iterator<Item = &DownloadItem> {
        self.items.iter().filter(|i| !i.is_finished())
    }

    pub fn finished(&self) -> impl Iterator<Item = &DownloadItem> {
        self.items.iter().filter(|i| i.is_finished())
    }

    pub fn remove(&mut self, id: u64) {
        self.items.retain(|i| i.id != id);
        self.save();
    }

    pub fn clear_finished(&mut self) {
        self.items.retain(|i| !i.is_finished());
        self.save();
    }

    fn save(&self) {
        let done: Vec<&DownloadItem> = self.finished().take(HISTORY).collect();
        persistence::save_downloads(&done);
    }
}
