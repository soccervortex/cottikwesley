mod activity;
mod api;
mod app;
mod art;
mod autostart;
mod discovery;
mod downloads;
mod icons;
mod images;
mod installer;
mod markdown;
mod models;
mod persistence;
mod screens;
mod theme;
mod widgets;

use app::CompanionApp;
use eframe::egui;
use installer::InstallRequest;
use models::Config;

/// Headless mode for cron/automation: installs everything currently queued, then exits.
fn run_once(config: &Config) -> bool {
    if config.token.is_empty() {
        eprintln!("No device token. Start the companion once and follow the setup prompt.");
        return false;
    }
    let items = match api::fetch_queue(config) {
        Ok(q) => q.items,
        Err(api::ApiError::Unauthorized) => {
            eprintln!("Device token is invalid or revoked.");
            return false;
        }
        Err(e) => {
            eprintln!("{e}");
            return true;
        }
    };
    for item in items {
        let version = item.version;
        let file_name = version
            .as_ref()
            .and_then(|v| v.file_name.clone())
            .unwrap_or_else(|| format!("{}.mod", item.mod_.slug));
        let sha256 = version.as_ref().and_then(|v| v.sha256.clone());
        let direct_ok = version.as_ref().map(|v| v.direct_file).unwrap_or(false);
        let Some(url) = item.download_url.clone() else {
            api::ack_queue_item(config, item.id, "failed", "no download URL");
            continue;
        };
        if !direct_ok {
            api::ack_queue_item(config, item.id, "failed", "mod has no direct file");
            continue;
        }
        let result = installer::install(
            config,
            &InstallRequest {
                game_name: &item.mod_.game,
                game_slug: &item.mod_.game_slug,
                file_name: &file_name,
                sha256: sha256.as_deref(),
                download_url: &url,
            },
            |_| {},
        );
        match result {
            Ok(done) => {
                println!(
                    "Installed {} -> {} ({})",
                    item.mod_.name,
                    done.path.display(),
                    if done.verified {
                        "SHA-256 verified"
                    } else {
                        "no checksum compared"
                    }
                );
                api::ack_queue_item(config, item.id, "done", "");
            }
            Err(e) => {
                eprintln!("Could not install {}: {e}", item.mod_.name);
                api::ack_queue_item(config, item.id, "failed", &e.to_string());
            }
        }
    }
    true
}

fn main() {
    let config = persistence::load_config();

    if std::env::args().any(|a| a == "--once") {
        if config.token.is_empty() {
            eprintln!("No device token configured.");
            return;
        }
        let _ = run_once(&config);
        return;
    }

    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_inner_size([1240.0, 780.0])
            .with_min_inner_size([960.0, 620.0])
            .with_icon(icons::app_icon())
            .with_app_id("modplatform-companion")
            .with_title("ModPlatform Companion"),
        ..Default::default()
    };
    let result = eframe::run_native(
        "ModPlatform Companion",
        options,
        Box::new(move |cc| Ok(Box::new(CompanionApp::new(cc, config.clone())))),
    );
    if let Err(e) = result {
        eprintln!("The window could not be opened: {e}");
        std::process::exit(1);
    }
}
