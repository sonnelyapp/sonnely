fn main() {
    // 웹 화면(설정)에서 부를 수 있는 앱 명령. capabilities/remote.json 에서 허락해요
    let manifest = tauri_build::AppManifest::new().commands(&[
        "check_update",
        "install_update",
        "get_close_to_tray",
        "set_close_to_tray",
        "set_tray_locale",
        "get_discord_presence",
        "set_discord_presence",
        "update_discord_presence",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest)).expect("tauri-build")
}
