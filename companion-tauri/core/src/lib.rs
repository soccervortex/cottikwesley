//! Core of the ModPlatform companion: game detection (Steam, Epic) and isolated mod profiles.
//! Kept free of UI crates so it builds and tests anywhere (`cargo test -p mp-core`).
pub mod games;
pub mod profiles;
