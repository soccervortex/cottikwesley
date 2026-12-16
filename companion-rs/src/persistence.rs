use crate::models::{ActivityEntry, Config, DownloadItem};
use std::fs;
use std::io::{self, Write};
use std::path::PathBuf;

fn config_dir() -> PathBuf {
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("modplatform")
}

pub fn config_path() -> PathBuf {
    config_dir().join("companion.json")
}

fn activity_path() -> PathBuf {
    config_dir().join("activity.json")
}

pub fn load_config() -> Config {
    let p = config_path();
    if p.exists() {
        if let Ok(bytes) = fs::read(&p) {
            if let Ok(cfg) = serde_json::from_slice::<Config>(&bytes) {
                return cfg;
            }
        }
    }
    Config::default()
}

/// The config holds the device token, so on Unix only the owner can read it.
pub fn save_config(c: &Config) -> io::Result<()> {
    let p = config_path();
    fs::create_dir_all(config_dir())?;
    let tmp = p.with_extension("json.part");
    let _ = fs::remove_file(&tmp);
    let mut options = fs::OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    options
        .open(&tmp)?
        .write_all(&serde_json::to_vec_pretty(c)?)?;
    fs::rename(tmp, p)
}

fn downloads_path() -> PathBuf {
    config_dir().join("downloads.json")
}

pub fn load_downloads() -> Vec<DownloadItem> {
    fs::read(downloads_path())
        .ok()
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_default()
}

pub fn save_downloads(items: &[&DownloadItem]) {
    let _ = fs::create_dir_all(config_dir());
    let _ = fs::write(
        downloads_path(),
        serde_json::to_vec_pretty(items).unwrap_or_default(),
    );
}

pub fn load_activity() -> Vec<ActivityEntry> {
    let p = activity_path();
    if p.exists() {
        if let Ok(bytes) = fs::read(&p) {
            if let Ok(entries) = serde_json::from_slice::<Vec<ActivityEntry>>(&bytes) {
                return entries;
            }
        }
    }
    Vec::new()
}

pub fn save_activity(entries: &[ActivityEntry]) {
    let p = activity_path();
    if let Some(parent) = p.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let capped: Vec<&ActivityEntry> = entries.iter().take(200).collect();
    let _ = fs::write(p, serde_json::to_vec_pretty(&capped).unwrap_or_default());
}

pub fn clear_activity() -> io::Result<()> {
    let p = activity_path();
    if p.exists() {
        fs::remove_file(p)?;
    }
    Ok(())
}

pub fn reset_config() -> io::Result<()> {
    let p = config_path();
    if p.exists() {
        fs::remove_file(p)?;
    }
    Ok(())
}

pub fn config_folder() -> PathBuf {
    config_dir()
}

/// Diagnostics bundle: safe to share, never includes the device token.
pub fn export_diagnostics(
    c: &Config,
    games_found: usize,
    activity: &[ActivityEntry],
) -> io::Result<PathBuf> {
    let redacted_token = if c.token.is_empty() {
        "none"
    } else {
        "set (redacted)"
    };
    let report = serde_json::json!({
        "app_version": env!("CARGO_PKG_VERSION"),
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "server": c.server,
        "device_token": redacted_token,
        "verify_files": c.verify_files,
        "concurrent_downloads": c.concurrent_downloads,
        "custom_paths": c.custom_paths,
        "games_detected": games_found,
        "recent_activity": activity.iter().take(50).collect::<Vec<_>>(),
    });
    let path = config_dir().join("diagnostics.json");
    fs::create_dir_all(config_dir())?;
    fs::write(
        &path,
        serde_json::to_vec_pretty(&report).unwrap_or_default(),
    )?;
    Ok(path)
}
