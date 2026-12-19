use serde::{Deserialize, Serialize};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

/// A mod stored inside a profile. `file` is relative to the profile's `mods` folder.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct ProfileMod { pub slug: String, pub version: String, pub file: String, pub sha256: String }

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Profile { pub id: String, pub name: String, pub game: String, pub loader: String, pub mods: Vec<ProfileMod> }

/// Profiles live in `<root>/profiles/<game>/<id>/{profile.json, mods/}`. Every profile has its own mods folder, so profiles never share files.
pub struct Store { root: PathBuf }

fn safe(s: &str) -> bool { !s.is_empty() && s.len() <= 64 && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') }
fn err(m: &str) -> io::Error { io::Error::new(io::ErrorKind::InvalidInput, m.to_string()) }

/// Default data folder: MODPLATFORM_HOME, else %APPDATA%\ModPlatform Companion, else ~/.local/share/modplatform-companion.
pub fn default_root() -> PathBuf {
    if let Some(p) = std::env::var_os("MODPLATFORM_HOME") { return PathBuf::from(p); }
    if let Some(p) = std::env::var_os("APPDATA") { return PathBuf::from(p).join("ModPlatform Companion"); }
    let home = std::env::var_os("HOME").map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
    home.join(".local/share/modplatform-companion")
}

pub fn slugify(name: &str) -> String {
    let s: String = name.to_lowercase().chars().map(|c| if c.is_ascii_alphanumeric() { c } else { '-' }).collect();
    s.split('-').filter(|x| !x.is_empty()).collect::<Vec<_>>().join("-")
}

impl Store {
    pub fn new(root: PathBuf) -> Self { Store { root } }
    fn dir(&self, game: &str, id: &str) -> io::Result<PathBuf> {
        if !safe(game) || !safe(id) { return Err(err("invalid game or profile id")); }
        Ok(self.root.join("profiles").join(game).join(id))
    }
    pub fn mods_dir(&self, game: &str, id: &str) -> io::Result<PathBuf> { Ok(self.dir(game, id)?.join("mods")) }

    pub fn create(&self, game: &str, name: &str, loader: &str) -> io::Result<Profile> {
        let id = slugify(name);
        let d = self.dir(game, &id)?;
        if d.exists() { return Err(err("a profile with that name already exists")); }
        fs::create_dir_all(d.join("mods"))?;
        let p = Profile { id, name: name.trim().chars().take(60).collect(), game: game.into(), loader: loader.into(), mods: vec![] };
        self.save(&p)?;
        Ok(p)
    }
    fn save(&self, p: &Profile) -> io::Result<()> {
        let d = self.dir(&p.game, &p.id)?;
        let tmp = d.join("profile.json.tmp");
        fs::write(&tmp, serde_json::to_vec_pretty(p).map_err(|e| err(&e.to_string()))?)?;
        fs::rename(tmp, d.join("profile.json"))
    }
    pub fn load(&self, game: &str, id: &str) -> io::Result<Profile> {
        serde_json::from_slice(&fs::read(self.dir(game, id)?.join("profile.json"))?).map_err(|e| err(&e.to_string()))
    }
    pub fn list(&self, game: Option<&str>) -> Vec<Profile> {
        let base = self.root.join("profiles");
        let games: Vec<String> = match game {
            Some(g) => vec![g.to_string()],
            None => fs::read_dir(&base).map(|r| r.flatten().map(|e| e.file_name().to_string_lossy().to_string()).collect()).unwrap_or_default(),
        };
        let mut out = Vec::new();
        for g in games {
            if let Ok(rd) = fs::read_dir(base.join(&g)) {
                for e in rd.flatten() {
                    if let Ok(p) = self.load(&g, &e.file_name().to_string_lossy()) { out.push(p); }
                }
            }
        }
        out.sort_by(|a, b| a.name.cmp(&b.name));
        out
    }
    pub fn delete(&self, game: &str, id: &str) -> io::Result<()> { fs::remove_dir_all(self.dir(game, id)?) }

    /// Records a mod file that was placed in the profile's mods folder (replaces an older version of the same mod).
    pub fn add_mod(&self, game: &str, id: &str, m: ProfileMod) -> io::Result<Profile> {
        if m.file.contains("..") || m.file.contains('/') || m.file.contains('\\') || m.file.is_empty() { return Err(err("invalid file name")); }
        let mut p = self.load(game, id)?;
        if let Some(old) = p.mods.iter().find(|x| x.slug == m.slug && x.file != m.file) { let _ = fs::remove_file(self.mods_dir(game, id)?.join(&old.file)); }
        p.mods.retain(|x| x.slug != m.slug);
        p.mods.push(m);
        self.save(&p)?;
        Ok(p)
    }
    pub fn remove_mod(&self, game: &str, id: &str, slug: &str) -> io::Result<Profile> {
        let mut p = self.load(game, id)?;
        if let Some(m) = p.mods.iter().find(|x| x.slug == slug) { let _ = fs::remove_file(self.mods_dir(game, id)?.join(&m.file)); }
        p.mods.retain(|x| x.slug != slug);
        self.save(&p)?;
        Ok(p)
    }

    /// Makes the game folder match the profile: files this app placed earlier (listed in `.modplatform-active.json`) are removed, then the profile's mods are copied in.
    /// Files the user put there themselves are never touched.
    pub fn activate(&self, game: &str, id: &str, mod_dir: &Path) -> io::Result<usize> {
        let p = self.load(game, id)?;
        let target = mod_dir.join("modplatform");
        let marker = target.join(".modplatform-active.json");
        if let Ok(prev) = fs::read(&marker) {
            if let Ok(old) = serde_json::from_slice::<Vec<String>>(&prev) { for f in old { let _ = fs::remove_file(target.join(f)); } }
        }
        fs::create_dir_all(&target)?;
        let src = self.mods_dir(game, id)?;
        let mut placed = Vec::new();
        for m in &p.mods {
            fs::copy(src.join(&m.file), target.join(&m.file))?;
            placed.push(m.file.clone());
        }
        fs::write(&marker, serde_json::to_vec(&placed).map_err(|e| err(&e.to_string()))?)?;
        Ok(placed.len())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn store(name: &str) -> Store {
        let p = std::env::temp_dir().join(format!("mp-prof-{}-{}", name, std::process::id()));
        let _ = fs::remove_dir_all(&p);
        Store::new(p)
    }
    #[test]
    fn create_list_delete_and_reject_traversal() {
        let s = store("a");
        let p = s.create("peak", "Co-op Night", "BepInEx").unwrap();
        assert_eq!(p.id, "co-op-night");
        assert!(s.create("peak", "co op night", "BepInEx").is_err());
        assert_eq!(s.list(None).len(), 1);
        assert!(s.create("../x", "n", "BepInEx").is_err());
        assert!(s.load("peak", "../../etc").is_err());
        s.delete("peak", "co-op-night").unwrap();
        assert!(s.list(None).is_empty());
    }
    #[test]
    fn activation_is_isolated_and_keeps_user_files() {
        let s = store("b");
        s.create("peak", "One", "BepInEx").unwrap();
        s.create("peak", "Two", "BepInEx").unwrap();
        fs::write(s.mods_dir("peak", "one").unwrap().join("a.dll"), b"a").unwrap();
        fs::write(s.mods_dir("peak", "two").unwrap().join("b.dll"), b"b").unwrap();
        s.add_mod("peak", "one", ProfileMod { slug: "a".into(), version: "1".into(), file: "a.dll".into(), sha256: "x".into() }).unwrap();
        s.add_mod("peak", "two", ProfileMod { slug: "b".into(), version: "1".into(), file: "b.dll".into(), sha256: "y".into() }).unwrap();
        let game = std::env::temp_dir().join(format!("mp-prof-game-{}", std::process::id()));
        let _ = fs::remove_dir_all(&game);
        fs::create_dir_all(&game).unwrap();
        fs::write(game.join("mine.dll"), b"user").unwrap();
        assert_eq!(s.activate("peak", "one", &game).unwrap(), 1);
        assert!(game.join("modplatform/a.dll").exists());
        s.activate("peak", "two", &game).unwrap();
        assert!(!game.join("modplatform/a.dll").exists() && game.join("modplatform/b.dll").exists());
        assert!(game.join("mine.dll").exists());
        assert!(s.add_mod("peak", "one", ProfileMod { slug: "z".into(), version: "1".into(), file: "../z.dll".into(), sha256: "".into() }).is_err());
    }
}
