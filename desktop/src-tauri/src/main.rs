// Sonnely 컴퓨터 앱 (Tauri, Windows·macOS)
//
// 웹 Sonnely 화면을 창 하나에 띄워요. 운영체제에 든 웹 엔진을 써요 (Windows는 WebView2, macOS는 WKWebView).
// Windows의 WebView2는 Edge와 같은 엔진이라 Apple Music 전곡(Widevine DRM)이 따로 서명 없이 재생돼요.
// Apple 개인 키는 앱에 넣지 않아요. 토큰은 서버(/api/apple-music/token)가 만들어요.

// 배포용 빌드는 Windows에서 검은 콘솔 창을 띄우지 않아요
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::utils::config::BackgroundThrottlingPolicy;
use tauri::webview::{Color, NewWindowResponse, PageLoadEvent};
use tauri::{AppHandle, Manager, Theme, Url, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;

mod discord;
mod prefs;
mod tray;
mod update;

/// 띄울 주소. 배포용은 실제 사이트, `npm run dev`(개발용 빌드)는 `pnpm dev`로 켠 웹. SONNELY_URL로 바꿀 수 있어요
const DEFAULT_URL: &str = if cfg!(debug_assertions) { "http://localhost:3000" } else { "https://app.sonnely.app" };

/// Apple ID 로그인 창은 앱 안 팝업으로 열어야 MusicKit이 결과를 받아요
const AUTH_DOMAINS: [&str; 2] = ["apple.com", "icloud.com"];

/// 웹 화면과 앱 사이의 다리 (창 버튼, 창 끌기, data-desktop 표시)
const BRIDGE_JS: &str = include_str!("bridge.js");

/// 창 바탕색 (웹 화면 바탕색과 같아요). 페이지가 뜨기 전 흰 화면이 번쩍이지 않게 해요
const BACKGROUND_LIGHT: Color = Color(0xfa, 0xfb, 0xfc, 0xff);
const BACKGROUND_DARK: Color = Color(0x0b, 0x0b, 0x0b, 0xff);

fn app_url() -> Url {
    std::env::var("SONNELY_URL")
        .ok()
        .and_then(|value| value.parse().ok())
        .unwrap_or_else(|| DEFAULT_URL.parse().expect("DEFAULT_URL"))
}

/// 웹이 쓰는 운영체제 이름 (<html data-desktop> 값. Node의 process.platform 이름을 따라요)
fn platform() -> &'static str {
    match std::env::consts::OS {
        "windows" => "win32",
        "macos" => "darwin",
        other => other,
    }
}

/// 첫 창 크기 (논리 픽셀). 모니터보다 크게 잡히지 않게, 작업 영역의 약 82% 를 넘지 않아요.
fn initial_window_size(app: &AppHandle) -> (f64, f64) {
    const PREFERRED_W: f64 = 1100.0;
    const PREFERRED_H: f64 = 700.0;
    let Ok(Some(monitor)) = app.primary_monitor() else {
        return (PREFERRED_W, PREFERRED_H);
    };
    let scale = monitor.scale_factor().max(1.0);
    let size = monitor.size();
    let avail_w = size.width as f64 / scale;
    let avail_h = size.height as f64 / scale;
    let max_w = (avail_w * 0.82).max(800.0);
    let max_h = (avail_h * 0.82).max(520.0);
    (PREFERRED_W.min(max_w), PREFERRED_H.min(max_h))
}

fn is_auth_url(url: &Url) -> bool {
    url.scheme() == "https"
        && url
            .host_str()
            .is_some_and(|host| AUTH_DOMAINS.iter().any(|domain| host == *domain || host.ends_with(&format!(".{domain}"))))
}

/// 앱에 든 시작 화면 (macOS tauri://localhost, Windows http://tauri.localhost)
fn is_bundled_url(url: &Url) -> bool {
    url.scheme() == "tauri" || url.host_str() == Some("tauri.localhost") || url.scheme() == "about"
}

fn open_external(app: &AppHandle, url: &Url) {
    if matches!(url.scheme(), "http" | "https") {
        let _ = app.opener().open_url(url.as_str(), None::<&str>);
    }
}

fn main() {
    tauri::Builder::default()
        // 두 번 켜면 새 창 대신 원래 창을 앞으로 가져와요 (가장 먼저 등록해야 해요)
        // 트레이에 숨어 있을 때 다시 켜도 숨긴 창이 다시 나와요
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| tray::show_main(app)))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        // 설정의 "업데이트 확인"·"트레이로 숨기기" (update.rs, prefs.rs)
        .invoke_handler(tauri::generate_handler![
            update::check_update,
            update::install_update,
            prefs::get_close_to_tray,
            prefs::set_close_to_tray,
            tray::set_tray_locale,
            discord::get_discord_presence,
            discord::set_discord_presence,
            discord::update_discord_presence,
        ])
        // 기본은 창을 닫으면 앱도 끝나요. 설정에서 켜면 트레이로 숨겨요 (prefs.rs)
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let app = window.app_handle();
                if prefs::close_to_tray(app) {
                    api.prevent_close();
                    let _ = window.hide();
                } else {
                    // 트레이가 있으면 창만 닫혀도 프로세스가 남을 수 있어서, 우리가 끝나요
                    api.prevent_close();
                    tray::quit_app(app);
                }
            }
        })
        .setup(|app| {
            let target = app_url();
            let origin = target.origin();
            let handle = app.handle().clone();

            // 시작 화면(dist/index.html)이 서버에 닿는지 보고 나서 웹으로 넘어가요. 못 닿으면 안내를 보여 줘요
            // version: 설정 화면에 앱 버전을 보여 줘요 (0.4.1부터)
            let config = format!(
                "window.__SONNELY__ = {{ url: {}, platform: {}, version: {} }};\n",
                js_string(target.as_str()),
                js_string(platform()),
                js_string(&app.package_info().version.to_string()),
            );

            let (width, height) = initial_window_size(app.handle());
            let builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Sonnely")
                .inner_size(width, height)
                .min_inner_size(800.0, 520.0)
                .center()
                .visible(false)
                // 창을 내려도 음악·진행 시간이 멈추지 않게 해요
                .background_throttling(BackgroundThrottlingPolicy::Disabled)
                .initialization_script(format!("{config}{BRIDGE_JS}"))
                // 새 창: Apple ID 로그인만 앱 안 팝업, 우리 사이트는 이 창에서, 나머지는 기본 브라우저로
                .on_new_window({
                    let handle = handle.clone();
                    let origin = origin.clone();
                    move |url, _features| {
                        if is_auth_url(&url) {
                            return NewWindowResponse::Allow;
                        }
                        if url.origin() == origin {
                            if let Some(window) = handle.get_webview_window("main") {
                                let _ = window.navigate(url);
                            }
                        } else {
                            open_external(&handle, &url);
                        }
                        NewWindowResponse::Deny
                    }
                })
                // 다른 사이트로 넘어가는 링크는 앱 안이 아니라 브라우저에서 열어요
                .on_navigation({
                    let handle = handle.clone();
                    move |url| {
                        if url.origin() == origin || is_bundled_url(url) {
                            return true;
                        }
                        open_external(&handle, url);
                        false
                    }
                })
                // 첫 화면이 그려지면 창을 보여 줘요
                .on_page_load(|window, payload| {
                    if payload.event() == PageLoadEvent::Finished {
                        let _ = window.show();
                        // 업데이트된 뒤 처음 켰으면 플레이어 화면에 한 번 알려요 (시작 화면은 곧 넘어가서 빼요)
                        if !is_bundled_url(payload.url()) {
                            update::announce_updated(&window);
                        }
                    }
                });

            // 제목 표시줄을 숨기고 웹 헤더를 그 자리에 써요
            #[cfg(target_os = "macos")]
            let builder = builder
                .title_bar_style(tauri::TitleBarStyle::Overlay)
                .hidden_title(true)
                .traffic_light_position(tauri::LogicalPosition::new(18.0, 24.0));
            // Windows는 창 버튼을 bridge.js가 웹 위에 그려요
            #[cfg(not(target_os = "macos"))]
            let builder = builder.decorations(false);

            let window = builder.build()?;
            let background = match window.theme().unwrap_or(Theme::Light) {
                Theme::Dark => BACKGROUND_DARK,
                _ => BACKGROUND_LIGHT,
            };
            let _ = window.set_background_color(Some(background));

            prefs::init(&handle);
            discord::init(&handle);
            tray::create(&handle)?;
            update::remember_version(&handle);
            update::start(&handle);
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Sonnely를 켜지 못했어요")
        .run(|_app, _event| {
            if matches!(
                _event,
                tauri::RunEvent::ExitRequested { .. } | tauri::RunEvent::Exit
            ) {
                discord::shutdown(_app);
            }
            // macOS: 창을 닫은 뒤 Dock 아이콘을 누르면 다시 보여 줘요
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = _event {
                tray::show_main(_app);
            }
        });
}

/// 문자열을 JS 문자열 값으로 (따옴표·역슬래시 이스케이프)
pub(crate) fn js_string(value: &str) -> String {
    let mut out = String::with_capacity(value.len() + 2);
    out.push('"');
    for ch in value.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '<' => out.push_str("\\u003c"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}
