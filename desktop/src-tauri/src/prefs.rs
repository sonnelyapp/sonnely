// 컴퓨터 앱 설정 (앱 설정 폴더에 저장)
//
// 창을 닫을 때 트레이로 숨길지 말지. 기본은 끄기(창을 닫으면 앱도 끝나요).
// 설정 화면 스위치가 get_close_to_tray / set_close_to_tray 로 읽고 바꿔요.
// 창 닫기 처리는 동기라서, 켤 때 파일을 읽어 메모리에 두고 닫을 때 그걸 봐요.

use std::sync::Mutex;

use tauri::{AppHandle, Manager, State};

/// 설정 파일 이름 (앱 설정 폴더 안)
const CLOSE_TO_TRAY_FILE: &str = "close-to-tray";

/// 창을 닫을 때 트레이로 숨길지 (기본 false = 완전히 끔)
pub struct CloseToTray(Mutex<bool>);

impl CloseToTray {
    fn load(app: &AppHandle) -> Self {
        let enabled = app
            .path()
            .app_config_dir()
            .ok()
            .and_then(|dir| std::fs::read_to_string(dir.join(CLOSE_TO_TRAY_FILE)).ok())
            .map(|text| matches!(text.trim(), "1" | "true"))
            .unwrap_or(false);
        Self(Mutex::new(enabled))
    }
}

/// 켤 때 한 번 불러 두어요
pub fn init(app: &AppHandle) {
    app.manage(CloseToTray::load(app));
}

/// 창을 닫을 때 트레이로 숨길지 (동기). 아직 못 읽었으면 끔(완전 종료)
pub fn close_to_tray(app: &AppHandle) -> bool {
    app.try_state::<CloseToTray>()
        .map(|state| *state.0.lock().unwrap())
        .unwrap_or(false)
}

#[tauri::command]
pub fn get_close_to_tray(state: State<'_, CloseToTray>) -> bool {
    *state.0.lock().unwrap()
}

#[tauri::command]
pub fn set_close_to_tray(app: AppHandle, state: State<'_, CloseToTray>, enabled: bool) -> Result<(), String> {
    *state.0.lock().unwrap() = enabled;
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let text = if enabled { "1" } else { "0" };
    std::fs::write(dir.join(CLOSE_TO_TRAY_FILE), text).map_err(|e| e.to_string())?;
    Ok(())
}
