//! Loads catalog art on worker threads and keeps it as textures. The UI asks for an
//! image every frame and draws its own placeholder until the texture is there.
use crate::api;
use eframe::egui::{self, ColorImage, TextureHandle, TextureOptions};
use std::collections::HashMap;
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::{Arc, Mutex};
use std::time::Instant;

const WORKERS: usize = 6;
const MAX_TEXTURES: usize = 260;

enum Slot {
    Loading,
    Ready {
        texture: TextureHandle,
        since: Instant,
        used: Instant,
    },
    Failed,
}

struct Job {
    key: String,
    address: String,
    max: u32,
}

pub struct Images {
    slots: HashMap<String, Slot>,
    jobs: Sender<Job>,
    done: Receiver<(String, Option<ColorImage>)>,
    pub server: String,
}

impl Images {
    pub fn new(ctx: &egui::Context, server: &str) -> Self {
        let (jobs, job_rx) = mpsc::channel::<Job>();
        let (done_tx, done) = mpsc::channel();
        let job_rx = Arc::new(Mutex::new(job_rx));
        for _ in 0..WORKERS {
            let (rx, tx, ctx) = (job_rx.clone(), done_tx.clone(), ctx.clone());
            std::thread::spawn(move || loop {
                let job = match rx.lock().map(|r| r.recv()) {
                    Ok(Ok(job)) => job,
                    _ => return,
                };
                let image = api::fetch_image(&job.address).and_then(|b| decode(&b, job.max));
                if tx.send((job.key, image)).is_err() {
                    return;
                }
                ctx.request_repaint();
            });
        }
        Self {
            slots: HashMap::new(),
            jobs,
            done,
            server: server.to_string(),
        }
    }

    /// Takes finished images over. Call once per frame.
    pub fn poll(&mut self, ctx: &egui::Context) {
        while let Ok((key, image)) = self.done.try_recv() {
            let slot = match image {
                Some(img) => Slot::Ready {
                    texture: ctx.load_texture(&key, img, TextureOptions::LINEAR),
                    since: Instant::now(),
                    used: Instant::now(),
                },
                None => Slot::Failed,
            };
            self.slots.insert(key, slot);
        }
        let ready = |s: &Slot| match s {
            Slot::Ready { used, .. } => Some(*used),
            _ => None,
        };
        while self.slots.values().filter_map(ready).count() > MAX_TEXTURES {
            let oldest = self
                .slots
                .iter()
                .filter_map(|(k, s)| ready(s).map(|u| (u, k.clone())))
                .min();
            match oldest {
                Some((_, key)) => self.slots.remove(&key),
                None => break,
            };
        }
    }

    /// The texture and its fade-in (0 to 1), or None while loading or when it failed.
    /// `max` is the longest side to keep, in pixels.
    pub fn get(&mut self, path: Option<&str>, max: u32) -> Option<(TextureHandle, f32)> {
        let path = path.filter(|p| !p.is_empty())?;
        let key = format!("{max}:{path}");
        match self.slots.get_mut(&key) {
            Some(Slot::Ready {
                texture,
                since,
                used,
            }) => {
                *used = Instant::now();
                Some((texture.clone(), since.elapsed().as_secs_f32() / 0.25))
            }
            Some(_) => None,
            None => {
                let _ = self.jobs.send(Job {
                    key: key.clone(),
                    address: api::absolute(&self.server, path),
                    max,
                });
                self.slots.insert(key, Slot::Loading);
                None
            }
        }
    }
}

fn decode(bytes: &[u8], max: u32) -> Option<ColorImage> {
    let mut reader = image::ImageReader::new(std::io::Cursor::new(bytes))
        .with_guessed_format()
        .ok()?;
    let mut limits = image::Limits::default();
    limits.max_image_width = Some(8192);
    limits.max_image_height = Some(8192);
    limits.max_alloc = Some(256 * 1024 * 1024);
    reader.limits(limits);
    let mut img = reader.decode().ok()?;
    if img.width().max(img.height()) > max {
        img = img.resize(max, max, image::imageops::FilterType::CatmullRom);
    }
    let rgba = img.to_rgba8();
    Some(ColorImage::from_rgba_unmultiplied(
        [rgba.width() as usize, rgba.height() as usize],
        rgba.as_raw(),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decode_shrinks_and_rejects_garbage() {
        let img = image::RgbaImage::from_pixel(400, 100, image::Rgba([9, 8, 7, 255]));
        let mut png = std::io::Cursor::new(Vec::new());
        img.write_to(&mut png, image::ImageFormat::Png).unwrap();
        assert_eq!(decode(png.get_ref(), 100).unwrap().size, [100, 25]);
        assert!(decode(b"not an image", 100).is_none());
    }
}
