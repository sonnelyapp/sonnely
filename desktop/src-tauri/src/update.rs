// 자동 업데이트 (tauri-plugin-updater)
//
// 앱을 켜고 조금 뒤에 sonnely-releases 의 latest.json 을 확인해요. 새 버전이 있으면 뒤에서 받아 두고:
// - macOS: 앱 파일을 바로 바꿔 둬요. 다음에 켤 때 새 버전이 열려요.
// - Windows: 창을 닫을 때 조용히 설치해요 (켜 있는 동안에는 파일을 바꿀 수 없어서). 다음에 켜면 새 버전이에요.
// 받은 뒤에는 웹 화면에 작은 알림을 띄워요 (bridge.js 의 __sonnelyNotice).
//
// 업데이트 파일은 Tauri 서명 키로 서명돼요. 공개 키는 tauri.conf.json, 비밀 키는 GitHub Secrets 에만 있어요.
// 화면에 보이는 웹(app.sonnely.app)은 배포하면 바로 바뀌어서, 이 업데이트는 desktop/ 을 고쳤을 때만 필요해요.

use std::sync::Mutex;
use std::time::Duration;

use tauri::{AppHandle, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

/// 켜자마자 확인하면 첫 화면을 그리는 데 방해돼서 조금 기다려요
const CHECK_DELAY: Duration = Duration::from_secs(8);

/// Windows: 받아 두고 창을 닫을 때 설치할 업데이트
#[derive(Default)]
pub struct Pending(Mutex<Option<(Update, Vec<u8>)>>);

pub fn start(app: &AppHandle) {
    // 개발용 빌드(`npm run dev`)에서는 확인하지 않아요
    if cfg!(debug_assertions) {
        return;
    }
    app.manage(Pending::default());
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let _ = tauri::async_runtime::spawn_blocking(|| std::thread::sleep(CHECK_DELAY)).await;
        if let Err(error) = check(&app).await {
            // 인터넷이 끊겼거나 latest.json 이 아직 없을 때예요. 다음에 켤 때 다시 확인해요
            eprintln!("업데이트 확인 실패: {error}");
        }
    });
}

async fn check(app: &AppHandle) -> tauri_plugin_updater::Result<()> {
    let Some(update) = app.updater()?.check().await? else {
        return Ok(());
    };
    let version = update.version.clone();

    #[cfg(target_os = "macos")]
    {
        update.download_and_install(|_, _| {}, || {}).await?;
        notice(app, &format!("새 버전 {version}을 받았어요. 다음에 켤 때 바뀌어요."));
    }

    #[cfg(not(target_os = "macos"))]
    {
        let bytes = update.download(|_, _| {}, || {}).await?;
        if let Some(pending) = app.try_state::<Pending>() {
            *pending.0.lock().unwrap() = Some((update, bytes));
        }
        notice(app, &format!("새 버전 {version}을 받았어요. 창을 닫으면 설치돼요."));
    }

    Ok(())
}

/// Windows: 창을 닫을 때 받아 둔 업데이트가 있으면 설치하고 끝내요 (설치 후 앱을 다시 켜지 않아요)
pub fn install_on_close(app: &AppHandle) {
    let Some(pending) = app.try_state::<Pending>() else { return };
    let Some((update, bytes)) = pending.0.lock().unwrap().take() else { return };
    // 성공하면 설치 프로그램을 띄우고 이 프로세스를 끝내요. 실패하면 그냥 닫혀요
    if let Err(error) = update.restart_after_install(false).install(bytes) {
        eprintln!("업데이트 설치 실패: {error}");
    }
}

fn notice(app: &AppHandle, text: &str) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.eval(format!("window.__sonnelyNotice && window.__sonnelyNotice({})", crate::js_string(text)));
    }
}
