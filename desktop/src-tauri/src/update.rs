// 자동 업데이트 (tauri-plugin-updater)
//
// 앱을 켜고 조금 뒤에 sonnely-releases 의 latest.json 을 확인해요. 새 버전이 있으면 뒤에서 받아 두고:
// - macOS: 앱 파일을 바로 바꿔 둬요. 다음에 켤 때 새 버전이 열려요.
// - Windows: 앱을 완전히 끌 때(트레이 메뉴 "Sonnely 끄기", 또는 트레이 숨기기가 꺼진 채로 창 닫기) 조용히 설치해요.
//   트레이로만 숨길 때는 설치하지 않아요. 다음에 완전히 끄거나 다시 켤 때 새 버전이에요.
// 받은 뒤에는 웹 화면에 작은 알림을 띄워요 (bridge.js 의 __sonnelyNotice).
// 설정의 "업데이트 확인" 버튼으로 바로 확인하고, 있으면 바로 설치·다시 켤 수도 있어요 (check_update, install_update).
// 새 버전으로 처음 켜면 "업데이트됐어요" 알림을 한 번 띄워요 (remember_version, announce_updated).
//
// 업데이트 파일은 Tauri 서명 키로 서명돼요. 공개 키는 tauri.conf.json, 비밀 키는 GitHub Secrets 에만 있어요.
// 화면에 보이는 웹(app.sonnely.app)은 배포하면 바로 바뀌어서, 이 업데이트는 desktop/ 을 고쳤을 때만 필요해요.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use tauri::{AppHandle, Manager, Runtime, WebviewWindow};
use tauri_plugin_updater::{Update, UpdaterExt};

/// Update checks and downloads stop after this long, so a stalled connection cannot leave the settings button busy.
const REQUEST_TIMEOUT: Duration = Duration::from_secs(300);

/// True while an update is being installed, so a second request cannot start another installer.
static INSTALLING: AtomicBool = AtomicBool::new(false);

struct InstallGuard;

impl InstallGuard {
    fn acquire() -> Option<Self> {
        INSTALLING
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .ok()
            .map(|_| Self)
    }

    /// Waits until another installation, such as the background one on macOS, has finished.
    async fn acquire_when_free() -> Self {
        loop {
            if let Some(guard) = Self::acquire() {
                return guard;
            }
            let _ = tauri::async_runtime::spawn_blocking(|| std::thread::sleep(Duration::from_millis(200))).await;
        }
    }
}

impl Drop for InstallGuard {
    fn drop(&mut self) {
        INSTALLING.store(false, Ordering::SeqCst);
    }
}

fn updater(app: &AppHandle) -> tauri_plugin_updater::Result<tauri_plugin_updater::Updater> {
    app.updater_builder().timeout(REQUEST_TIMEOUT).build()
}

/// 마지막으로 켠 버전을 적어 두는 파일 (앱 설정 폴더 안)
const LAST_VERSION_FILE: &str = "last-version";

/// 이번에 켜기 전에 다른 버전이었으면 새 버전 번호. 알림을 띄우면 비워요
#[derive(Default)]
struct JustUpdated(Mutex<Option<String>>);

/// 켤 때마다 지금 버전을 적어 두고, 지난번과 다르면 알림을 띄울 준비를 해요.
/// 처음 설치한 뒤에는 적힌 게 없어서 알리지 않아요
pub fn remember_version(app: &AppHandle) {
    let current = app.package_info().version.to_string();
    let Ok(dir) = app.path().app_config_dir() else { return };
    let file = dir.join(LAST_VERSION_FILE);
    let previous = std::fs::read_to_string(&file).ok().map(|text| text.trim().to_string());
    if previous.as_deref() != Some(current.as_str()) {
        let _ = std::fs::create_dir_all(&dir);
        let _ = std::fs::write(&file, &current);
    }
    let updated = previous.filter(|previous| !previous.is_empty() && *previous != current).map(|_| current);
    app.manage(JustUpdated(Mutex::new(updated)));
}

/// 업데이트된 뒤 처음 열린 플레이어 화면에 한 번만 알려요
pub fn announce_updated<R: Runtime>(window: &WebviewWindow<R>) {
    let Some(state) = window.app_handle().try_state::<JustUpdated>() else { return };
    let Some(version) = state.0.lock().unwrap().take() else { return };
    let text = format!("Sonnely가 업데이트됐어요 ({version}).");
    // 화면이 다 그려진 뒤에 보이게 조금 기다려요
    let _ = window.eval(format!(
        "setTimeout(() => window.__sonnelyNotice && window.__sonnelyNotice({}), 1500)",
        crate::js_string(&text)
    ));
}

/// 켜자마자 확인하면 첫 화면을 그리는 데 방해돼서 조금 기다려요
const CHECK_DELAY: Duration = Duration::from_secs(8);

/// Windows: 받아 두고 앱을 끌 때 설치할 업데이트
#[derive(Default)]
pub struct Pending(Mutex<Option<(Update, Vec<u8>)>>);

pub fn start(app: &AppHandle) {
    app.manage(Checked::default());
    // 개발용 빌드(`npm run dev`)에서는 켤 때 확인하지 않아요 (설정의 버튼으로는 돼요)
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
    let Some(update) = updater(app)?.check().await? else {
        return Ok(());
    };
    let version = update.version.clone();

    #[cfg(target_os = "macos")]
    {
        let _guard = InstallGuard::acquire_when_free().await;
        update.download_and_install(|_, _| {}, || {}).await?;
        notice(app, &format!("새 버전({version})을 받았어요. 다음에 켤 때 바뀌어요."));
    }

    #[cfg(not(target_os = "macos"))]
    {
        let bytes = update.download(|_, _| {}, || {}).await?;
        if let Some(pending) = app.try_state::<Pending>() {
            *pending.0.lock().unwrap() = Some((update, bytes));
        }
        notice(app, &format!("새 버전({version})을 받았어요. 설정에서 '업데이트'를 누르면 바로 설치돼요."));
    }

    Ok(())
}

/// Windows: 앱을 끌 때 받아 둔 업데이트가 있으면 설치하고 끝내요 (설치 후 앱을 다시 켜지 않아요)
pub fn install_pending(app: &AppHandle) {
    let Some(_guard) = InstallGuard::acquire() else { return };
    let Some(pending) = app.try_state::<Pending>() else { return };
    let Some((update, bytes)) = pending.0.lock().unwrap().take() else { return };
    // 성공하면 설치 프로그램을 띄우고 이 프로세스를 끝내요. 실패하면 그냥 닫혀요
    if let Err(error) = update.restart_after_install(false).install(bytes) {
        eprintln!("업데이트 설치 실패: {error}");
    }
}

/// 설정의 "업데이트 확인"에서 찾은 새 버전. "업데이트" 버튼이 이걸 설치해요
#[derive(Default)]
pub struct Checked(Mutex<Option<Update>>);

/// 설정의 "업데이트 확인": 새 버전 번호, 없으면 null
#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<Option<String>, String> {
    let update = updater(&app).map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())?;
    let version = update.as_ref().map(|update| update.version.clone());
    if let Some(checked) = app.try_state::<Checked>() {
        *checked.0.lock().unwrap() = update;
    }
    Ok(version)
}

/// 설정의 "업데이트" 버튼: 새 버전을 받아 설치하고 앱을 다시 켜요.
/// Windows 는 설치 프로그램이 이 앱을 끄고 설치한 뒤 다시 켜요. macOS 는 앱 파일을 바꾸고 바로 다시 켜요
#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), String> {
    let _guard = InstallGuard::acquire_when_free().await;
    // Windows: 켤 때 이미 받아 둔 게 있으면 그걸 바로 설치해요
    let pending = app.try_state::<Pending>().and_then(|pending| pending.0.lock().unwrap().take());
    if let Some((update, bytes)) = pending {
        return update.install(bytes).map_err(|e| e.to_string());
    }

    let checked = app.try_state::<Checked>().and_then(|checked| checked.0.lock().unwrap().take());
    let update = match checked {
        Some(update) => update,
        None => updater(&app)
            .map_err(|e| e.to_string())?
            .check()
            .await
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "이미 최신 버전이에요".to_string())?,
    };
    let bytes = update.download(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
    update.install(bytes).map_err(|e| e.to_string())?;
    // Windows 는 위 install 에서 이 프로세스가 끝나요. macOS 는 여기서 새 버전으로 다시 켜요
    app.restart();
}

fn notice(app: &AppHandle, text: &str) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.eval(format!("window.__sonnelyNotice && window.__sonnelyNotice({})", crate::js_string(text)));
    }
}
