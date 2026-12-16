# Companion release deploy

1. Build on a Windows runner: `cargo build --manifest-path companion-rs/Cargo.toml --release`.
2. Copy `companion-rs/target/release/modplatform-companion.exe` to the web deployment, preferably outside the source tree.
3. Set `MODPLATFORM_COMPANION_BINARY` to the absolute path of that file.
4. Build and start the Next.js app.
5. Test `GET /companion/download` and verify the response filename is `modplatform-companion.exe`.
6. On Windows, create a device token in Library, start the exe, queue a mod and verify its `done`/`failed` status.

The download route returns `404` until a release binary is installed; it does not silently expose the old Node source file anymore.
