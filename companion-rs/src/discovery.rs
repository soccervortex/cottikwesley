use crate::models::{Config, DetectedGame, GameSource};
use std::fs;
use std::path::{Path, PathBuf};

pub fn normalize(s: &str) -> String {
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
        roots.push(home.join(".var/app/com.valvesoftware.Steam/.local/share/Steam"));
    }
    if cfg!(target_os = "windows") {
        roots.push(PathBuf::from(r"C:\Program Files (x86)\Steam"));
        roots.push(PathBuf::from(r"C:\Program Files\Steam"));
    }
    let mut out: Vec<PathBuf> = Vec::new();
    for root in roots {
        let Ok(text) = fs::read_to_string(root.join("steamapps/libraryfolders.vdf")) else {
            continue;
        };
        let libraries = text
            .lines()
            .filter_map(|l| l.split_once("\"path\"")?.1.split('"').nth(1))
            .map(|p| PathBuf::from(p.replace("\\\\", "\\")));
        for library in std::iter::once(root.clone()).chain(libraries) {
            // Steam links its folders to each other, so compare the real paths.
            let real = fs::canonicalize(&library).unwrap_or(library);
            if !out.contains(&real) {
                out.push(real);
            }
        }
    }
    out
}

fn minecraft_dir() -> Option<PathBuf> {
    if cfg!(target_os = "windows") {
        std::env::var_os("APPDATA").map(|a| PathBuf::from(a).join(".minecraft"))
    } else {
        dirs::home_dir().map(|h| h.join(".minecraft"))
    }
}

const MOD_SUBDIRS: [&str; 4] = ["BepInEx/plugins", "Mods", "mods", "plugins"];

fn existing_mod_dir(game: &Path) -> Option<PathBuf> {
    MOD_SUBDIRS
        .iter()
        .map(|s| game.join(s))
        .find(|p| p.is_dir())
}

/// Mods are single files for some games and folders for others.
fn count_mods(dir: &Path) -> usize {
    fs::read_dir(dir)
        .map(|entries| {
            entries
                .flatten()
                .filter(|e| {
                    let name = e.file_name().to_string_lossy().to_string();
                    !name.starts_with('.') && !name.ends_with(".part")
                })
                .count()
        })
        .unwrap_or(0)
}

/// Folders a scan looks in, to explain why nothing was found.
pub fn searched_locations(config: &Config) -> Vec<String> {
    let mut out = Vec::new();
    if config.scan_minecraft() {
        out.extend(minecraft_dir());
    }
    if config.scan_steam() {
        out.extend(steam_libraries().iter().map(|r| r.join("steamapps/common")));
    }
    out.iter().map(|p| p.display().to_string()).collect()
}

fn custom_path<'a>(config: &'a Config, slug: &str) -> Option<&'a String> {
    let key = normalize(slug);
    config
        .custom_paths
        .iter()
        .find(|(s, _)| normalize(s) == key)
        .map(|(_, p)| p)
}

/// True when an installed folder clearly belongs to the game. A longer name only
/// counts when the rest is not a sequel number, so "Portal" never matches "Portal 2".
fn same_game(folder: &str, wanted: &str) -> bool {
    if folder.is_empty() || wanted.is_empty() {
        return false;
    }
    if folder == wanted {
        return true;
    }
    let (short, long) = if folder.len() < wanted.len() {
        (folder, wanted)
    } else {
        (wanted, folder)
    };
    short.len() >= 6
        && long
            .strip_prefix(short)
            .is_some_and(|rest| !rest.starts_with(|c: char| c.is_ascii_digit()))
}

pub fn find_game_dir(config: &Config, slug: &str, name: &str) -> Option<PathBuf> {
    if let Some(custom) = custom_path(config, slug) {
        return Some(PathBuf::from(custom));
    }
    let key = normalize(slug);
    let title = normalize(name);
    if config.scan_minecraft() && (key == "minecraft" || title == "minecraft") {
        if let Some(d) = minecraft_dir().filter(|d| d.is_dir()) {
            return Some(d.join("mods"));
        }
    }
    if !config.scan_steam() {
        return None;
    }
    let folders: Vec<(String, PathBuf)> = steam_libraries()
        .iter()
        .filter_map(|root| fs::read_dir(root.join("steamapps/common")).ok())
        .flat_map(|entries| entries.flatten())
        .map(|e| (normalize(&e.file_name().to_string_lossy()), e.path()))
        .collect();
    let exact = folders.iter().find(|(f, _)| *f == key || *f == title);
    let close = || {
        folders
            .iter()
            .find(|(f, _)| same_game(f, &key) || same_game(f, &title))
    };
    let (_, path) = exact.or_else(close)?;
    Some(existing_mod_dir(path).unwrap_or_else(|| path.join("mods")))
}

/// Scans every supported location. Runs off the UI thread.
pub fn discover_games(config: &Config) -> Vec<DetectedGame> {
    let mut out = Vec::new();

    if config.scan_minecraft() {
        if let Some(dir) = minecraft_dir() {
            if dir.exists() {
                let mods_dir = dir.join("mods");
                out.push(DetectedGame {
                    name: "Minecraft".into(),
                    slug: "minecraft".into(),
                    path: Some(mods_dir.display().to_string()),
                    source: GameSource::Minecraft,
                    ready: mods_dir.exists(),
                    installed_mods: count_mods(&mods_dir),
                });
            }
        }
    }

    if config.scan_steam() {
        for root in steam_libraries() {
            let common = root.join("steamapps/common");
            if let Ok(entries) = fs::read_dir(&common) {
                for entry in entries.flatten() {
                    let path = entry.path();
                    if !path.is_dir() {
                        continue;
                    }
                    if let Some(dir) = existing_mod_dir(&path) {
                        let name = entry.file_name().to_string_lossy().to_string();
                        out.push(DetectedGame {
                            slug: normalize(&name),
                            installed_mods: count_mods(&dir),
                            path: Some(dir.display().to_string()),
                            name,
                            source: GameSource::Steam,
                            ready: true,
                        });
                    }
                }
            }
        }
    }

    for (slug, path) in &config.custom_paths {
        // A folder the user picked wins over whatever the scan found for that game.
        let key = normalize(slug);
        out.retain(|g| normalize(&g.slug) != key);
        let path_buf = PathBuf::from(path);
        out.push(DetectedGame {
            name: title_case(slug),
            slug: slug.clone(),
            installed_mods: count_mods(&path_buf),
            ready: path_buf.is_dir(),
            path: Some(path.clone()),
            source: GameSource::Custom,
        });
    }

    out.sort_by_key(|g| g.name.to_lowercase());
    out.dedup_by(|a, b| a.path == b.path && a.path.is_some());
    out
}

fn title_case(slug: &str) -> String {
    slug.split(['-', '_'])
        .filter(|w| !w.is_empty())
        .map(|w| {
            let mut c = w.chars();
            c.next()
                .map(|f| f.to_uppercase().collect::<String>() + c.as_str())
                .unwrap_or_default()
        })
        .collect::<Vec<_>>()
        .join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn folder_matching_is_careful() {
        assert!(same_game("stardewvalley", "stardewvalley"));
        assert!(same_game("cyberpunk2077", "cyberpunk2077"));
        assert!(same_game("valheimdedicatedserver", "valheim"));
        assert!(!same_game("portal2", "portal"));
        assert!(!same_game("", "rust"));
        assert!(!same_game("trust", "rust"));
    }

    #[test]
    fn custom_folder_wins_and_ignores_dashes() {
        let mut config = Config::default();
        config
            .custom_paths
            .insert("stardew-valley".into(), "/games/sdv/Mods".into());
        assert_eq!(
            find_game_dir(&config, "stardewvalley", "Stardew Valley"),
            Some(PathBuf::from("/games/sdv/Mods"))
        );
    }
}
