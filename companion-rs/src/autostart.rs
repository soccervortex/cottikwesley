//! Registers or removes the companion from the OS's own "launch at login" mechanism.
//! Linux: a .desktop file under `~/.config/autostart`. Windows: the user's Run registry key.
//! Both are read by the OS itself, not by this app, so they survive it being closed or reinstalled.

#[cfg(target_os = "linux")]
mod imp {
    use std::fs;
    use std::io;
    use std::path::PathBuf;

    fn entry_path() -> Option<PathBuf> {
        dirs::config_dir().map(|d| d.join("autostart").join("modplatform-companion.desktop"))
    }

    pub fn is_enabled() -> bool {
        entry_path().is_some_and(|p| p.exists())
    }

    pub fn set_enabled(enabled: bool) -> io::Result<()> {
        let Some(path) = entry_path() else {
            return Err(io::Error::other("no config directory"));
        };
        if !enabled {
            let _ = fs::remove_file(&path);
            return Ok(());
        }
        let exe = std::env::current_exe()?;
        let exe = exe.to_string_lossy();
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        fs::write(
            &path,
            format!(
                "[Desktop Entry]\nType=Application\nName=ModPlatform Companion\nExec=\"{exe}\"\nX-GNOME-Autostart-enabled=true\nNoDisplay=false\nTerminal=false\n"
            ),
        )
    }
}

#[cfg(target_os = "windows")]
mod imp {
    use std::io;
    use std::process::Command;

    const KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
    const NAME: &str = "ModPlatformCompanion";

    pub fn is_enabled() -> bool {
        Command::new("reg")
            .args(["query", KEY, "/v", NAME])
            .output()
            .is_ok_and(|o| o.status.success())
    }

    pub fn set_enabled(enabled: bool) -> io::Result<()> {
        if !enabled {
            let _ = Command::new("reg")
                .args(["delete", KEY, "/v", NAME, "/f"])
                .output();
            return Ok(());
        }
        let exe = std::env::current_exe()?;
        let value = format!("\"{}\"", exe.to_string_lossy());
        let status = Command::new("reg")
            .args(["add", KEY, "/v", NAME, "/t", "REG_SZ", "/d", &value, "/f"])
            .status()?;
        if status.success() {
            Ok(())
        } else {
            Err(io::Error::other("reg.exe failed"))
        }
    }
}

#[cfg(not(any(target_os = "linux", target_os = "windows")))]
mod imp {
    use std::io;
    pub fn is_enabled() -> bool {
        false
    }
    pub fn set_enabled(_enabled: bool) -> io::Result<()> {
        Err(io::Error::other("not supported on this platform"))
    }
}

/// True on Linux and Windows, the two platforms the companion ships for.
pub fn supported() -> bool {
    cfg!(any(target_os = "linux", target_os = "windows"))
}

pub fn is_enabled() -> bool {
    imp::is_enabled()
}

/// Reflects `enabled` in the OS's own autostart mechanism. Call whenever the setting changes,
/// not just at startup, so the OS entry never drifts from what Settings shows.
pub fn set_enabled(enabled: bool) -> Result<(), String> {
    imp::set_enabled(enabled).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unsupported_platforms_report_unsupported_not_a_crash() {
        // Exercises the function on whatever platform the test runner is; it must never panic.
        let _ = is_enabled();
    }
}
