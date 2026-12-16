//! Application state, background work and the window frame. Each screen lives in
//! `screens/` as its own `impl CompanionApp` block.
use crate::activity::ActivityLog;
use crate::api::{self, SearchParams};
use crate::art;
use crate::discovery::{self, normalize};
use crate::downloads::DownloadManager;
use crate::icons::{self, Icon};
use crate::images::Images;
use crate::installer::{self, InstallRequest};
use crate::markdown::{self, Block};
use crate::models::{
    ActivityKind, CatalogMod, CatalogVersion, Config, DetectedGame, DownloadItem, DownloadSource,
    DownloadState, ModDetail, QueueItem, RemoteGame, SearchResponse,
};
use crate::persistence;
use crate::theme::{self, alpha, mix, Weight};
use crate::widgets::{self as w, Tone};
use eframe::egui::{
    self, pos2, vec2, Align, Align2, Frame, Id, Key, Layout, Rect, ScrollArea, Sense, Stroke,
    UiBuilder,
};
use std::collections::VecDeque;
use std::path::PathBuf;
use std::sync::mpsc::{self, Receiver, Sender};
use std::time::{Duration, Instant};

#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)]
pub enum Screen {
    Overview,
    Discover,
    Games,
    Downloads,
    Activity,
    Settings,
}

impl Screen {
    const ALL: [(Screen, &'static str, Icon); 6] = [
        (Screen::Overview, "Overview", Icon::Home),
        (Screen::Discover, "Discover", Icon::Search),
        (Screen::Games, "Games", Icon::Grid),
        (Screen::Downloads, "Downloads", Icon::Download),
        (Screen::Activity, "Activity", Icon::Activity),
        (Screen::Settings, "Settings", Icon::Settings),
    ];
}

pub enum WorkerEvent {
    Search {
        seq: u64,
        page: usize,
        result: Result<SearchResponse, String>,
    },
    Popular(Result<SearchResponse, String>),
    Detail {
        slug: String,
        result: Box<Result<(ModDetail, Vec<CatalogVersion>), String>>,
    },
    RemoteGames(Result<Vec<RemoteGame>, String>),
    Scan {
        games: Vec<DetectedGame>,
        looked_in: Vec<String>,
    },
    Queue(Result<Vec<QueueItem>, String>),
    Health(bool),
    Connection(Result<(), String>),
    Folder {
        slug: String,
        path: String,
    },
    ItemIcon {
        id: u64,
        icon: String,
    },
    Stage {
        id: u64,
        state: DownloadState,
    },
}

/// Channel to the UI thread that also wakes it up.
#[derive(Clone)]
pub struct Bus {
    tx: Sender<WorkerEvent>,
    ctx: egui::Context,
}

impl Bus {
    fn send(&self, event: WorkerEvent) {
        let _ = self.tx.send(event);
        self.ctx.request_repaint();
    }
}

enum Job {
    Catalog {
        id: u64,
        version: Option<String>,
    },
    Queue {
        id: u64,
        queue_id: i64,
        file_name: String,
        sha256: Option<String>,
        url: String,
    },
}

#[derive(Default)]
pub struct Catalog {
    pub params: SearchParams,
    pub mods: Vec<CatalogMod>,
    pub total: i64,
    pub page: usize,
    pub loading: bool,
    pub loading_more: bool,
    pub error: Option<String>,
    pub loaded: bool,
    pub focus_search: bool,
    seq: u64,
}

pub struct DetailData {
    pub info: ModDetail,
    pub versions: Vec<CatalogVersion>,
    pub description: Vec<Block>,
}

pub struct Detail {
    /// What the list already knew, so the page is there at once.
    pub seed: CatalogMod,
    pub data: Option<Result<DetailData, String>>,
    pub version: usize,
    pub lightbox: Option<usize>,
    pub from: Screen,
}

pub struct Onboarding {
    pub step: u8,
    pub token: String,
}

pub struct Toast {
    tone: Tone,
    text: String,
    born: Instant,
}

/// Result of the last "test connection", for the settings and onboarding pages.
pub enum Connection {
    Idle,
    Testing,
    Good,
    Bad(String),
}

pub struct CompanionApp {
    pub config: Config,
    pub screen: Screen,
    pub nav_at: Instant,
    pub onboarding: Option<Onboarding>,

    pub games: Vec<DetectedGame>,
    pub scanning: bool,
    pub looked_in: Vec<String>,
    pub remote_games: Vec<RemoteGame>,
    pub remote_games_error: Option<String>,
    pub game_query: String,
    pub game_limit: usize,

    pub catalog: Catalog,
    pub popular: Vec<CatalogMod>,
    pub popular_error: bool,
    pub detail: Option<Detail>,

    pub downloads: DownloadManager,
    jobs: VecDeque<Job>,
    pub download_filter: usize,
    pub activity: ActivityLog,
    pub activity_filter: usize,

    pub server_online: Option<bool>,
    pub connection: Connection,
    pub server_draft: String,
    pub token_draft: String,
    pub checking_queue: bool,
    queue_quiet: bool,
    last_poll: Option<Instant>,
    last_health: Instant,
    pub confirm_reset: bool,
    pub confirm_clear: bool,

    place: Option<(String, Option<PathBuf>)>,
    pub images: Images,
    toasts: Vec<Toast>,
    bus: Bus,
    rx: Receiver<WorkerEvent>,
    minimize_pending: bool,
}

impl CompanionApp {
    pub fn new(cc: &eframe::CreationContext<'_>, mut config: Config) -> Self {
        // Reflect what the OS actually has, in case the entry was removed or added by hand.
        if crate::autostart::supported() {
            config.start_on_boot = crate::autostart::is_enabled();
        }
        let (tx, rx) = mpsc::channel();
        theme::apply(&cc.egui_ctx);
        theme::apply_preferences(&cc.egui_ctx, config.compact_density, config.reduced_motion);
        let mut app = Self {
            screen: Screen::Overview,
            nav_at: Instant::now(),
            onboarding: (!config.onboarding_complete).then(|| Onboarding {
                step: 0,
                token: String::new(),
            }),
            games: Vec::new(),
            scanning: false,
            looked_in: Vec::new(),
            remote_games: Vec::new(),
            remote_games_error: None,
            game_query: String::new(),
            game_limit: 24,
            catalog: Catalog::default(),
            popular: Vec::new(),
            popular_error: false,
            detail: None,
            downloads: DownloadManager::load(),
            jobs: VecDeque::new(),
            download_filter: 0,
            activity: ActivityLog::load(),
            activity_filter: 0,
            server_online: None,
            connection: Connection::Idle,
            server_draft: config.server.clone(),
            token_draft: config.token.clone(),
            checking_queue: false,
            queue_quiet: false,
            last_poll: None,
            last_health: Instant::now(),
            confirm_reset: false,
            confirm_clear: false,
            place: None,
            images: Images::new(&cc.egui_ctx, &config.server),
            toasts: Vec::new(),
            bus: Bus {
                tx,
                ctx: cc.egui_ctx.clone(),
            },
            rx,
            minimize_pending: config.start_minimized,
            config,
        };
        app.scan_games();
        app.reload_server();
        app
    }

    /// Everything that depends on the configured server.
    fn reload_server(&mut self) {
        self.images.server = self.config.server.clone();
        self.remote_games.clear();
        self.popular.clear();
        self.catalog.loaded = false;
        self.catalog.mods.clear();
        self.detail = None;
        self.server_online = None;
        self.check_health();
        self.fetch_remote_games();
        self.fetch_popular();
    }

    pub fn nav(&mut self, screen: Screen) {
        self.screen = screen;
        self.nav_at = Instant::now();
        self.detail = None;
        self.confirm_reset = false;
        self.confirm_clear = false;
        if screen == Screen::Discover && !self.catalog.loaded && !self.catalog.loading {
            self.search();
        }
    }

    pub fn toast(&mut self, tone: Tone, text: impl Into<String>) {
        self.toasts.push(Toast {
            tone,
            text: text.into(),
            born: Instant::now(),
        });
        if self.toasts.len() > 3 {
            self.toasts.remove(0);
        }
    }

    pub fn save_config(&mut self) {
        if let Err(e) = persistence::save_config(&self.config) {
            self.toast(Tone::Danger, format!("Could not save settings: {e}"));
        }
    }

    /// Opens a web page. Only http and https ever reach the system.
    pub fn open_url(&mut self, target: &str) {
        let ok = target.starts_with("https://") || target.starts_with("http://");
        if !ok || open::that_detached(target).is_err() {
            self.toast(Tone::Danger, "Could not open that page");
        }
    }

    pub fn open_folder(&mut self, path: &std::path::Path) {
        if !path.is_dir() {
            self.toast(Tone::Warning, "That folder does not exist yet");
        } else if open::that_detached(path).is_err() {
            self.toast(Tone::Danger, "Could not open the folder");
        }
    }

    pub fn site(&self, path: &str) -> String {
        api::absolute(&self.config.server, path)
    }

    /// Catalog entry (art, colour, loaders) for a game found on this computer.
    pub fn remote_game(&self, slug: &str, name: &str) -> Option<&RemoteGame> {
        let (slug, name) = (normalize(slug), normalize(name));
        self.remote_games.iter().find(|g| {
            let s = normalize(&g.slug);
            s == slug || s == name || normalize(&g.name) == name
        })
    }

    pub fn local_game(&self, slug: &str, name: &str) -> Option<&DetectedGame> {
        let (slug, name) = (normalize(slug), normalize(name));
        self.games.iter().find(|g| {
            let s = normalize(&g.slug);
            s == slug || s == name || normalize(&g.name) == name
        })
    }

    /// Where a mod for this game would go. Remembered until the next scan, because
    /// the pages ask on every frame.
    pub fn install_dir(&mut self, slug: &str, name: &str) -> Option<PathBuf> {
        if self.place.as_ref().map(|p| p.0.as_str()) != Some(slug) {
            let dir = discovery::find_game_dir(&self.config, slug, name);
            self.place = Some((slug.to_string(), dir));
        }
        self.place.as_ref().and_then(|p| p.1.clone())
    }

    // ----- background work -----

    fn spawn(&self, work: impl FnOnce(&Config, &Bus) + Send + 'static) {
        let config = self.config.clone();
        let bus = self.bus.clone();
        std::thread::spawn(move || work(&config, &bus));
    }

    pub fn scan_games(&mut self) {
        self.scanning = true;
        self.spawn(|config, bus| {
            bus.send(WorkerEvent::Scan {
                games: discovery::discover_games(config),
                looked_in: discovery::searched_locations(config),
            })
        });
    }

    pub fn check_health(&mut self) {
        self.last_health = Instant::now();
        self.spawn(|config, bus| {
            bus.send(WorkerEvent::Health(api::health(&config.server).is_ok()));
        });
    }

    /// Checks the server and, when there is one, the device token.
    pub fn test_connection(&mut self) {
        self.connection = Connection::Testing;
        self.spawn(|config, bus| {
            let online = api::health(&config.server);
            bus.send(WorkerEvent::Health(online.is_ok()));
            let result = online.and_then(|_| {
                if config.token.is_empty() {
                    Ok(())
                } else {
                    api::fetch_queue(config).map(|_| ())
                }
            });
            bus.send(WorkerEvent::Connection(result.map_err(|e| e.to_string())));
        });
    }

    pub fn fetch_remote_games(&mut self) {
        self.remote_games_error = None;
        self.spawn(|config, bus| {
            let result = api::games(config).map(|g| g.games);
            bus.send(WorkerEvent::RemoteGames(result.map_err(|e| e.to_string())));
        });
    }

    pub fn fetch_popular(&mut self) {
        self.popular_error = false;
        self.spawn(|config, bus| {
            let params = SearchParams {
                sort: "downloads".into(),
                ..Default::default()
            };
            let result = api::search(config, &params, 1);
            bus.send(WorkerEvent::Popular(result.map_err(|e| e.to_string())));
        });
    }

    pub fn search(&mut self) {
        self.catalog.loading = true;
        self.catalog.loading_more = false;
        self.search_page(1);
    }

    pub fn search_more(&mut self) {
        self.catalog.loading_more = true;
        self.search_page(self.catalog.page + 1);
    }

    fn search_page(&mut self, page: usize) {
        self.catalog.error = None;
        self.catalog.seq += 1;
        let seq = self.catalog.seq;
        let params = self.catalog.params.clone();
        self.spawn(move |config, bus| {
            let result = api::search(config, &params, page).map_err(|e| e.to_string());
            bus.send(WorkerEvent::Search { seq, page, result });
        });
    }

    pub fn browse_game(&mut self, slug: &str) {
        self.catalog.params = SearchParams {
            game: slug.to_string(),
            ..Default::default()
        };
        self.catalog.loaded = false;
        self.catalog.loading = false;
        self.nav(Screen::Discover);
    }

    pub fn open_mod(&mut self, seed: CatalogMod) {
        let slug = seed.slug.clone();
        self.detail = Some(Detail {
            seed,
            data: None,
            version: 0,
            lightbox: None,
            from: self.screen,
        });
        self.screen = Screen::Discover;
        self.nav_at = Instant::now();
        self.load_detail(slug);
    }

    pub fn load_detail(&mut self, slug: String) {
        if let Some(d) = &mut self.detail {
            d.data = None;
        }
        self.spawn(move |config, bus| {
            let result = api::mod_detail(config, &slug)
                .and_then(|d| Ok((d, api::mod_versions(config, &slug)?.versions)))
                .map_err(|e| e.to_string());
            bus.send(WorkerEvent::Detail {
                slug,
                result: Box::new(result),
            });
        });
    }

    pub fn close_detail(&mut self) {
        if let Some(d) = self.detail.take() {
            self.nav(d.from);
        }
    }

    /// `quiet` is the timer: it only speaks up when there is something to say.
    pub fn sync_queue(&mut self, quiet: bool) {
        if self.config.token.is_empty() {
            if !quiet {
                self.nav(Screen::Settings);
                self.toast(Tone::Warning, "Connect this computer first");
            }
            return;
        }
        if self.checking_queue {
            return;
        }
        self.checking_queue = true;
        self.queue_quiet = quiet;
        self.last_poll = Some(Instant::now());
        self.spawn(|config, bus| {
            let result = api::fetch_queue(config).map(|q| q.items);
            bus.send(WorkerEvent::Queue(result.map_err(|e| e.to_string())));
        });
    }

    pub fn pick_folder(&mut self, slug: &str, game: &str) {
        let (bus, slug) = (self.bus.clone(), slug.to_string());
        let title = format!("Choose the mod folder for {game}");
        std::thread::spawn(move || {
            if let Some(path) = rfd::FileDialog::new().set_title(title).pick_folder() {
                let path = path.display().to_string();
                bus.send(WorkerEvent::Folder { slug, path });
            }
        });
    }

    pub fn remove_custom_path(&mut self, slug: &str) {
        self.config.custom_paths.remove(slug);
        self.save_config();
        self.scan_games();
    }

    // ----- installs -----

    pub fn install_mod(&mut self, m: &CatalogMod, version: &str) {
        let id = self.downloads.start(DownloadItem {
            id: 0,
            mod_name: m.name.clone(),
            mod_slug: m.slug.clone(),
            game: m.game.clone(),
            game_slug: m.game_slug.clone(),
            version: version.to_string(),
            icon: m.icon.clone(),
            source: DownloadSource::Catalog,
            state: DownloadState::Queued,
            queue_id: None,
            finished_at: None,
        });
        self.jobs.push_back(Job::Catalog {
            id,
            version: (!version.is_empty()).then(|| version.to_string()),
        });
        self.nav(Screen::Downloads);
    }

    pub fn retry(&mut self, id: u64) {
        let Some(mut item) = self.downloads.get(id).cloned() else {
            return;
        };
        self.downloads.remove(id);
        item.source = DownloadSource::Catalog;
        item.queue_id = None;
        item.finished_at = None;
        item.state = DownloadState::Queued;
        let version = (!item.version.is_empty()).then(|| item.version.clone());
        let id = self.downloads.start(item);
        self.jobs.push_back(Job::Catalog { id, version });
    }

    fn receive_queue(&mut self, items: Vec<QueueItem>) {
        let mut added = 0;
        for item in items {
            // The server repeats an item until it gets an answer, so never start one twice.
            let known = self
                .downloads
                .items
                .iter()
                .find(|d| d.queue_id == Some(item.id));
            if let Some(known) = known {
                if known.is_installed() {
                    let id = item.id;
                    self.spawn(move |config, _| api::ack_queue_item(config, id, "done", ""));
                }
                continue;
            }
            added += 1;
            let version = item.version;
            let icon = self
                .popular
                .iter()
                .chain(&self.catalog.mods)
                .find(|m| m.slug == item.mod_.slug)
                .and_then(|m| m.icon.clone());
            let unknown_icon = icon.is_none();
            let id = self.downloads.start(DownloadItem {
                id: 0,
                mod_name: item.mod_.name,
                mod_slug: item.mod_.slug.clone(),
                game: item.mod_.game,
                game_slug: item.mod_.game_slug,
                version: version
                    .as_ref()
                    .map(|v| v.version.clone())
                    .unwrap_or_default(),
                icon,
                source: DownloadSource::Phone,
                state: DownloadState::Queued,
                queue_id: Some(item.id),
                finished_at: None,
            });
            if unknown_icon {
                let slug = item.mod_.slug.clone();
                self.spawn(move |config, bus| {
                    if let Some(icon) = api::mod_detail(config, &slug).ok().and_then(|d| d.icon) {
                        bus.send(WorkerEvent::ItemIcon { id, icon });
                    }
                });
            }
            match (version, item.download_url) {
                (Some(v), Some(url)) if v.direct_file => self.jobs.push_back(Job::Queue {
                    id,
                    queue_id: item.id,
                    file_name: v
                        .file_name
                        .unwrap_or_else(|| format!("{}.mod", item.mod_.slug)),
                    sha256: v.sha256,
                    url,
                }),
                _ => {
                    let reason = installer::InstallError::NoDirectFile.to_string();
                    let (queue_id, note) = (item.id, reason.clone());
                    self.spawn(move |config, _| {
                        api::ack_queue_item(config, queue_id, "failed", &note);
                    });
                    self.finish(id, DownloadState::Failed { reason });
                }
            }
        }
        if added > 0 {
            self.toast(
                Tone::Accent,
                format!("{added} {} from your phone", plural(added, "mod", "mods")),
            );
        } else if !self.queue_quiet {
            self.toast(Tone::Neutral, "No new mods waiting in your queue");
        }
    }

    /// Starts waiting installs, never more at once than the setting allows.
    fn pump(&mut self) {
        let limit = self.config.concurrent_downloads.clamp(1, 6) as usize;
        loop {
            let running = self
                .downloads
                .active()
                .filter(|d| d.state != DownloadState::Queued)
                .count();
            if running >= limit {
                return;
            }
            let Some(job) = self.jobs.pop_front() else {
                return;
            };
            self.start_job(job);
        }
    }

    fn start_job(&mut self, job: Job) {
        let (Job::Catalog { id, .. } | Job::Queue { id, .. }) = job;
        let Some(item) = self.downloads.get(id).cloned() else {
            return;
        };
        self.downloads.update(id, DownloadState::Preparing);
        self.spawn(move |config, bus| {
            let mut last = Instant::now();
            let stage = |state: DownloadState| {
                if let DownloadState::Downloading { downloaded, total } = state {
                    if downloaded != total && last.elapsed() < Duration::from_millis(50) {
                        return;
                    }
                    last = Instant::now();
                }
                bus.send(WorkerEvent::Stage { id, state });
            };
            let (result, queue_id) = match job {
                Job::Catalog { version, .. } => (
                    installer::install_catalog_mod(
                        config,
                        &item.game,
                        &item.game_slug,
                        &item.mod_slug,
                        version.as_deref(),
                        stage,
                    ),
                    None,
                ),
                Job::Queue {
                    queue_id,
                    file_name,
                    sha256,
                    url,
                    ..
                } => (
                    installer::install(
                        config,
                        &InstallRequest {
                            game_name: &item.game,
                            game_slug: &item.game_slug,
                            file_name: &file_name,
                            sha256: sha256.as_deref(),
                            download_url: &url,
                        },
                        stage,
                    ),
                    Some(queue_id),
                ),
            };
            let (state, status, note) = match result {
                Ok(done) => (
                    DownloadState::Installed {
                        path: done.path.display().to_string(),
                        verified: done.verified,
                    },
                    "done",
                    String::new(),
                ),
                Err(e) => {
                    let reason = e.to_string();
                    let note = reason.clone();
                    (DownloadState::Failed { reason }, "failed", note)
                }
            };
            bus.send(WorkerEvent::Stage { id, state });
            if let Some(queue_id) = queue_id {
                api::ack_queue_item(config, queue_id, status, &note);
            }
        });
    }

    fn finish(&mut self, id: u64, state: DownloadState) {
        let Some(item) = self.downloads.get(id) else {
            return;
        };
        let (name, game) = (item.mod_name.clone(), item.game.clone());
        match &state {
            DownloadState::Installed { verified, .. } => {
                let checked = if *verified { ", SHA-256 verified" } else { "" };
                self.activity.push(
                    ActivityKind::Success,
                    format!("Installed {name} for {game}{checked}"),
                );
                self.toast(Tone::Success, format!("{name} is installed"));
                self.scan_games();
            }
            DownloadState::Failed { reason } => {
                self.activity.push(
                    ActivityKind::Error,
                    format!("{name} was not installed: {reason}"),
                );
                self.toast(Tone::Danger, format!("{name} was not installed"));
            }
            _ => {}
        }
        self.downloads.update(id, state);
    }

    // ----- events -----

    fn drain_events(&mut self) {
        while let Ok(event) = self.rx.try_recv() {
            match event {
                WorkerEvent::Search { seq, page, result } => {
                    if seq != self.catalog.seq {
                        continue;
                    }
                    let c = &mut self.catalog;
                    c.loading = false;
                    c.loading_more = false;
                    match result {
                        Ok(r) => {
                            c.loaded = true;
                            c.total = r.total;
                            c.page = page;
                            if page == 1 {
                                c.mods = r.results;
                            } else {
                                for m in r.results {
                                    if !c.mods.iter().any(|x| x.slug == m.slug) {
                                        c.mods.push(m);
                                    }
                                }
                            }
                        }
                        Err(e) => {
                            if page == 1 {
                                c.mods.clear();
                            }
                            c.error = Some(e);
                        }
                    }
                }
                WorkerEvent::Popular(Ok(r)) => self.popular = r.results,
                WorkerEvent::Popular(Err(_)) => self.popular_error = true,
                WorkerEvent::Detail { slug, result } => {
                    if let Some(d) = self.detail.as_mut().filter(|d| d.seed.slug == slug) {
                        d.data = Some(result.map(|(info, versions)| {
                            d.version = versions.iter().position(|v| v.direct_file).unwrap_or(0);
                            DetailData {
                                description: markdown::parse(&info.description),
                                info,
                                versions,
                            }
                        }));
                    }
                }
                WorkerEvent::RemoteGames(Ok(mut g)) => {
                    g.sort_by_key(|g| std::cmp::Reverse(g.mods));
                    self.remote_games = g;
                }
                WorkerEvent::ItemIcon { id, icon } => self.downloads.set_icon(id, icon),
                WorkerEvent::RemoteGames(Err(e)) => self.remote_games_error = Some(e),
                WorkerEvent::Scan { games, looked_in } => {
                    self.looked_in = looked_in;
                    let fresh: Vec<String> = games
                        .iter()
                        .filter(|g| !self.games.iter().any(|o| o.slug == g.slug))
                        .map(|g| g.name.clone())
                        .collect();
                    let first = self.games.is_empty();
                    self.games = games;
                    self.scanning = false;
                    self.place = None;
                    if !first && !fresh.is_empty() {
                        self.toast(Tone::Success, format!("Found {}", fresh.join(", ")));
                    }
                }
                WorkerEvent::Queue(result) => {
                    self.checking_queue = false;
                    match result {
                        Ok(items) => self.receive_queue(items),
                        Err(e) if !self.queue_quiet => {
                            self.toast(Tone::Danger, format!("Queue check failed. {e}"));
                        }
                        Err(_) => {}
                    }
                }
                WorkerEvent::Health(ok) => self.server_online = Some(ok),
                WorkerEvent::Connection(result) => {
                    self.connection = match result {
                        Ok(()) => Connection::Good,
                        Err(e) => Connection::Bad(e),
                    }
                }
                WorkerEvent::Folder { slug, path } => {
                    self.config
                        .custom_paths
                        .retain(|s, _| normalize(s) != normalize(&slug));
                    self.config.custom_paths.insert(slug, path);
                    self.save_config();
                    self.scan_games();
                }
                WorkerEvent::Stage { id, state } => match state {
                    DownloadState::Installed { .. } | DownloadState::Failed { .. } => {
                        self.finish(id, state);
                    }
                    other => self.downloads.update(id, other),
                },
            }
        }
    }

    fn timers(&mut self) {
        let every = Duration::from_secs(self.config.interval_minutes.clamp(1, 60) * 60);
        let due = self.last_poll.is_none_or(|t| t.elapsed() >= every);
        if due && self.config.auto_sync && self.onboarding.is_none() {
            self.sync_queue(true);
        }
        let retry = if self.server_online == Some(false) {
            20
        } else {
            120
        };
        if self.last_health.elapsed() > Duration::from_secs(retry) {
            self.check_health();
        }
    }

    fn shortcuts(&mut self, ctx: &egui::Context) {
        const KEYS: [Key; 6] = [
            Key::Num1,
            Key::Num2,
            Key::Num3,
            Key::Num4,
            Key::Num5,
            Key::Num6,
        ];
        // Read the modifiers from each event: a quick tap has already released Ctrl
        // by the time the frame runs.
        let (mut find, mut back, mut tab) = (false, false, None);
        ctx.input(|i| {
            for event in &i.events {
                if let egui::Event::Key {
                    key,
                    pressed: true,
                    modifiers,
                    ..
                } = event
                {
                    back |= *key == Key::Escape;
                    if modifiers.command {
                        find |= *key == Key::K;
                        tab = KEYS.iter().position(|k| k == key).or(tab);
                    }
                }
            }
        });
        if find {
            self.nav(Screen::Discover);
            self.catalog.focus_search = true;
        }
        if let Some(i) = tab {
            self.nav(Screen::ALL[i].0);
        }
        if back && !ctx.memory(|m| m.any_popup_open()) {
            match self.detail.as_mut() {
                Some(d) if d.lightbox.is_some() => d.lightbox = None,
                Some(_) => self.close_detail(),
                None => {}
            }
        }
    }

    /// Stores the drafts from the settings page and reconnects when the server changed.
    pub fn save_connection(&mut self) {
        let server = self.server_draft.trim().trim_end_matches('/').to_string();
        let local = ["http://localhost", "http://127.0.0.1"]
            .iter()
            .any(|l| server.starts_with(l));
        if !(server.starts_with("https://") && server.len() > 8) && !local {
            self.connection =
                Connection::Bad("The server address has to start with https://".into());
            return;
        }
        let changed = server != self.config.server;
        self.server_draft = server.clone();
        self.token_draft = self.token_draft.trim().to_string();
        self.config.server = server;
        self.config.token = self.token_draft.clone();
        self.save_config();
        if changed {
            self.reload_server();
        }
        self.last_poll = None;
        self.test_connection();
    }

    pub fn reset(&mut self, ctx: &egui::Context) {
        let _ = persistence::reset_config();
        self.config = Config {
            onboarding_complete: true,
            ..Config::default()
        };
        self.server_draft = self.config.server.clone();
        self.token_draft.clear();
        self.confirm_reset = false;
        self.connection = Connection::Idle;
        self.save_config();
        theme::apply_preferences(ctx, false, false);
        self.scan_games();
        self.reload_server();
        self.toast(Tone::Success, "Settings are back to their defaults");
    }

    // ----- window frame -----

    fn sidebar(&mut self, ui: &mut egui::Ui, wide: bool) {
        let full = ui.max_rect();
        let p = ui.painter();
        p.rect_filled(full, 0.0, alpha(theme::BG, 0.55));
        p.vline(
            full.right() - 0.5,
            full.y_range(),
            Stroke::new(1.0_f32, theme::BORDER),
        );
        let logo = full.min + vec2(if wide { 34.0 } else { full.width() / 2.0 }, 42.0);
        art::glow(p, logo, vec2(46.0, 46.0), theme::ACCENT, 0.30);
        icons::logo(p, logo, 28.0);
        if wide {
            let x = logo.x + 25.0;
            let title = theme::tracked("ModPlatform", 16.0, Weight::Bold, theme::INK, -0.02);
            let g = ui.fonts(|f| f.layout_job(title));
            p.galley(pos2(x, logo.y - 18.0), g, theme::INK);
            let sub = theme::tracked("COMPANION", 10.0, Weight::Semi, theme::DIM, 0.14);
            let g = ui.fonts(|f| f.layout_job(sub));
            p.galley(pos2(x, logo.y + 3.0), g, theme::DIM);
        }

        let active = self.downloads.active().count();
        let (margin, item_h) = (if wide { 14.0 } else { 15.0 }, 42.0);
        let mut top = full.top() + 88.0;
        let mut target = None;
        let mut marker = None;
        let mut items = Vec::new();
        for (screen, label, icon) in Screen::ALL {
            let rect = Rect::from_min_size(
                pos2(full.left() + margin, top),
                vec2(full.width() - margin * 2.0, item_h),
            );
            top += item_h + 4.0;
            let mut r = w::click_area(ui, rect, ui.id().with(label), label);
            if !wide {
                r = r.on_hover_text(label);
            }
            if r.clicked() {
                target = Some(screen);
            }
            let on = self.screen == screen;
            let hov = w::hover(ui, &r);
            if on {
                marker = Some(rect);
            } else {
                ui.painter().rect_filled(
                    rect,
                    theme::RADIUS_MD + 1.0,
                    alpha(theme::SURFACE_2, hov),
                );
            }
            let badge = match screen {
                Screen::Downloads if active > 0 => Some((active, true)),
                Screen::Games if !self.games.is_empty() => Some((self.games.len(), false)),
                _ => None,
            };
            let color = if on {
                theme::INK
            } else {
                mix(theme::MUTED, theme::INK, hov)
            };
            w::focus_ring(ui, &r, rect, theme::RADIUS_MD + 1.0);
            // The sliding marker goes underneath, so labels are painted after this loop.
            items.push((rect, label, icon, color, on, badge));
        }
        if let Some(rect) = marker {
            let time = if theme::motion() { 0.2 } else { 0.0 };
            let y = ui.ctx().animate_value_with_time(
                Id::new("nav-marker"),
                rect.top() - full.top(),
                time,
            );
            let rect = Rect::from_min_size(pos2(rect.left(), full.top() + y), rect.size());
            let p = ui.painter();
            art::gradient(
                p,
                rect,
                egui::Rounding::same(theme::RADIUS_MD + 1.0),
                vec2(1.0, 0.0),
                mix(theme::SURFACE_2, theme::ACCENT, 0.22),
                theme::SURFACE_2,
            );
            p.rect_stroke(
                rect.shrink(0.5),
                theme::RADIUS_MD + 1.0,
                Stroke::new(1.0_f32, theme::BORDER_HOVER),
            );
            let bar = Rect::from_center_size(rect.left_center() + vec2(1.5, 0.0), vec2(3.0, 18.0));
            art::shadow(p, bar, 2.0, 10.0, alpha(theme::ACCENT_HOVER, 0.7));
            p.rect_filled(bar, 2.0, theme::ACCENT_HOVER);
        }
        for (rect, label, icon, color, on, badge) in items {
            let cx = if wide {
                rect.left() + 23.0
            } else {
                rect.center().x
            };
            let tint = if on { theme::ACCENT_HOVER } else { color };
            icon.paint(ui.painter(), pos2(cx, rect.center().y), 18.0, tint);
            if wide {
                let at = pos2(rect.left() + 44.0, rect.center().y);
                w::line(ui, at, label, 14.0, Weight::Semi, color, 130.0);
            }
            let Some((n, hot)) = badge else { continue };
            if wide || hot {
                let c = if wide {
                    rect.right_center() - vec2(20.0, 0.0)
                } else {
                    rect.right_top() + vec2(-9.0, 10.0)
                };
                let (bg, fg) = if hot {
                    (theme::ACCENT, theme::INK)
                } else {
                    (theme::SURFACE_3, theme::MUTED)
                };
                let size = vec2(if n > 9 { 28.0 } else { 20.0 }, 20.0);
                ui.painter()
                    .rect_filled(Rect::from_center_size(c, size), 10.0, bg);
                w::center_text(ui, c, &n.to_string(), 11.5, Weight::Semi, fg);
            }
        }
        if let Some(s) = target {
            self.nav(s);
        }
        self.sidebar_status(ui, full, wide);
    }

    fn sidebar_status(&mut self, ui: &mut egui::Ui, full: Rect, wide: bool) {
        let server = match self.server_online {
            Some(true) => (theme::SUCCESS_HOVER, "Server online", true),
            Some(false) => (theme::DANGER, "Server unreachable", false),
            None => (theme::DIM, "Checking server", false),
        };
        let device = if self.config.token.is_empty() {
            (theme::WARNING, "Phone not connected", false)
        } else {
            (theme::SUCCESS_HOVER, "Phone sync is on", false)
        };
        if !wide {
            for (i, (color, label, live)) in [server, device].into_iter().enumerate() {
                let c = pos2(full.center().x, full.bottom() - 52.0 + i as f32 * 22.0);
                let area = Rect::from_center_size(c, vec2(40.0, 22.0));
                ui.interact(area, ui.id().with(("status", i)), Sense::hover())
                    .on_hover_text(label);
                art::pulse(ui, c, color, live);
            }
            return;
        }
        let rect = Rect::from_min_max(
            pos2(full.left() + 14.0, full.bottom() - 122.0),
            pos2(full.right() - 14.0, full.bottom() - 42.0),
        );
        let r = w::click_area(ui, rect, ui.id().with("status"), "Open connection settings");
        art::surface(ui.painter(), rect, theme::RADIUS_LG, w::hover(ui, &r) * 0.6);
        w::focus_ring(ui, &r, rect, theme::RADIUS_LG);
        for (i, (color, label, live)) in [server, device].into_iter().enumerate() {
            let y = rect.top() + 26.0 + i as f32 * 27.0;
            art::pulse(ui, pos2(rect.left() + 19.0, y), color, live);
            let at = pos2(rect.left() + 35.0, y);
            w::line(ui, at, label, 13.0, Weight::Medium, theme::SOFT, 160.0);
        }
        if r.clicked() {
            self.nav(Screen::Settings);
        }
        let version = format!("Version {}", env!("CARGO_PKG_VERSION"));
        let at = pos2(full.left() + 16.0, full.bottom() - 20.0);
        w::line(ui, at, &version, 12.0, Weight::Regular, theme::DIM, 200.0);
    }

    fn toasts(&mut self, ctx: &egui::Context) {
        const LIFE: f32 = 4.5;
        self.toasts
            .retain(|t| t.born.elapsed().as_secs_f32() < LIFE);
        if self.toasts.is_empty() {
            return;
        }
        ctx.request_repaint_after(Duration::from_millis(33));
        egui::Area::new(Id::new("toasts"))
            .order(egui::Order::Foreground)
            .anchor(Align2::RIGHT_BOTTOM, vec2(-24.0, -24.0))
            .interactable(false)
            .show(ctx, |ui| {
                ui.with_layout(Layout::top_down(Align::Max), |ui| {
                    for t in &self.toasts {
                        let age = t.born.elapsed().as_secs_f32();
                        let show = if theme::motion() {
                            (age / 0.2).min((LIFE - age) / 0.3).clamp(0.0, 1.0)
                        } else {
                            1.0
                        };
                        let g = w::clamp(ui, &t.text, 13.5, Weight::Medium, theme::INK, 340.0, 2);
                        let size = vec2(g.size().x + 62.0, g.size().y + 26.0);
                        let (slot, _) = ui.allocate_exact_size(size, Sense::hover());
                        let rect = slot.translate(vec2((1.0 - show) * 24.0, 0.0));
                        ui.scope(|ui| {
                            ui.multiply_opacity(show);
                            let p = ui.painter();
                            art::surface(p, rect, theme::RADIUS_LG, 1.0);
                            let color = t.tone.color();
                            let icon = match t.tone {
                                Tone::Success => Icon::Check,
                                Tone::Warning | Tone::Danger => Icon::Alert,
                                Tone::Accent => Icon::Phone,
                                Tone::Neutral => Icon::Info,
                            };
                            let c = rect.left_center() + vec2(25.0, 0.0);
                            p.circle_filled(c, 13.0, alpha(color, 0.16));
                            icon.paint(p, c, 15.0, color);
                            let at =
                                pos2(rect.left() + 48.0, rect.center().y - g.size().y / 2.0 + 1.5);
                            p.galley(at, g, theme::INK);
                        });
                        ui.add_space(4.0);
                    }
                });
            });
    }

    fn content(&mut self, ui: &mut egui::Ui) {
        let key = match &self.detail {
            Some(d) => format!("detail-{}", d.seed.slug),
            None => format!("{:?}", self.screen),
        };
        let t = if theme::motion() {
            (self.nav_at.elapsed().as_secs_f32() / 0.24).min(1.0)
        } else {
            1.0
        };
        if t < 1.0 {
            ui.ctx().request_repaint();
        }
        let ease = 1.0 - (1.0 - t).powi(3);
        ScrollArea::vertical()
            .id_salt(key)
            .auto_shrink([false, false])
            .show(ui, |ui| {
                ui.multiply_opacity(ease);
                let full = ui.available_width();
                let side = ((full - 1180.0) / 2.0).max(if full > 900.0 { 40.0 } else { 28.0 });
                let top = ui.cursor().min + vec2(side, 34.0 + (1.0 - ease) * 10.0);
                let rect = Rect::from_min_size(top, vec2(full - side * 2.0, f32::INFINITY));
                ui.allocate_new_ui(UiBuilder::new().max_rect(rect), |ui| {
                    ui.set_width(rect.width());
                    if self.detail.is_some() {
                        self.detail_screen(ui);
                    } else {
                        match self.screen {
                            Screen::Overview => self.overview_screen(ui),
                            Screen::Discover => self.discover_screen(ui),
                            Screen::Games => self.games_screen(ui),
                            Screen::Downloads => self.downloads_screen(ui),
                            Screen::Activity => self.activity_screen(ui),
                            Screen::Settings => self.settings_screen(ui),
                        }
                    }
                    ui.add_space(44.0);
                });
            });
    }
}

pub fn plural<'a>(n: usize, one: &'a str, many: &'a str) -> &'a str {
    if n == 1 {
        one
    } else {
        many
    }
}

pub fn human_size(bytes: u64) -> String {
    const UNITS: [&str; 4] = ["B", "KB", "MB", "GB"];
    let mut size = bytes as f64;
    let mut unit = 0;
    while size >= 1024.0 && unit < UNITS.len() - 1 {
        size /= 1024.0;
        unit += 1;
    }
    if unit == 0 {
        format!("{bytes} B")
    } else {
        format!("{size:.1} {}", UNITS[unit])
    }
}

/// 265008445 becomes "265M", like on the website.
pub fn compact(n: i64) -> String {
    let (value, unit) = match n {
        ..=999 => return n.max(0).to_string(),
        1_000..=999_499 => (n as f64 / 1e3, "K"),
        999_500..=999_499_999 => (n as f64 / 1e6, "M"),
        _ => (n as f64 / 1e9, "B"),
    };
    if value < 10.0 && (value * 10.0).round() as i64 % 10 != 0 {
        format!("{value:.1}{unit}")
    } else {
        format!("{value:.0}{unit}")
    }
}

/// "2026-12-08 17:00:48" as "8 days ago". Server times are UTC, local ones are not.
pub fn ago(stamp: &str, utc: bool) -> String {
    let Ok(then) = chrono::NaiveDateTime::parse_from_str(stamp, "%Y-%m-%d %H:%M:%S") else {
        return stamp.to_string();
    };
    let now = if utc {
        chrono::Utc::now().naive_utc()
    } else {
        chrono::Local::now().naive_local()
    };
    ago_seconds((now - then).num_seconds())
}

fn ago_seconds(s: i64) -> String {
    let (n, unit) = match s {
        ..=59 => return "just now".into(),
        60..=3_599 => (s / 60, "minute"),
        3_600..=86_399 => (s / 3_600, "hour"),
        86_400..=2_591_999 => (s / 86_400, "day"),
        2_592_000..=31_535_999 => (s / 2_592_000, "month"),
        _ => (s / 31_536_000, "year"),
    };
    format!("{n} {unit}{} ago", if n == 1 { "" } else { "s" })
}

impl eframe::App for CompanionApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        if self.minimize_pending {
            ctx.send_viewport_cmd(egui::ViewportCommand::Minimized(true));
            self.minimize_pending = false;
        }
        self.images.poll(ctx);
        self.drain_events();
        self.timers();
        self.pump();
        ctx.request_repaint_after(Duration::from_secs(5));

        let screen = ctx.screen_rect();
        art::backdrop(&ctx.layer_painter(egui::LayerId::background()), screen);
        if self.onboarding.is_some() {
            egui::CentralPanel::default()
                .frame(Frame::none())
                .show(ctx, |ui| self.onboarding_screen(ui));
            self.toasts(ctx);
            return;
        }
        self.shortcuts(ctx);
        let wide = screen.width() >= 1100.0;
        egui::SidePanel::left(if wide { "nav" } else { "nav-small" })
            .resizable(false)
            .show_separator_line(false)
            .exact_width(if wide { 240.0 } else { 74.0 })
            .frame(Frame::none())
            .show(ctx, |ui| self.sidebar(ui, wide));
        egui::CentralPanel::default()
            .frame(Frame::none())
            .show(ctx, |ui| self.content(ui));
        self.lightbox(ctx);
        self.toasts(ctx);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn numbers_read_like_the_website() {
        for (n, want) in [
            (0, "0"),
            (999, "999"),
            (1_000, "1K"),
            (1_530, "1.5K"),
            (999_700, "1M"),
            (265_008_445, "265M"),
            (1_200_000_000, "1.2B"),
        ] {
            assert_eq!(compact(n), want);
        }
        assert_eq!(human_size(2_228_088), "2.1 MB");
        assert_eq!(ago_seconds(5), "just now");
        assert_eq!(ago_seconds(3_600), "1 hour ago");
        assert_eq!(ago_seconds(86_400 * 8), "8 days ago");
    }
}
