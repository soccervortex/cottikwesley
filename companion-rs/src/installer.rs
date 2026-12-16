use crate::api::{self, ApiError};
use crate::discovery::find_game_dir;
use crate::models::{Config, DownloadState};
use sha2::{Digest, Sha256};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug)]
pub enum InstallError {
    GameNotFound { game: String },
    NoDirectFile,
    ChecksumMismatch,
    Api(ApiError),
    Io(String),
}

impl std::fmt::Display for InstallError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            InstallError::GameNotFound { game } => {
                write!(
                    f,
                    "{game} was not found automatically; choose its mod folder on the Games page"
                )
            }
            InstallError::NoDirectFile => {
                write!(
                    f,
                    "This file is hosted by its author and has to be downloaded by hand"
                )
            }
            InstallError::ChecksumMismatch => {
                write!(f, "SHA-256 checksum mismatch; file was rejected")
            }
            InstallError::Api(e) => write!(f, "{e}"),
            InstallError::Io(e) => write!(f, "{e}"),
        }
    }
}

fn sanitize_filename(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .filter(|c| !c.is_control())
        .filter(|c| !matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|'))
        .collect();
    let cleaned = cleaned.trim().trim_start_matches('.').to_string();
    if cleaned.is_empty() {
        "mod-file.bin".into()
    } else {
        cleaned
    }
}

pub struct InstallRequest<'a> {
    pub game_name: &'a str,
    pub game_slug: &'a str,
    pub file_name: &'a str,
    pub sha256: Option<&'a str>,
    pub download_url: &'a str,
}

#[derive(Debug)]
pub struct Installed {
    pub path: PathBuf,
    /// True only when the file was compared with a published SHA-256.
    pub verified: bool,
}

/// Returns whether a checksum was actually compared.
fn verify(bytes: &[u8], expected: Option<&str>, enabled: bool) -> Result<bool, InstallError> {
    match expected.filter(|e| enabled && !e.is_empty()) {
        Some(e) if format!("{:x}", Sha256::digest(bytes)) == e.to_lowercase() => Ok(true),
        Some(_) => Err(InstallError::ChecksumMismatch),
        None => Ok(false),
    }
}

/// Writes next to the target first, then renames, so a half written mod never appears.
fn write_atomic(dir: &Path, file_name: &str, bytes: &[u8]) -> Result<PathBuf, InstallError> {
    let io = |e: std::io::Error| InstallError::Io(e.to_string());
    fs::create_dir_all(dir).map_err(io)?;
    let name = sanitize_filename(file_name);
    let target = dir.join(&name);
    let tmp = dir.join(format!("{name}.part"));
    let result = fs::write(&tmp, bytes).and_then(|_| fs::rename(&tmp, &target));
    if result.is_err() {
        let _ = fs::remove_file(&tmp);
    }
    result.map_err(io)?;
    Ok(target)
}

/// Downloads, verifies, and atomically installs a mod file, reporting each stage.
/// Never writes outside the resolved per-game mod directory and never executes the file.
pub fn install(
    config: &Config,
    req: &InstallRequest,
    mut on_stage: impl FnMut(DownloadState),
) -> Result<Installed, InstallError> {
    let dir = find_game_dir(config, req.game_slug, req.game_name).ok_or_else(|| {
        InstallError::GameNotFound {
            game: req.game_name.to_string(),
        }
    })?;
    let bytes = api::download_with_progress(config, req.download_url, |downloaded, total| {
        on_stage(DownloadState::Downloading { downloaded, total })
    })
    .map_err(InstallError::Api)?;
    on_stage(DownloadState::Verifying);
    let verified = verify(&bytes, req.sha256, config.verify_files)?;
    on_stage(DownloadState::Installing);
    let path = write_atomic(&dir, req.file_name, &bytes)?;
    Ok(Installed { path, verified })
}

/// Resolves the best direct-file version for a mod slug and installs it.
pub fn install_catalog_mod(
    config: &Config,
    game_name: &str,
    game_slug: &str,
    mod_slug: &str,
    version: Option<&str>,
    on_stage: impl FnMut(DownloadState),
) -> Result<Installed, InstallError> {
    let versions = api::mod_versions(config, mod_slug).map_err(InstallError::Api)?;
    let chosen = match version {
        Some(v) => versions.versions.into_iter().find(|x| x.version == v),
        None => versions.versions.into_iter().find(|x| x.direct_file),
    }
    .filter(|v| v.direct_file)
    .ok_or(InstallError::NoDirectFile)?;
    install(
        config,
        &InstallRequest {
            game_name,
            game_slug,
            file_name: &chosen.file_name,
            sha256: chosen.sha256.as_deref(),
            download_url: &chosen.download_url,
        },
        on_stage,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    const HELLO: &str = "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824";

    #[test]
    fn checksum_decides() {
        assert!(verify(b"hello", Some(&HELLO.to_uppercase()), true).unwrap());
        assert!(matches!(
            verify(b"hullo", Some(HELLO), true),
            Err(InstallError::ChecksumMismatch)
        ));
        assert!(!verify(b"hello", None, true).unwrap());
        assert!(!verify(b"hello", Some(""), true).unwrap());
        assert!(!verify(b"hullo", Some(HELLO), false).unwrap());
    }

    #[test]
    fn file_names_cannot_leave_the_mod_folder() {
        assert_eq!(sanitize_filename("../../.bashrc"), "bashrc");
        assert_eq!(sanitize_filename("..\\evil.dll"), "evil.dll");
        assert_eq!(sanitize_filename("..."), "mod-file.bin");
        assert_eq!(sanitize_filename("sodium+mc1.21.jar"), "sodium+mc1.21.jar");
    }

    #[test]
    fn write_is_atomic_and_leaves_no_part_file() {
        let dir = std::env::temp_dir().join(format!("mp-test-{}", std::process::id()));
        let path = write_atomic(&dir, "a.jar", b"one").unwrap();
        write_atomic(&dir, "a.jar", b"two").unwrap();
        assert_eq!(fs::read(&path).unwrap(), b"two");
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 1);
        fs::remove_dir_all(&dir).unwrap();
    }
}
