use crate::models::{
    CatalogVersions, Config, GamesResponse, ModDetail, QueueResponse, SearchResponse,
};
use reqwest::blocking::{Client, RequestBuilder, Response};
use reqwest::{StatusCode, Url};
use std::io::Read;
use std::sync::OnceLock;
use std::time::Duration;

#[derive(Debug)]
pub enum ApiError {
    Unauthorized,
    Network(String),
    Server(String),
}

impl std::fmt::Display for ApiError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ApiError::Unauthorized => write!(f, "Device token is invalid or revoked"),
            ApiError::Network(e) => write!(f, "Server unavailable: {e}"),
            ApiError::Server(e) => write!(f, "{e}"),
        }
    }
}

/// One pooled client for the whole process. The timeout applies to each read,
/// so a large but steadily moving download is never cut off.
fn client() -> &'static Client {
    static CLIENT: OnceLock<Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        Client::builder()
            .connect_timeout(Duration::from_secs(10))
            .timeout(Duration::from_secs(30))
            .user_agent(concat!("ModPlatform-Companion/", env!("CARGO_PKG_VERSION")))
            .build()
            .unwrap_or_else(|_| Client::new())
    })
}

/// GET that carries the device token only when the address is the configured server.
fn get(config: &Config, target: &str) -> RequestBuilder {
    let req = client().get(target);
    if !config.token.is_empty() && same_origin(&config.server, target) {
        req.bearer_auth(&config.token)
    } else {
        req
    }
}

pub fn same_origin(server: &str, target: &str) -> bool {
    match (Url::parse(server), Url::parse(target)) {
        (Ok(a), Ok(b)) => a.origin() == b.origin(),
        _ => false,
    }
}

/// Turns a server relative path into a full address. Absolute addresses pass through.
pub fn absolute(server: &str, path: &str) -> String {
    if path.starts_with("https://") || path.starts_with("http://") {
        path.to_string()
    } else {
        url(server, path)
    }
}

/// Plain words for transport errors. The address is left out on purpose.
fn network(e: reqwest::Error) -> ApiError {
    ApiError::Network(if e.is_timeout() {
        "it took too long to answer".into()
    } else if e.is_connect() {
        "could not connect, check your internet connection".into()
    } else {
        e.without_url().to_string()
    })
}

fn check(resp: Response) -> Result<Response, ApiError> {
    let status = resp.status();
    if status.is_success() {
        return Ok(resp);
    }
    Err(match status {
        StatusCode::UNAUTHORIZED => ApiError::Unauthorized,
        StatusCode::PAYMENT_REQUIRED => {
            ApiError::Server("This mod is part of ModPlatform Plus".into())
        }
        StatusCode::NOT_FOUND => ApiError::Server("Not found on the server".into()),
        StatusCode::TOO_MANY_REQUESTS => {
            ApiError::Server("Too many requests, try again in a minute".into())
        }
        _ => ApiError::Server(format!("The server answered with {status}")),
    })
}

fn url(server: &str, path: &str) -> String {
    format!("{}{}", server.trim_end_matches('/'), path)
}

pub fn urlencode(input: &str) -> String {
    input
        .bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                (b as char).to_string()
            }
            _ => format!("%{b:02X}"),
        })
        .collect()
}

pub fn health(server: &str) -> Result<(), ApiError> {
    client()
        .get(url(server, "/api/v1/health"))
        .send()
        .map_err(network)
        .and_then(check)
        .map(|_| ())
}

pub const PAGE_SIZE: usize = 24;

#[derive(Default, Clone, PartialEq, Debug)]
pub struct SearchParams {
    pub query: String,
    pub game: String,
    pub loader: String,
    pub category: String,
    pub sort: String,
}

pub fn search_path(p: &SearchParams, page: usize) -> String {
    let mut path = format!(
        "/api/v1/search?q={}&limit={PAGE_SIZE}&page={page}",
        urlencode(p.query.trim())
    );
    for (key, value) in [
        ("game", &p.game),
        ("loader", &p.loader),
        ("category", &p.category),
        ("sort", &p.sort),
    ] {
        if !value.is_empty() {
            path.push_str(&format!("&{key}={}", urlencode(value)));
        }
    }
    path
}

pub fn search(
    config: &Config,
    params: &SearchParams,
    page: usize,
) -> Result<SearchResponse, ApiError> {
    let path = search_path(params, page);
    let resp = client()
        .get(url(&config.server, &path))
        .send()
        .map_err(network)
        .and_then(check)?;
    resp.json::<SearchResponse>()
        .map_err(|e| ApiError::Server(format!("Invalid search response: {e}")))
}

pub fn mod_detail(config: &Config, slug: &str) -> Result<ModDetail, ApiError> {
    let path = format!("/api/v1/mods/{}", urlencode(slug));
    get(config, &url(&config.server, &path))
        .send()
        .map_err(network)
        .and_then(check)?
        .json::<ModDetail>()
        .map_err(|e| ApiError::Server(format!("Invalid mod response: {e}")))
}

pub fn mod_versions(config: &Config, slug: &str) -> Result<CatalogVersions, ApiError> {
    let path = format!("/api/v1/mods/{}/versions", urlencode(slug));
    get(config, &url(&config.server, &path))
        .send()
        .map_err(network)
        .and_then(check)?
        .json::<CatalogVersions>()
        .map_err(|e| ApiError::Server(format!("Invalid versions response: {e}")))
}

pub fn games(config: &Config) -> Result<GamesResponse, ApiError> {
    client()
        .get(url(&config.server, "/api/v1/games"))
        .send()
        .map_err(network)
        .and_then(check)?
        .json::<GamesResponse>()
        .map_err(|e| ApiError::Server(format!("Invalid games response: {e}")))
}

pub fn fetch_queue(config: &Config) -> Result<QueueResponse, ApiError> {
    if config.token.is_empty() {
        return Err(ApiError::Server(
            "Connect a device token in Settings first".into(),
        ));
    }
    let resp = get(config, &url(&config.server, "/api/v1/sync/queue"))
        .send()
        .map_err(network)
        .and_then(check)?;
    resp.json::<QueueResponse>()
        .map_err(|e| ApiError::Server(format!("Invalid queue response: {e}")))
}

pub fn ack_queue_item(config: &Config, id: i64, status: &str, error: &str) {
    let _ = client()
        .post(url(&config.server, &format!("/api/v1/sync/queue/{id}")))
        .bearer_auth(&config.token)
        .json(&serde_json::json!({ "status": status, "error": error }))
        .send();
}

/// Downloads a file, streaming progress to `on_progress(downloaded, total)`.
pub fn download_with_progress(
    config: &Config,
    download_url: &str,
    mut on_progress: impl FnMut(u64, u64),
) -> Result<Vec<u8>, ApiError> {
    let mut resp = get(config, &absolute(&config.server, download_url))
        .send()
        .map_err(network)
        .and_then(check)?;
    let total = resp.content_length().unwrap_or(0);
    let mut buf = Vec::with_capacity(total.min(64 * 1024 * 1024) as usize);
    let mut chunk = [0u8; 64 * 1024];
    let mut downloaded: u64 = 0;
    loop {
        let n = resp
            .read(&mut chunk)
            .map_err(|_| ApiError::Network("the connection dropped".into()))?;
        if n == 0 {
            break;
        }
        buf.extend_from_slice(&chunk[..n]);
        downloaded += n as u64;
        on_progress(downloaded, total);
    }
    if total > 0 && downloaded != total {
        return Err(ApiError::Network("the download stopped early".into()));
    }
    Ok(buf)
}

/// Fetches a catalog image. Never sends the device token.
pub fn fetch_image(address: &str) -> Option<Vec<u8>> {
    const MAX: u64 = 12 * 1024 * 1024;
    let resp = client().get(address).send().ok()?.error_for_status().ok()?;
    let mut buf = Vec::new();
    resp.take(MAX + 1).read_to_end(&mut buf).ok()?;
    (buf.len() as u64 <= MAX).then_some(buf)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn token_stays_on_the_configured_server() {
        let server = "https://modplatform.stratahost.xyz";
        assert!(same_origin(
            server,
            "https://modplatform.stratahost.xyz/api/v1/download"
        ));
        assert!(!same_origin(server, "https://cdn.modrinth.com/x.jar"));
        assert!(!same_origin(server, "http://modplatform.stratahost.xyz/x"));
        assert!(!same_origin(
            server,
            "https://modplatform.stratahost.xyz.evil.test/x"
        ));

        let config = Config {
            token: "mpd_secret".into(),
            ..Config::default()
        };
        let auth = |t: &str| {
            get(&config, t)
                .build()
                .unwrap()
                .headers()
                .contains_key("authorization")
        };
        assert!(auth("https://modplatform.stratahost.xyz/api/v1/sync/queue"));
        assert!(!auth("https://cdn.modrinth.com/x.jar"));
    }

    #[test]
    fn search_path_encodes_and_skips_empty_filters() {
        let p = SearchParams {
            query: " fast leaves & co ".into(),
            game: "minecraft".into(),
            ..Default::default()
        };
        assert_eq!(
            search_path(&p, 2),
            "/api/v1/search?q=fast%20leaves%20%26%20co&limit=24&page=2&game=minecraft"
        );
    }
}
