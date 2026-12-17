// 트레이 아이콘 (Windows 작업 표시줄 오른쪽 아래, macOS 메뉴 막대)
//
// 설정에서 "창을 닫을 때 트레이로 숨기기"를 켠 때만 창 닫기가 숨기기가 돼요 (prefs.rs, main.rs).
// - 아이콘을 누르면(Windows) 창을 다시 보여 줘요. macOS 는 누르면 메뉴가 떠요.
// - 메뉴: 열기, 재생·일시정지, 이전 곡, 다음 곡, 끄기.
// 재생 버튼은 웹 화면에 sonnely:media 이벤트를 보내요. 웹(player-provider.tsx)이 받아서 처리해요.
// 앱을 완전히 끄는 건 메뉴의 "Sonnely 끄기"예요. Windows 는 받아 둔 업데이트를 이때 설치해요.

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, State};

use crate::update;

/// macOS 메뉴 막대 아이콘 (검은 막대 + 투명 바탕. 다크 모드에서는 macOS 가 알아서 하얗게 바꿔요)
#[cfg(target_os = "macos")]
const TEMPLATE_ICON: &[u8] = include_bytes!("../icons/tray-template.png");

pub struct TrayMenuItems {
    open: MenuItem<tauri::Wry>,
    toggle: MenuItem<tauri::Wry>,
    previous: MenuItem<tauri::Wry>,
    next: MenuItem<tauri::Wry>,
    quit: MenuItem<tauri::Wry>,
}

#[tauri::command]
pub fn set_tray_locale(state: State<'_, TrayMenuItems>, locale: String) -> Result<(), String> {
    let labels = if locale == "ko" {
        ["Sonnely 열기", "재생 / 일시정지", "이전 곡", "다음 곡", "Sonnely 끄기"]
    } else {
        ["Open Sonnely", "Play / Pause", "Previous", "Next", "Quit Sonnely"]
    };

    state.open.set_text(labels[0]).map_err(|error| error.to_string())?;
    state.toggle.set_text(labels[1]).map_err(|error| error.to_string())?;
    state.previous.set_text(labels[2]).map_err(|error| error.to_string())?;
    state.next.set_text(labels[3]).map_err(|error| error.to_string())?;
    state.quit.set_text(labels[4]).map_err(|error| error.to_string())?;
    Ok(())
}

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open Sonnely", true, None::<&str>)?;
    let toggle = MenuItem::with_id(app, "toggle", "Play / Pause", true, None::<&str>)?;
    let previous = MenuItem::with_id(app, "previous", "Previous", true, None::<&str>)?;
    let next = MenuItem::with_id(app, "next", "Next", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit Sonnely", true, None::<&str>)?;
    app.manage(TrayMenuItems {
        open: open.clone(),
        toggle: toggle.clone(),
        previous: previous.clone(),
        next: next.clone(),
        quit: quit_item.clone(),
    });
    let menu = Menu::with_items(
        app,
        &[
            &open,
            &PredefinedMenuItem::separator(app)?,
            &toggle,
            &previous,
            &next,
            &PredefinedMenuItem::separator(app)?,
            &quit_item,
        ],
    )?;

    let builder = TrayIconBuilder::with_id("main")
        .tooltip("Sonnely")
        .menu(&menu)
        // Windows 는 왼쪽 클릭으로 창을 열고 오른쪽 클릭으로 메뉴를 열어요. macOS 메뉴 막대는 누르면 메뉴예요
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => show_main(app),
            "toggle" => media(app, "toggle"),
            "previous" => media(app, "previous"),
            "next" => media(app, "next"),
            "quit" => quit_app(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                if !cfg!(target_os = "macos") {
                    show_main(tray.app_handle());
                }
            }
        });

    #[cfg(target_os = "macos")]
    let builder = builder.icon(tauri::image::Image::from_bytes(TEMPLATE_ICON)?).icon_as_template(true);
    #[cfg(not(target_os = "macos"))]
    let builder = match app.default_window_icon() {
        Some(icon) => builder.icon(icon.clone()),
        None => builder,
    };

    builder.build(app)?;
    Ok(())
}

/// 숨긴 창을 다시 보여 주고 앞으로 가져와요
pub fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

/// 웹 플레이어에 재생 명령을 보내요 (toggle, next, previous)
fn media(app: &AppHandle, action: &str) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.eval(format!(
            "window.dispatchEvent(new CustomEvent(\"sonnely:media\", {{ detail: {} }}))",
            crate::js_string(action)
        ));
    }
}

/// 앱을 완전히 꺼요. Windows 는 받아 둔 업데이트가 있으면 설치하면서 끝나요
/// (트레이 메뉴 "Sonnely 끄기"와, 트레이 숨기기가 꺼진 채로 창을 닫을 때)
pub fn quit_app(app: &AppHandle) {
    if cfg!(windows) {
        update::install_pending(app);
    }
    app.exit(0);
}
