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
pub struct CloseToTray {
    enabled: Mutex<bool>,
    /// Serializes writes so overlapping changes are saved in the order they run.
    saving: Mutex<()>,
}

impl CloseToTray {
    fn load(app: &AppHandle) -> Self {
        let enabled = app
            .path()
            .app_config_dir()
            .ok()
            .and_then(|dir| std::fs::read_to_string(dir.join(CLOSE_TO_TRAY_FILE)).ok())
            .map(|text| matches!(text.trim(), "1" | "true"))
            .unwrap_or(false);
        Self {
            enabled: Mutex::new(enabled),
            saving: Mutex::new(()),
        }
    }
}

/// Saves the setting before changing the value used when the window closes.
/// If saving fails, the value in memory stays as it was, matching the switch that the settings screen restores.
fn save_close_to_tray(
    enabled: bool,
    save: impl FnOnce() -> Result<(), String>,
    apply: impl FnOnce(bool),
) -> Result<(), String> {
    save()?;
    apply(enabled);
    Ok(())
}

/// 켤 때 한 번 불러 두어요
pub fn init(app: &AppHandle) {
    app.manage(CloseToTray::load(app));
}

/// 창을 닫을 때 트레이로 숨길지 (동기). 아직 못 읽었으면 끔(완전 종료)
pub fn close_to_tray(app: &AppHandle) -> bool {
    app.try_state::<CloseToTray>()
        .map(|state| *state.enabled.lock().unwrap_or_else(|poisoned| poisoned.into_inner()))
        .unwrap_or(false)
}

#[tauri::command]
pub fn get_close_to_tray(state: State<'_, CloseToTray>) -> bool {
    *state.enabled.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

#[tauri::command]
pub fn set_close_to_tray(app: AppHandle, state: State<'_, CloseToTray>, enabled: bool) -> Result<(), String> {
    let _saving = state.saving.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    save_close_to_tray(
        enabled,
        || {
            let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
            std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
            let text = if enabled { "1" } else { "0" };
            std::fs::write(dir.join(CLOSE_TO_TRAY_FILE), text).map_err(|e| e.to_string())
        },
        |value| *state.enabled.lock().unwrap_or_else(|poisoned| poisoned.into_inner()) = value,
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;

    #[test]
    fn failed_save_keeps_the_previous_close_behavior() {
        let applied = Cell::new(false);
        let result = save_close_to_tray(true, || Err("permission denied".into()), |value| applied.set(value));
        assert!(result.is_err());
        assert!(!applied.get());
    }

    #[test]
    fn successful_save_applies_the_new_close_behavior() {
        let applied = Cell::new(false);
        let result = save_close_to_tray(true, || Ok(()), |value| applied.set(value));
        assert!(result.is_ok());
        assert!(applied.get());
    }
}
