use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

/// Games ModPlatform has a page for. `steam_appid` and `epic_names` are how a local install is recognised.
pub struct Known {
    pub slug: &'static str,
    pub name: &'static str,
    pub steam_appid: Option<&'static str>,
    pub epic_names: &'static [&'static str],
    pub loader: &'static str,
    /// Folder (relative to the game) where mods of this loader live.
    pub mod_dir: &'static str,
}

pub const KNOWN: &[Known] = &[
    Known { slug: "repo", name: "R.E.P.O.", steam_appid: Some("3241660"), epic_names: &[], loader: "BepInEx", mod_dir: "BepInEx/plugins" },
    Known { slug: "peak", name: "PEAK", steam_appid: Some("3527290"), epic_names: &[], loader: "BepInEx", mod_dir: "BepInEx/plugins" },
    Known { slug: "lethal-company", name: "Lethal Company", steam_appid: Some("1966720"), epic_names: &[], loader: "BepInEx", mod_dir: "BepInEx/plugins" },
    Known { slug: "hollow-knight-silksong", name: "Hollow Knight: Silksong", steam_appid: Some("1030300"), epic_names: &[], loader: "BepInEx", mod_dir: "BepInEx/plugins" },
    Known { slug: "palworld", name: "Palworld", steam_appid: Some("1623730"), epic_names: &["Palworld"], loader: "UE4SS", mod_dir: "Pal/Binaries/Win64/Mods" },
];

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct DetectedGame {
    pub slug: String,
    pub name: String,
    pub store: String,
    pub install_dir: PathBuf,
    pub loader: String,
    pub mod_dir: PathBuf,
}

/// Lower case letters and digits only, for tolerant name matching.
pub fn normalize(s: &str) -> String {
    s.to_lowercase().chars().filter(|c| c.is_ascii_alphanumeric()).collect()
}

/// Value of `"key"  "value"` in Valve KeyValues text (libraryfolders.vdf, appmanifest_*.acf).
pub fn vdf_value(text: &str, key: &str) -> Option<String> {
    let needle = format!("\"{}\"", key);
    text.lines().find_map(|l| {
        let l = l.trim();
        let rest = l.strip_prefix(needle.as_str())?;
        let v = rest.trim().strip_prefix('"')?;
        Some(v[..v.find('"')?].replace("\\\\", "\\"))
    })
}

/// All Steam library folders (root plus the "path" entries of libraryfolders.vdf) found under the given Steam roots.
pub fn steam_libraries(roots: &[PathBuf]) -> Vec<PathBuf> {
    let mut out: Vec<PathBuf> = Vec::new();
    for root in roots {
        let Ok(text) = fs::read_to_string(root.join("steamapps/libraryfolders.vdf")) else { continue };
        let extra = text.lines().filter_map(|l| {
            let l = l.trim();
            let rest = l.strip_prefix("\"path\"")?.trim().strip_prefix('"')?;
            Some(PathBuf::from(rest[..rest.find('"')?].replace("\\\\", "\\")))
        });
        for lib in std::iter::once(root.clone()).chain(extra) {
            let real = fs::canonicalize(&lib).unwrap_or(lib);
            if !out.contains(&real) { out.push(real); }
        }
    }
    out
}

pub fn default_steam_roots() -> Vec<PathBuf> {
    let mut v = Vec::new();
    if let Some(p) = std::env::var_os("MODPLATFORM_STEAM_PATH") { v.push(PathBuf::from(p)); }
    if let Some(h) = std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")) {
        let h = PathBuf::from(h);
        v.push(h.join(".steam/steam"));
        v.push(h.join(".local/share/Steam"));
        v.push(h.join(".var/app/com.valvesoftware.Steam/.local/share/Steam"));
    }
    for var in ["ProgramFiles(x86)", "ProgramFiles"] {
        if let Some(p) = std::env::var_os(var) { v.push(PathBuf::from(p).join("Steam")); }
    }
    v
}

pub fn default_epic_manifests() -> Vec<PathBuf> {
    let mut v = Vec::new();
    if let Some(p) = std::env::var_os("MODPLATFORM_EPIC_MANIFESTS") { v.push(PathBuf::from(p)); }
    if let Some(p) = std::env::var_os("ProgramData") { v.push(PathBuf::from(p).join("Epic/EpicGamesLauncher/Data/Manifests")); }
    v
}

fn make(k: &Known, store: &str, dir: PathBuf) -> DetectedGame {
    DetectedGame { slug: k.slug.into(), name: k.name.into(), store: store.into(), mod_dir: dir.join(k.mod_dir), install_dir: dir, loader: k.loader.into() }
}

/// Steam installs of known games, read from appmanifest_*.acf files.
pub fn detect_steam(roots: &[PathBuf]) -> Vec<DetectedGame> {
    let mut out = Vec::new();
    for lib in steam_libraries(roots) {
        let Ok(rd) = fs::read_dir(lib.join("steamapps")) else { continue };
        for e in rd.flatten() {
            let name = e.file_name().to_string_lossy().to_string();
            if !(name.starts_with("appmanifest_") && name.ends_with(".acf")) { continue; }
            let Ok(text) = fs::read_to_string(e.path()) else { continue };
            let (Some(appid), Some(dir)) = (vdf_value(&text, "appid"), vdf_value(&text, "installdir")) else { continue };
            let Some(k) = KNOWN.iter().find(|k| k.steam_appid == Some(appid.as_str())) else { continue };
            let path = lib.join("steamapps/common").join(dir);
            if path.is_dir() { out.push(make(k, "steam", path)); }
        }
    }
    out
}

/// Epic Games Store installs from the launcher's *.item manifests (JSON).
pub fn detect_epic(manifest_dirs: &[PathBuf]) -> Vec<DetectedGame> {
    let mut out = Vec::new();
    for dir in manifest_dirs {
        let Ok(rd) = fs::read_dir(dir) else { continue };
        for e in rd.flatten() {
            if e.path().extension().and_then(|x| x.to_str()) != Some("item") { continue; }
            let Ok(text) = fs::read_to_string(e.path()) else { continue };
            let Ok(v) = serde_json::from_str::<serde_json::Value>(&text) else { continue };
            let (Some(name), Some(loc)) = (v["DisplayName"].as_str(), v["InstallLocation"].as_str()) else { continue };
            let n = normalize(name);
            let Some(k) = KNOWN.iter().find(|k| k.epic_names.iter().any(|x| normalize(x) == n)) else { continue };
            let path = PathBuf::from(loc);
            if path.is_dir() { out.push(make(k, "epic", path)); }
        }
    }
    out
}

/// Everything installed on this PC (Steam first, one entry per game and install directory).
pub fn detect_all() -> Vec<DetectedGame> {
    let mut all = detect_steam(&default_steam_roots());
    all.extend(detect_epic(&default_epic_manifests()));
    let mut seen: Vec<(String, PathBuf)> = Vec::new();
    all.retain(|g| { let key = (g.slug.clone(), g.install_dir.clone()); if seen.contains(&key) { false } else { seen.push(key); true } });
    all
}

pub fn exists(p: &Path) -> bool { p.exists() }

#[cfg(test)]
mod tests {
    use super::*;
    fn tmp(name: &str) -> PathBuf {
        let p = std::env::temp_dir().join(format!("mp-core-{}-{}", name, std::process::id()));
        let _ = fs::remove_dir_all(&p);
        fs::create_dir_all(&p).unwrap();
        p
    }
    #[test]
    fn parses_vdf_values() {
        let t = "\"AppState\"\n{\n\t\"appid\"\t\t\"3241660\"\n\t\"installdir\"\t\t\"REPO\"\n}";
        assert_eq!(vdf_value(t, "appid").as_deref(), Some("3241660"));
        assert_eq!(vdf_value(t, "installdir").as_deref(), Some("REPO"));
        assert_eq!(vdf_value(t, "missing"), None);
    }
    #[test]
    fn detects_steam_games_in_extra_library() {
        let root = tmp("steam");
        let lib2 = tmp("steam-lib2");
        fs::create_dir_all(root.join("steamapps")).unwrap();
        fs::write(root.join("steamapps/libraryfolders.vdf"), format!("\"libraryfolders\"\n{{\n \"1\"\n {{\n  \"path\"\t\t\"{}\"\n }}\n}}", lib2.display())).unwrap();
        fs::create_dir_all(lib2.join("steamapps/common/PEAK")).unwrap();
        fs::write(lib2.join("steamapps/appmanifest_3527290.acf"), "\"AppState\"\n{\n \"appid\" \"3527290\"\n \"installdir\" \"PEAK\"\n}").unwrap();
        fs::write(lib2.join("steamapps/appmanifest_1.acf"), "\"AppState\"\n{\n \"appid\" \"1\"\n \"installdir\" \"Other\"\n}").unwrap();
        let g = detect_steam(&[root]);
        assert_eq!(g.len(), 1);
        assert_eq!(g[0].slug, "peak");
        assert_eq!(g[0].loader, "BepInEx");
        assert!(g[0].mod_dir.ends_with("BepInEx/plugins"));
    }
    #[test]
    fn detects_epic_games() {
        let m = tmp("epic");
        let game = tmp("epic-game");
        fs::write(m.join("a.item"), format!("{{\"DisplayName\":\"Palworld\",\"InstallLocation\":{:?}}}", game.to_string_lossy())).unwrap();
        fs::write(m.join("b.item"), "{\"DisplayName\":\"Unknown\",\"InstallLocation\":\"/x\"}").unwrap();
        let g = detect_epic(&[m]);
        assert_eq!(g.len(), 1);
        assert_eq!((g[0].slug.as_str(), g[0].store.as_str()), ("palworld", "epic"));
    }
}
