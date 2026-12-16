use reqwest::blocking::Client;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::{self, Write},
    path::PathBuf,
    thread,
    time::Duration,
};
use eframe::egui::{self, Color32, RichText, Stroke, Vec2};
use std::sync::mpsc::{self, Receiver, Sender};

#[derive(Debug, Serialize, Deserialize, Default, Clone)]
struct Config {
    server: String,
    token: String,
    interval_minutes: u64,
}

#[derive(Debug, Deserialize)]
struct Queue {
    items: Vec<Item>,
}
#[derive(Debug, Deserialize)]
struct Item {
    id: i64,
    #[serde(rename = "mod")]
    mod_: Mod,
    version: Option<Version>,
    download_url: Option<String>,
}
#[derive(Debug, Deserialize)]
struct Mod {
    #[serde(rename = "name")]
    name: String,
    game: String,
    game_slug: String,
    slug: String,
}
#[derive(Debug, Deserialize)]
struct Version {
    file_name: Option<String>,
    sha256: Option<String>,
    direct_file: bool,
}

fn config_path() -> PathBuf {
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("modplatform")
        .join("companion.json")
}
fn load_config() -> io::Result<Config> {
    let p = config_path();
    if p.exists() {
        return Ok(serde_json::from_slice(&fs::read(p)?).unwrap_or_default());
    }
    Ok(Config {
        server: "https://modplatform.stratahost.xyz".into(),
        token: String::new(),
        interval_minutes: 5,
    })
}
fn save_config(c: &Config) -> io::Result<()> {
    let p = config_path();
    if let Some(parent) = p.parent() {
        fs::create_dir_all(parent)?;
    }
    fs::write(p, serde_json::to_vec_pretty(c).unwrap())
}
fn normalize(s: &str) -> String {
    s.to_lowercase()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect()
}

fn steam_libraries() -> Vec<PathBuf> {
    let mut roots = Vec::new();
    if let Some(home) = dirs::home_dir() {
        roots.push(home.join(".steam/steam"));
        roots.push(home.join(".local/share/Steam"));
        if cfg!(target_os = "windows") {
            roots.push(PathBuf::from(r"C:\Program Files (x86)\Steam"));
            roots.push(PathBuf::from(r"C:\Program Files\Steam"));
        }
    }
    let mut out = Vec::new();
    for root in roots {
        let vdf = root.join("steamapps/libraryfolders.vdf");
        if vdf.exists() {
            out.push(root.clone());
            if let Ok(t) = fs::read_to_string(vdf) {
                for line in t.lines() {
                    if let Some((_, p)) = line.split_once("\"path\"") {
                        if let Some(p) = p.split('"').nth(1) {
                            out.push(PathBuf::from(p.replace("\\\\", "\\")));
                        }
                    }
                }
            }
        }
    }
    out
}

fn find_game_dir(slug: &str, name: &str) -> Option<PathBuf> {
    let key = normalize(slug);
    let title = normalize(name);
    if key.contains("minecraft") || title.contains("minecraft") {
        if let Some(h) = dirs::home_dir() {
            let p = if cfg!(target_os = "windows") {
                PathBuf::from(std::env::var_os("APPDATA")?).join(".minecraft/mods")
            } else {
                h.join(".minecraft/mods")
            };
            return Some(p);
        }
    }
    let roots = steam_libraries();
    for root in roots {
        let common = root.join("steamapps/common");
        if let Ok(entries) = fs::read_dir(common) {
            for e in entries.flatten() {
                let p = e.path();
                let n = normalize(&e.file_name().to_string_lossy());
                if n == key || n == title || n.contains(&key) || key.contains(&n) {
                    for sub in ["BepInEx/plugins", "Mods", "mods", "plugins"] {
                        let d = p.join(sub);
                        if d.exists() || sub == "mods" {
                            return Some(d);
                        }
                    }
                }
            }
        }
    }
    None
}

fn api(c: &Config, path: &str) -> Result<reqwest::blocking::Response, Box<dyn std::error::Error>> {
    Ok(Client::new()
        .get(format!("{}{}", c.server.trim_end_matches('/'), path))
        .bearer_auth(&c.token)
        .send()?)
}
fn ack(c: &Config, id: i64, status: &str, error: &str) {
    let _ = Client::new()
        .post(format!(
            "{}/api/v1/sync/queue/{}",
            c.server.trim_end_matches('/'),
            id
        ))
        .bearer_auth(&c.token)
        .json(&serde_json::json!({"status":status,"error":error}))
        .send();
}
fn install(c: &Config, it: &Item) -> Result<PathBuf, Box<dyn std::error::Error>> {
    let v = it.version.as_ref().ok_or("no direct version")?;
    if !v.direct_file {
        return Err("mod has no direct file".into());
    }
    let dir = find_game_dir(&it.mod_.game_slug, &it.mod_.game)
        .ok_or_else(|| format!("game not found automatically: {}", it.mod_.game))?;
    let url = it.download_url.as_ref().ok_or("no download URL")?;
    let bytes = Client::new()
        .get(format!("{}{}", c.server.trim_end_matches('/'), url))
        .bearer_auth(&c.token)
        .send()?
        .error_for_status()?
        .bytes()?;
    if let Some(expected) = &v.sha256 {
        let got = format!("{:x}", Sha256::digest(&bytes));
        if got != expected.to_lowercase() {
            return Err("SHA-256 checksum mismatch".into());
        }
    }
    fs::create_dir_all(&dir)?;
    let name = v
        .file_name
        .clone()
        .unwrap_or_else(|| format!("{}.mod", it.mod_.slug));
    let safe = name.replace(['/', '\\', ':', '*', '?', '"', '<', '>', '|'], "_");
    let target = dir.join(safe);
    let tmp = target.with_extension("part");
    fs::write(&tmp, &bytes)?;
    fs::rename(tmp, &target)?;
    Ok(target)
}
fn once(c: &Config) -> bool {
    if c.token.is_empty() {
        eprintln!("No device token. Start the companion once and follow the setup prompt.");
        return false;
    }
    let r = match api(c, "/api/v1/sync/queue") {
        Ok(r) => r,
        Err(e) => {
            eprintln!("Server unavailable: {e}");
            return true;
        }
    };
    if r.status() == reqwest::StatusCode::UNAUTHORIZED {
        eprintln!("Device token is invalid or revoked.");
        return false;
    }
    let q: Queue = match r.json() {
        Ok(q) => q,
        Err(e) => {
            eprintln!("Invalid queue response: {e}");
            return true;
        }
    };
    for it in q.items {
        match install(c, &it) {
            Ok(p) => {
                println!("Installed {} -> {}", it.mod_.name, p.display());
                ack(c, it.id, "done", "");
            }
            Err(e) => {
                eprintln!("Could not install {}: {e}", it.mod_.name);
                ack(c, it.id, "failed", &e.to_string());
            }
        }
    }
    true
}
fn main() {
    let mut c = load_config().unwrap_or_default();
    if c.server.is_empty() {
        c.server = "https://modplatform.stratahost.xyz".into();
    }
    if std::env::args().any(|a| a == "--once") {
        if c.token.is_empty() { eprintln!("No device token configured."); return; }
        let _ = once(&c);
        return;
    }
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default().with_inner_size([1240.0, 780.0]).with_min_inner_size([960.0, 620.0]),
        ..Default::default()
    };
    let _ = eframe::run_native("ModPlatform Companion", options, Box::new(move |cc| Ok(Box::new(CompanionApp::new(cc, c.clone())))));
}

#[derive(Clone, Copy, PartialEq)]
enum Screen { Overview, Discover, Games, Downloads, Activity, Settings }

#[derive(Debug, Deserialize, Clone, Default)]
struct CatalogMod {
    id: String, slug: String, name: String, summary: String, game: String,
    #[serde(rename = "gameSlug")] game_slug: String,
    author: String, downloads: i64, version: Option<String>, loader: Option<String>,
    #[serde(rename = "sizeBytes")] size_bytes: i64, icon: Option<String>, tags: Vec<String>,
}
#[derive(Debug, Deserialize, Clone, Default)]
struct SearchResponse { results: Vec<CatalogMod>, total: i64 }

#[derive(Debug, Clone)]
struct DetectedGame { name: String, slug: String, path: String, kind: String, ready: bool }

enum WorkerResult { Search(Result<SearchResponse, String>), Queue(bool), Scan(Vec<DetectedGame>), Install(Result<String, String>) }

struct CompanionApp {
    config: Config,
    screen: Screen,
    mods: Vec<CatalogMod>,
    games: Vec<DetectedGame>,
    query: String,
    selected: Option<CatalogMod>,
    status: String,
    activity: Vec<String>,
    loading: bool,
    tx: Sender<WorkerResult>,
    rx: Receiver<WorkerResult>,
}

impl CompanionApp {
    fn new(cc: &eframe::CreationContext<'_>, config: Config) -> Self {
        let (tx, rx) = mpsc::channel();
        let mut app = Self { config, screen: Screen::Overview, mods: Vec::new(), games: Vec::new(), query: String::new(), selected: None, status: "Ready to discover mods".into(), activity: Vec::new(), loading: false, tx, rx };
        Self::theme(&cc.egui_ctx);
        app.scan_games();
        app
    }
    fn theme(ctx: &egui::Context) {
        let mut v = egui::Visuals::dark();
        v.dark_mode = true;
        v.override_text_color = Some(Color32::from_rgb(225, 228, 239));
        v.panel_fill = Color32::from_rgb(13, 15, 21);
        v.window_fill = Color32::from_rgb(18, 20, 28);
        v.extreme_bg_color = Color32::from_rgb(7, 8, 12);
        v.faint_bg_color = Color32::from_rgb(21, 24, 34);
        v.widgets.noninteractive.bg_fill = Color32::from_rgb(19, 22, 30);
        v.widgets.inactive.bg_fill = Color32::from_rgb(27, 30, 42);
        v.widgets.hovered.bg_fill = Color32::from_rgb(45, 50, 72);
        v.widgets.active.bg_fill = Color32::from_rgb(91, 103, 226);
        v.selection.bg_fill = Color32::from_rgb(91, 103, 226);
        ctx.set_visuals(v);
        ctx.set_pixels_per_point(1.0);
    }
    fn scan_games(&mut self) {
        let tx = self.tx.clone();
        std::thread::spawn(move || { let _ = tx.send(WorkerResult::Scan(discover_games())); });
    }
    fn search(&mut self) {
        let q = self.query.clone(); let server = self.config.server.clone(); let tx = self.tx.clone();
        self.loading = true; self.status = "Searching ModPlatform…".into();
        std::thread::spawn(move || {
            let url = format!("{}/api/v1/search?q={}&limit=24", server.trim_end_matches('/'), urlencoding(&q));
            let result = Client::new().get(url).send().and_then(|r| r.error_for_status()).and_then(|r| r.json::<SearchResponse>()).map_err(|e| e.to_string());
            let _ = tx.send(WorkerResult::Search(result));
        });
    }
    fn sync_queue(&mut self) {
        if self.config.token.is_empty() { self.status = "Connect a device token in Settings first".into(); self.screen = Screen::Settings; return; }
        let cfg = self.config.clone(); let tx = self.tx.clone(); self.loading = true; self.status = "Checking your queue…".into();
        std::thread::spawn(move || { let ok = once(&cfg); let _ = tx.send(WorkerResult::Queue(ok)); });
    }
    fn nav(&mut self, screen: Screen) { self.screen = screen; self.selected = None; }
    fn sidebar(&mut self, ui: &mut egui::Ui) {
        ui.set_width(224.0);
        ui.add_space(24.0);
        ui.horizontal(|ui| { ui.label(RichText::new("◆").color(Color32::from_rgb(133, 145, 255)).size(26.0)); ui.label(RichText::new("MODPLATFORM").strong().size(15.0)); });
        ui.label(RichText::new("COMPANION").small().color(Color32::from_rgb(125, 132, 153)));
        ui.add_space(28.0);
        for (s, label, icon) in [(Screen::Overview,"Overview","⌂"),(Screen::Discover,"Discover","⌕"),(Screen::Games,"Games","▦"),(Screen::Downloads,"Downloads","↓"),(Screen::Activity,"Activity","◷"),(Screen::Settings,"Settings","⚙")] {
            let active = self.screen == s;
            let button = egui::Button::new(RichText::new(format!("  {}   {}", icon, label)).size(14.0)).fill(if active { Color32::from_rgb(45, 51, 79) } else { Color32::TRANSPARENT }).stroke(if active { Stroke::new(1.0, Color32::from_rgb(91,103,226)) } else { Stroke::NONE });
            if ui.add_sized([194.0, 40.0], button).clicked() { self.nav(s); }
            ui.add_space(4.0);
        }
        ui.with_layout(egui::Layout::bottom_up(egui::Align::LEFT), |ui| {
            ui.add_space(18.0);
            ui.label(RichText::new(if self.config.token.is_empty() { "● Not connected" } else { "● Device connected" }).small().color(if self.config.token.is_empty() { Color32::from_rgb(235,178,77) } else { Color32::from_rgb(113,225,164) }));
            ui.label(RichText::new("ModPlatform Companion 1.0").small().color(Color32::from_rgb(103,110,130)));
        });
    }
    fn header(&self, ui: &mut egui::Ui, title: &str, subtitle: &str) { ui.horizontal(|ui| { ui.vertical(|ui| { ui.label(RichText::new(title).size(28.0).strong()); ui.label(RichText::new(subtitle).color(Color32::from_rgb(143,149,169))); }); ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| { ui.label(RichText::new(&self.status).small().color(Color32::from_rgb(143,149,169))); }); }); ui.add_space(22.0); }
    fn overview(&mut self, ui: &mut egui::Ui) {
        self.header(ui, "Good to see you.", "Your mods, games and downloads in one calm workspace.");
        ui.horizontal_wrapped(|ui| {
            self.metric(ui, "GAMES FOUND", &self.games.len().to_string(), "automatic discovery");
            self.metric(ui, "READY TO MOD", &self.games.iter().filter(|g| g.ready).count().to_string(), "install locations");
            self.metric(ui, "CATALOG", "Live", "ModPlatform content");
        }); ui.add_space(22.0);
        ui.horizontal(|ui| {
            ui.vertical(|ui| { ui.label(RichText::new("Your setup").size(18.0).strong()); ui.label(RichText::new("We scan supported locations automatically. You stay in control of every install.").color(Color32::from_rgb(143,149,169))); ui.add_space(10.0); if ui.button("Scan again").clicked() { self.scan_games(); } if ui.button("Browse mods").clicked() { self.nav(Screen::Discover); self.search(); } });
            ui.separator(); ui.vertical(|ui| { ui.label(RichText::new("Phone → PC sync").size(18.0).strong()); ui.label(RichText::new("Send a mod from your phone and it will appear here ready to install.").color(Color32::from_rgb(143,149,169))); ui.add_space(10.0); if ui.button("Check queue").clicked() { self.sync_queue(); } });
        }); ui.add_space(22.0); self.section_games(ui);
    }
    fn metric(&self, ui: &mut egui::Ui, label: &str, value: &str, hint: &str) { egui::Frame::group(ui.style()).show(ui, |ui| { ui.set_min_size(Vec2::new(190.0, 92.0)); ui.label(RichText::new(label).small().color(Color32::from_rgb(137,144,164))); ui.label(RichText::new(value).size(30.0).strong().color(Color32::from_rgb(227,230,242))); ui.label(RichText::new(hint).small().color(Color32::from_rgb(113,225,164))); }); }
    fn section_games(&self, ui: &mut egui::Ui) { ui.label(RichText::new("Detected games").size(18.0).strong()); ui.add_space(8.0); if self.games.is_empty() { ui.label("No supported games found yet. Try scanning again or add a path in Settings."); } else { for g in &self.games { egui::Frame::group(ui.style()).show(ui, |ui| { ui.horizontal(|ui| { ui.label(RichText::new(&g.name).strong()); ui.label(RichText::new(&g.kind).small().color(Color32::from_rgb(143,149,169))); ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| { ui.label(RichText::new(if g.ready { "READY" } else { "PATH NEEDED" }).small().color(if g.ready { Color32::from_rgb(113,225,164) } else { Color32::from_rgb(235,178,77) })); }); }); ui.label(RichText::new(&g.path).small().color(Color32::from_rgb(113,119,139))); }); ui.add_space(5.0); } } }
    fn discover(&mut self, ui: &mut egui::Ui) {
        self.header(ui, "Discover mods", "Explore the live ModPlatform catalog and install what fits your setup.");
        ui.horizontal(|ui| {
            let input = ui.add_sized([420.0, 34.0], egui::TextEdit::singleline(&mut self.query).hint_text("Search mods, games or creators…"));
            if input.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter)) { self.search(); }
            if ui.button("Search").clicked() { self.search(); }
        });
        ui.add_space(18.0);
        if self.loading { ui.spinner(); ui.label("Loading the catalog…"); }
        if let Some(selected) = self.selected.clone() {
            self.mod_detail(ui, &selected);
        } else if self.mods.is_empty() {
            ui.label(RichText::new("Start with a search").size(18.0).strong());
            ui.label("The latest approved ModPlatform catalog will appear here.");
        } else {
            let mods = self.mods.clone();
            egui::Grid::new("mods").num_columns(2).spacing([12.0, 12.0]).show(ui, |ui| {
                for (i, m) in mods.into_iter().enumerate() {
                    egui::Frame::group(ui.style()).show(ui, |ui| {
                        ui.set_min_size(Vec2::new(330.0, 124.0));
                        ui.label(RichText::new(&m.name).size(17.0).strong());
                        ui.label(RichText::new(format!("{} · {}", m.game, m.loader.clone().unwrap_or_else(|| "Any loader".into()))).small().color(Color32::from_rgb(143, 149, 169)));
                        ui.label(RichText::new(&m.summary).small().color(Color32::from_rgb(181, 185, 200)));
                        ui.add_space(6.0);
                        ui.horizontal(|ui| {
                            ui.label(RichText::new(format!("{} downloads", m.downloads)).small().color(Color32::from_rgb(113, 225, 164)));
                            if ui.button("View").clicked() { self.selected = Some(m.clone()); }
                        });
                    });
                    if i % 2 == 1 { ui.end_row(); }
                }
            });
        }
    }
    fn mod_detail(&mut self, ui: &mut egui::Ui, m: &CatalogMod) {
        if ui.button("← Back to results").clicked() { self.selected = None; return; }
        ui.add_space(10.0); ui.label(RichText::new(&m.name).size(30.0).strong());
        ui.label(RichText::new(format!("{}  ·  by {}", m.game, m.author)).color(Color32::from_rgb(143,149,169)));
        ui.add_space(12.0); ui.label(&m.summary); ui.add_space(16.0);
        ui.horizontal(|ui| {
            if ui.button(RichText::new("Install mod").strong()).clicked() {
                let cfg = self.config.clone(); let mod_info = m.clone(); let tx = self.tx.clone();
                self.loading = true; self.status = format!("Downloading {}…", m.name);
                std::thread::spawn(move || { let result = install_catalog_mod(&cfg, &mod_info).map(|p| p.display().to_string()).map_err(|e| e.to_string()); let _ = tx.send(WorkerResult::Install(result)); });
            }
            if let Some(v) = &m.version { ui.label(RichText::new(format!("Latest {}", v)).small().color(Color32::from_rgb(113,225,164))); }
        });
    }
    fn games_screen(&mut self, ui: &mut egui::Ui) { self.header(ui, "Your games", "Automatic discovery first. Manual paths are always available as a fallback."); if ui.button("Scan all locations").clicked() { self.scan_games(); } ui.add_space(14.0); self.section_games(ui); }
    fn downloads(&mut self, ui: &mut egui::Ui) { self.header(ui, "Downloads", "Every queued, verified and installed mod in one place."); if self.activity.is_empty() { ui.label("No downloads yet. Browse the catalog or send a mod from your phone."); } else { for item in &self.activity { egui::Frame::group(ui.style()).show(ui, |ui| { ui.label(RichText::new(item).strong()); ui.label(RichText::new("Ready for installation or sync").small().color(Color32::from_rgb(143,149,169))); }); } } }
    fn settings(&mut self, ui: &mut egui::Ui) { self.header(ui, "Settings", "Connect your ModPlatform account and tune the companion."); ui.label(RichText::new("Connection").size(18.0).strong()); ui.add_space(8.0); ui.label("Server"); ui.text_edit_singleline(&mut self.config.server); ui.add_space(8.0); ui.label("Desktop device token"); ui.add(egui::TextEdit::singleline(&mut self.config.token).password(true)); ui.label(RichText::new("Create or revoke this token from your ModPlatform Library page.").small().color(Color32::from_rgb(143,149,169))); ui.add_space(12.0); if ui.button("Save connection").clicked() { match save_config(&self.config) { Ok(_) => self.status = "Connection saved".into(), Err(e) => self.status = e.to_string() } } ui.separator(); ui.label(RichText::new("Install behavior").size(18.0).strong()); ui.label(format!("Queue polling interval: {} minutes", self.config.interval_minutes)); if ui.button("Check queue now").clicked() { self.sync_queue(); } }
}

impl eframe::App for CompanionApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        while let Ok(result) = self.rx.try_recv() { self.loading = false; match result { WorkerResult::Search(Ok(r)) => { self.mods = r.results; self.status = "Catalog updated".into(); }, WorkerResult::Search(Err(e)) => self.status = format!("Search failed: {e}"), WorkerResult::Queue(ok) => { self.status = if ok { "Queue checked" } else { "Queue stopped" }.into(); }, WorkerResult::Scan(g) => { self.games = g; self.status = "Game scan complete".into(); }, WorkerResult::Install(Ok(path)) => { self.status = "Install complete".into(); self.activity.push(format!("Installed mod → {path}")); }, WorkerResult::Install(Err(e)) => { self.status = format!("Install failed: {e}"); self.activity.push(format!("Install failed: {e}")); } } }
        egui::SidePanel::left("nav").resizable(false).exact_width(224.0).show(ctx, |ui| self.sidebar(ui));
        egui::CentralPanel::default().show(ctx, |ui| { ui.add_space(28.0); match self.screen { Screen::Overview => self.overview(ui), Screen::Discover => self.discover(ui), Screen::Games => self.games_screen(ui), Screen::Downloads => self.downloads(ui), Screen::Activity => { self.header(ui,"Activity","A transparent log of what the companion is doing."); for e in &self.activity { ui.label(e); } }, Screen::Settings => self.settings(ui) } });
        ctx.request_repaint_after(Duration::from_millis(250));
    }
}

fn urlencoding(input: &str) -> String { input.bytes().map(|b| match b { b'A'..=b'Z'|b'a'..=b'z'|b'0'..=b'9'|b'-'|b'_'|b'.'|b'~' => (b as char).to_string(), _ => format!("%{b:02X}") }).collect() }

#[derive(Debug, Deserialize)]
struct CatalogVersions { versions: Vec<CatalogVersion> }
#[derive(Debug, Deserialize)]
struct CatalogVersion {
    version: String,
    #[serde(rename = "fileName")] file_name: String,
    sha256: Option<String>,
    #[serde(rename = "directFile")] direct_file: bool,
    #[serde(rename = "downloadUrl")] download_url: String,
}

fn install_catalog_mod(c: &Config, m: &CatalogMod) -> Result<PathBuf, Box<dyn std::error::Error>> {
    if c.token.is_empty() { return Err("connect a desktop device in Settings first".into()); }
    let url = format!("{}/api/v1/mods/{}/versions", c.server.trim_end_matches('/'), urlencoding(&m.slug));
    let versions: CatalogVersions = Client::new().get(url).bearer_auth(&c.token).send()?.error_for_status()?.json()?;
    let v = versions.versions.into_iter().find(|v| v.direct_file).ok_or("this mod has no direct downloadable file")?;
    let dir = find_game_dir(&m.game_slug, &m.game).ok_or_else(|| format!("{} was not found automatically; add its mod folder in Settings", m.game))?;
    let bytes = Client::new().get(format!("{}{}", c.server.trim_end_matches('/'), v.download_url)).bearer_auth(&c.token).send()?.error_for_status()?.bytes()?;
    if let Some(expected) = &v.sha256 { let got = format!("{:x}", Sha256::digest(&bytes)); if got != expected.to_lowercase() { return Err("SHA-256 checksum mismatch; file was rejected".into()); } }
    fs::create_dir_all(&dir)?;
    let safe = v.file_name.replace(['/', '\\', ':', '*', '?', '"', '<', '>', '|'], "_");
    let target = dir.join(safe); let tmp = target.with_extension("part");
    fs::write(&tmp, &bytes)?; fs::rename(tmp, &target)?; Ok(target)
}

fn discover_games() -> Vec<DetectedGame> {
    let mut out = Vec::new();
    if let Some(home) = dirs::home_dir() {
        let minecraft = if cfg!(target_os = "windows") { std::env::var_os("APPDATA").map(PathBuf::from).unwrap_or(home.clone()).join(".minecraft") } else { home.join(".minecraft") };
        if minecraft.exists() { out.push(DetectedGame { name: "Minecraft".into(), slug: "minecraft".into(), path: minecraft.join("mods").display().to_string(), kind: "Minecraft mod folder".into(), ready: minecraft.join("mods").exists() }); }
    }
    for root in steam_libraries() { let common = root.join("steamapps/common"); if let Ok(entries) = fs::read_dir(common) { for e in entries.flatten() { let p = e.path(); if p.is_dir() { let target = ["BepInEx/plugins", "Mods", "mods", "plugins"].iter().map(|s| p.join(s)).find(|x| x.exists()); if let Some(t) = target { out.push(DetectedGame { name: e.file_name().to_string_lossy().into(), slug: normalize(&e.file_name().to_string_lossy()), path: t.display().to_string(), kind: "Steam mod folder".into(), ready: true }); } } } } }
    out.sort_by(|a,b| a.name.to_lowercase().cmp(&b.name.to_lowercase())); out.dedup_by(|a,b| a.path == b.path); out
}
