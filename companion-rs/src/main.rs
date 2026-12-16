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

#[derive(Debug, Serialize, Deserialize, Default)]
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
    if c.token.is_empty() {
        print!("ModPlatform device token: ");
        let _ = io::stdout().flush();
        let mut t = String::new();
        io::stdin().read_line(&mut t).unwrap();
        c.token = t.trim().into();
        let _ = save_config(&c);
    }
    let once_mode = std::env::args().any(|a| a == "--once");
    println!("ModPlatform Companion (Rust) — automatic game discovery enabled");
    loop {
        if !once(&c) {
            break;
        }
        if once_mode {
            break;
        }
        thread::sleep(Duration::from_secs(c.interval_minutes.max(1) * 60));
    }
}
