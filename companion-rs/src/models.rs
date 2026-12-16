//! Data shapes for the server API, the local config and the download history.
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Local persisted configuration. Stored as JSON under the OS config directory.
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Config {
    pub server: String,
    pub token: String,
    pub interval_minutes: u64,
    #[serde(default)]
    pub custom_paths: HashMap<String, String>,
    #[serde(default)]
    pub onboarding_complete: bool,
    #[serde(default = "default_true")]
    pub verify_files: bool,
    #[serde(default = "default_concurrency")]
    pub concurrent_downloads: u32,
    #[serde(default)]
    pub scan_steam: Option<bool>,
    #[serde(default)]
    pub scan_minecraft: Option<bool>,
    #[serde(default)]
    pub reduced_motion: bool,
    #[serde(default)]
    pub compact_density: bool,
    /// Poll the phone queue every `interval_minutes` and install what is waiting.
    #[serde(default = "default_true")]
    pub auto_sync: bool,
    /// Registered to launch when you log in (kept in sync with the OS, not just this file).
    #[serde(default)]
    pub start_on_boot: bool,
    /// Start in the background instead of popping the window up front every time.
    #[serde(default)]
    pub start_minimized: bool,
}

fn default_true() -> bool {
    true
}
fn default_concurrency() -> u32 {
    2
}

impl Default for Config {
    fn default() -> Self {
        Self {
            server: "https://modplatform.stratahost.xyz".into(),
            token: String::new(),
            interval_minutes: 5,
            custom_paths: HashMap::new(),
            onboarding_complete: false,
            verify_files: true,
            concurrent_downloads: 2,
            scan_steam: Some(true),
            scan_minecraft: Some(true),
            reduced_motion: false,
            compact_density: false,
            auto_sync: true,
            start_on_boot: false,
            start_minimized: false,
        }
    }
}

impl Config {
    pub fn scan_steam(&self) -> bool {
        self.scan_steam.unwrap_or(true)
    }
    pub fn scan_minecraft(&self) -> bool {
        self.scan_minecraft.unwrap_or(true)
    }
}

/// A single entry in the locally-kept activity log, newest first.
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ActivityEntry {
    pub timestamp: String,
    pub message: String,
    pub kind: ActivityKind,
}

#[derive(Debug, Serialize, Deserialize, Clone, Copy, PartialEq, Eq)]
pub enum ActivityKind {
    Info,
    Success,
    Warning,
    Error,
}

// ---------- ModPlatform catalog (GET /api/v1/search, /api/v1/mods) ----------

#[derive(Debug, Deserialize, Clone, Default)]
pub struct CatalogMod {
    pub slug: String,
    pub name: String,
    pub summary: String,
    pub category: String,
    pub game: String,
    #[serde(rename = "gameSlug")]
    pub game_slug: String,
    pub author: String,
    pub downloads: i64,
    pub loader: Option<String>,
    #[serde(default)]
    pub icon: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub rating: f64,
    #[serde(default)]
    pub premium: bool,
    #[serde(default)]
    pub gallery: Vec<String>,
    #[serde(default)]
    pub updated: String,
}

#[derive(Debug, Deserialize, Clone, Default)]
pub struct SearchResponse {
    pub total: i64,
    #[serde(alias = "mods")]
    pub results: Vec<CatalogMod>,
}

/// GET /api/v1/mods/:slug, what the list does not already know.
#[derive(Debug, Deserialize, Clone, Default)]
pub struct ModDetail {
    #[serde(default)]
    pub icon: Option<String>,
    #[serde(default)]
    pub loaders: Vec<String>,
    #[serde(rename = "gameVersions", default)]
    pub game_versions: Vec<String>,
    #[serde(default)]
    pub gallery: Vec<String>,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub license: String,
    #[serde(rename = "originUrl", default)]
    pub origin_url: Option<String>,
}

/// One entry of GET /api/v1/mods/:slug/versions.
#[derive(Debug, Deserialize, Clone)]
pub struct CatalogVersion {
    pub version: String,
    #[serde(default)]
    pub channel: String,
    #[serde(rename = "fileName")]
    pub file_name: String,
    #[serde(default)]
    pub size: i64,
    pub sha256: Option<String>,
    #[serde(rename = "directFile")]
    pub direct_file: bool,
    #[serde(rename = "downloadUrl")]
    pub download_url: String,
}

#[derive(Debug, Deserialize, Clone)]
pub struct CatalogVersions {
    pub versions: Vec<CatalogVersion>,
}

// ---------- Games catalog (GET /api/v1/games) ----------

#[derive(Debug, Deserialize, Clone, Default)]
pub struct RemoteGame {
    pub slug: String,
    pub name: String,
    #[serde(default)]
    pub tagline: String,
    #[serde(default)]
    pub genre: String,
    #[serde(default)]
    pub hue: f32,
    #[serde(default)]
    pub loaders: Vec<String>,
    #[serde(default)]
    pub icon: Option<String>,
    #[serde(default)]
    pub banner: Option<String>,
    #[serde(default)]
    pub mods: i64,
}

#[derive(Debug, Deserialize, Clone, Default)]
pub struct GamesResponse {
    pub games: Vec<RemoteGame>,
}

// ---------- Phone/PC sync queue (GET/POST /api/v1/sync/queue) ----------

#[derive(Debug, Deserialize, Clone)]
pub struct QueueResponse {
    pub items: Vec<QueueItem>,
}

#[derive(Debug, Deserialize, Clone)]
pub struct QueueItem {
    pub id: i64,
    #[serde(rename = "mod")]
    pub mod_: QueueMod,
    pub version: Option<QueueVersion>,
    pub download_url: Option<String>,
}

#[derive(Debug, Deserialize, Clone)]
pub struct QueueMod {
    pub name: String,
    pub game: String,
    pub game_slug: String,
    pub slug: String,
}

#[derive(Debug, Deserialize, Clone)]
pub struct QueueVersion {
    #[serde(default)]
    pub version: String,
    pub file_name: Option<String>,
    pub sha256: Option<String>,
    pub direct_file: bool,
}

// ---------- Local discovery and download/install state ----------

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum GameSource {
    Steam,
    Minecraft,
    Custom,
}

impl GameSource {
    pub fn label(&self) -> &'static str {
        match self {
            GameSource::Steam => "Steam",
            GameSource::Minecraft => "Minecraft",
            GameSource::Custom => "Custom",
        }
    }
}

#[derive(Debug, Clone)]
pub struct DetectedGame {
    pub name: String,
    pub slug: String,
    pub path: Option<String>,
    pub source: GameSource,
    pub ready: bool,
    pub installed_mods: usize,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub enum DownloadState {
    Queued,
    Preparing,
    Downloading {
        downloaded: u64,
        total: u64,
    },
    Verifying,
    Installing,
    Installed {
        path: String,
        /// True only when the file matched the SHA-256 published by the server.
        verified: bool,
    },
    Failed {
        reason: String,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum DownloadSource {
    Catalog,
    Phone,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DownloadItem {
    pub id: u64,
    pub mod_name: String,
    pub mod_slug: String,
    pub game: String,
    pub game_slug: String,
    pub version: String,
    pub icon: Option<String>,
    pub source: DownloadSource,
    pub state: DownloadState,
    pub queue_id: Option<i64>,
    pub finished_at: Option<String>,
}

impl DownloadItem {
    pub fn is_finished(&self) -> bool {
        self.is_installed() || self.is_failed()
    }
    pub fn is_installed(&self) -> bool {
        matches!(self.state, DownloadState::Installed { .. })
    }
    pub fn is_failed(&self) -> bool {
        matches!(self.state, DownloadState::Failed { .. })
    }
}
