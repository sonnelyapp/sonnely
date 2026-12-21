// Discord Rich Presence: shows the song that is playing on the user's Discord profile.
//
// Off by default. The setting is stored in the app config folder, like close-to-tray.
// All Discord IPC happens on one background thread. Commands only put a message on a
// channel and return, so the window and playback never wait on Discord.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use discord_rich_presence::activity::{
    Activity, ActivityType, Assets, Button, StatusDisplayType, Timestamps,
};
use discord_rich_presence::{DiscordIpc, DiscordIpcClient};
use serde_json::Value;
use tauri::{AppHandle, Manager, State, Url};

/// Public Discord application ID of the Sonnely app.
/// While it is empty, no connection to Discord is attempted.
const DISCORD_APP_ID: &str = "1584454770394013748";

/// Settings file name inside the app config folder.
const DISCORD_PRESENCE_FILE: &str = "discord-presence";

/// Discord limits activity updates to about one every 4 seconds.
const MIN_UPDATE_INTERVAL: Duration = Duration::from_secs(4);
const RECONNECT_INTERVAL: Duration = Duration::from_secs(15);
/// While a card is shown, it is sent again this often so a lost Discord connection is noticed.
const REFRESH_INTERVAL: Duration = Duration::from_secs(15);
/// Extra time after `endsAt` before a card with no newer update is removed.
const EXPIRY_GRACE: Duration = Duration::from_secs(5);
const SHUTDOWN_WAIT: Duration = Duration::from_millis(500);

const MAX_TEXT_CHARS: usize = 128;
const MAX_ARTWORK_CHARS: usize = 256;
const MAX_BUTTON_URL_CHARS: usize = 512;
const LOGO_ASSET: &str = "logo";
/// Discord rejects text shorter than 2 characters. A zero-width space keeps a
/// one-character title visible without changing how it looks.
const PAD: char = '\u{200B}';

enum Command {
    SetEnabled(bool),
    Update(Option<ActivityInput>),
    Shutdown,
}

#[derive(Clone, Debug, PartialEq, Eq)]
struct ActivityInput {
    title: String,
    artist: String,
    album: Option<String>,
    artwork_url: Option<String>,
    song_url: Option<String>,
    started_at: Option<i64>,
    ends_at: Option<i64>,
    locale: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
struct Card {
    details: Option<String>,
    state: Option<String>,
    large_image: String,
    large_text: Option<String>,
    button: Option<(String, String)>,
    start: Option<i64>,
    end: Option<i64>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
enum Desired {
    Show(Card),
    Clear,
}

/// Keeps only the latest update that has not been sent yet, and spaces sends apart.
#[derive(Debug, Default)]
struct Outbox {
    pending: Option<Desired>,
    last_sent: Option<Instant>,
}

impl Outbox {
    fn push(&mut self, desired: Desired) {
        self.pending = Some(desired);
    }

    fn ready(&self, now: Instant) -> bool {
        if self.pending.is_none() {
            return false;
        }
        match self.last_sent {
            Some(last) => now.duration_since(last) >= MIN_UPDATE_INTERVAL,
            None => true,
        }
    }

    fn take_ready(&mut self, now: Instant) -> Option<Desired> {
        if !self.ready(now) {
            return None;
        }
        self.last_sent = Some(now);
        self.pending.take()
    }

    fn wait(&self, now: Instant) -> Option<Duration> {
        self.pending.as_ref()?;
        match self.last_sent {
            Some(last) => Some(MIN_UPDATE_INTERVAL.saturating_sub(now.duration_since(last))),
            None => Some(Duration::ZERO),
        }
    }
}

pub struct DiscordPresence {
    enabled: Arc<AtomicBool>,
    connected: Arc<AtomicBool>,
    tx: Mutex<Option<Sender<Command>>>,
    done: Mutex<Option<Receiver<()>>>,
    stopped: AtomicBool,
    /// Serializes setting changes so saving and applying stay in the same order.
    setting: Mutex<()>,
}

fn discord_app_id() -> String {
    #[cfg(debug_assertions)]
    if let Ok(value) = std::env::var("SONNELY_DISCORD_APP_ID") {
        let value = value.trim();
        if !value.is_empty() {
            return value.to_string();
        }
    }
    DISCORD_APP_ID.trim().to_string()
}

fn load_enabled(app: &AppHandle) -> bool {
    app.path()
        .app_config_dir()
        .ok()
        .and_then(|dir| std::fs::read_to_string(dir.join(DISCORD_PRESENCE_FILE)).ok())
        .map(|text| matches!(text.trim(), "1" | "true"))
        .unwrap_or(false)
}

fn save_enabled(app: &AppHandle, enabled: bool) -> Result<(), String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let text = if enabled { "1" } else { "0" };
    std::fs::write(dir.join(DISCORD_PRESENCE_FILE), text).map_err(|e| e.to_string())
}

pub fn init(app: &AppHandle) {
    let enabled = Arc::new(AtomicBool::new(load_enabled(app)));
    let connected = Arc::new(AtomicBool::new(false));
    let (tx, rx) = mpsc::channel();
    let (done_tx, done_rx) = mpsc::channel();

    let thread_enabled = Arc::clone(&enabled);
    let thread_connected = Arc::clone(&connected);
    let thread = thread::Builder::new()
        .name("discord-presence".into())
        .spawn(move || {
            run_worker(rx, thread_enabled, thread_connected, discord_app_id());
            let _ = done_tx.send(());
        })
        .ok();

    let tx = if thread.is_some() { Some(tx) } else { None };
    app.manage(DiscordPresence {
        enabled,
        connected,
        tx: Mutex::new(tx),
        done: Mutex::new(Some(done_rx)),
        stopped: AtomicBool::new(false),
        setting: Mutex::new(()),
    });
}

fn send_command(state: &DiscordPresence, command: Command) {
    if let Ok(guard) = state.tx.lock() {
        if let Some(tx) = guard.as_ref() {
            let _ = tx.send(command);
        }
    }
}

/// Clears the card and closes the Discord connection. Waits only briefly.
pub fn shutdown(app: &AppHandle) {
    let Some(state) = app.try_state::<DiscordPresence>() else {
        return;
    };
    if state.stopped.swap(true, Ordering::SeqCst) {
        return;
    }
    send_command(&state, Command::Shutdown);
    if let Ok(mut guard) = state.done.lock() {
        if let Some(done) = guard.take() {
            let _ = done.recv_timeout(SHUTDOWN_WAIT);
        }
    };
}

#[tauri::command]
pub fn get_discord_presence(state: State<'_, DiscordPresence>) -> Value {
    serde_json::json!({
        "enabled": state.enabled.load(Ordering::SeqCst),
        "connected": state.connected.load(Ordering::SeqCst),
    })
}

#[tauri::command]
pub fn set_discord_presence(
    app: AppHandle,
    state: State<'_, DiscordPresence>,
    enabled: bool,
) -> Result<(), String> {
    let _guard = state.setting.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    apply_setting(
        enabled,
        || save_enabled(&app, enabled),
        |value| {
            state.enabled.store(value, Ordering::SeqCst);
            send_command(&state, Command::SetEnabled(value));
        },
    )
}

/// Turning the feature on applies only after the setting is saved.
/// Turning it off applies immediately, even if saving fails. A failed save returns an error.
fn apply_setting(
    enabled: bool,
    save: impl FnOnce() -> Result<(), String>,
    mut apply: impl FnMut(bool),
) -> Result<(), String> {
    if enabled {
        save()?;
        apply(true);
        Ok(())
    } else {
        apply(false);
        save()
    }
}

#[tauri::command]
pub fn update_discord_presence(state: State<'_, DiscordPresence>, activity: Option<Value>) {
    let activity = match activity {
        None | Some(Value::Null) => None,
        Some(value) => match parse_activity(&value) {
            Some(input) => Some(input),
            // Ignore a payload that is not an activity object.
            None => return,
        },
    };
    send_command(&state, Command::Update(activity));
}

fn string_field(value: &Value, key: &str) -> Option<String> {
    value.get(key).and_then(Value::as_str).map(str::to_string)
}

fn number_field(value: &Value, key: &str) -> Option<i64> {
    let number = value.get(key)?;
    if let Some(integer) = number.as_i64() {
        return Some(integer);
    }
    number.as_f64().filter(|n| n.is_finite()).map(|n| n as i64)
}

fn parse_activity(value: &Value) -> Option<ActivityInput> {
    if !value.is_object() {
        return None;
    }
    Some(ActivityInput {
        title: string_field(value, "title").unwrap_or_default(),
        artist: string_field(value, "artist").unwrap_or_default(),
        album: string_field(value, "album"),
        artwork_url: string_field(value, "artworkUrl"),
        song_url: string_field(value, "songUrl"),
        started_at: number_field(value, "startedAt"),
        ends_at: number_field(value, "endsAt"),
        locale: string_field(value, "locale").unwrap_or_else(|| "en".to_string()),
    })
}

/// Trims whitespace, removes control characters, and cuts to 128 characters.
fn clean_text(input: &str) -> String {
    let filtered: String = input.chars().filter(|ch| !ch.is_control()).collect();
    filtered.trim().chars().take(MAX_TEXT_CHARS).collect::<String>().trim().to_string()
}

/// Makes text acceptable to Discord, which rejects text shorter than 2 characters.
fn discord_text(input: &str) -> Option<String> {
    let text = clean_text(input);
    match text.chars().count() {
        0 => None,
        1 => Some(format!("{text}{PAD}")),
        _ => Some(text),
    }
}

fn parsed_https(raw: &str) -> Option<Url> {
    let raw = raw.trim();
    if raw.chars().any(|ch| ch.is_control() || ch.is_whitespace()) {
        return None;
    }
    let url = Url::parse(raw).ok()?;
    if url.scheme() != "https" || !url.username().is_empty() || url.password().is_some() {
        return None;
    }
    Some(url)
}

fn host_of(url: &Url) -> Option<String> {
    url.host_str().map(|host| host.trim_end_matches('.').to_ascii_lowercase())
}

fn valid_artwork_url(raw: &str) -> Option<String> {
    let raw = raw.trim();
    if raw.chars().count() > MAX_ARTWORK_CHARS {
        return None;
    }
    let url = parsed_https(raw)?;
    let host = host_of(&url)?;
    if host == "mzstatic.com" || host.ends_with(".mzstatic.com") {
        Some(raw.to_string())
    } else {
        None
    }
}

fn valid_song_url(raw: &str) -> Option<String> {
    let raw = raw.trim();
    if raw.chars().count() > MAX_BUTTON_URL_CHARS {
        return None;
    }
    let url = parsed_https(raw)?;
    if host_of(&url)? == "music.apple.com" {
        Some(raw.to_string())
    } else {
        None
    }
}

/// Returns the timestamps to show. Invalid times are dropped, and the rest of the card stays.
fn valid_timestamps(started_at: Option<i64>, ends_at: Option<i64>) -> (Option<i64>, Option<i64>) {
    let Some(start) = started_at.filter(|start| *start > 0) else {
        return (None, None);
    };
    match ends_at {
        None => (Some(start), None),
        Some(end) if end > start => (Some(start), Some(end)),
        Some(_) => (None, None),
    }
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis() as i64)
        .unwrap_or(0)
}

fn build_card(input: &ActivityInput) -> Option<Card> {
    let title = clean_text(&input.title);
    let details = discord_text(&input.title);
    let state = discord_text(&input.artist);
    if details.is_none() && state.is_none() {
        return None;
    }

    let large_image = input
        .artwork_url
        .as_deref()
        .and_then(valid_artwork_url)
        .unwrap_or_else(|| LOGO_ASSET.to_string());

    let large_text = input.album.as_deref().and_then(|album| {
        let album_clean = clean_text(album);
        if album_clean.is_empty() || album_clean == title {
            None
        } else {
            discord_text(album)
        }
    });

    let button = input.song_url.as_deref().and_then(valid_song_url).map(|url| {
        let label = if input.locale == "ko" {
            "Apple Music에서 듣기"
        } else {
            "Listen on Apple Music"
        };
        (label.to_string(), url)
    });

    let (start, end) = valid_timestamps(input.started_at, input.ends_at);

    Some(Card {
        details,
        state,
        large_image,
        large_text,
        button,
        start,
        end,
    })
}

fn activity_from_card(card: &Card) -> Activity<'_> {
    let mut activity = Activity::new().activity_type(ActivityType::Listening);
    if let Some(details) = card.details.as_deref() {
        // Show the song title in the member list and friend list status line.
        activity = activity
            .details(details)
            .status_display_type(StatusDisplayType::Details);
    }
    if let Some(state) = card.state.as_deref() {
        activity = activity.state(state);
    }

    let mut assets = Assets::new()
        .large_image(card.large_image.as_str())
        .small_image(LOGO_ASSET)
        .small_text("Sonnely");
    if let Some(text) = card.large_text.as_deref() {
        assets = assets.large_text(text);
    }
    activity = activity.assets(assets);

    if card.start.is_some() || card.end.is_some() {
        let mut timestamps = Timestamps::new();
        if let Some(start) = card.start {
            timestamps = timestamps.start(start);
        }
        if let Some(end) = card.end {
            timestamps = timestamps.end(end);
        }
        activity = activity.timestamps(timestamps);
    }

    if let Some((label, url)) = card.button.as_ref() {
        activity = activity.buttons(vec![Button::new(label.as_str(), url.as_str())]);
    }
    activity
}

struct Worker {
    app_id: String,
    enabled: bool,
    activity: Option<Card>,
    client: Option<DiscordIpcClient>,
    connected: Arc<AtomicBool>,
    outbox: Outbox,
    shown: Option<Desired>,
    next_retry: Instant,
}

impl Worker {
    fn is_connected(&self) -> bool {
        self.client.is_some()
    }

    fn set_connected(&self, value: bool) {
        self.connected.store(value, Ordering::SeqCst);
    }

    fn disconnect(&mut self) {
        if let Some(mut client) = self.client.take() {
            let _ = client.close();
        }
        self.set_connected(false);
        self.shown = None;
        self.outbox.pending = None;
    }

    /// Sends the clear request, then closes the connection.
    fn clear_and_disconnect(&mut self) {
        if let Some(client) = self.client.as_mut() {
            if client.clear_activity().is_ok() {
                let _ = Self::read_response(client);
            }
        }
        self.disconnect();
    }

    fn desired(&self) -> Desired {
        if self.enabled {
            if let Some(card) = self.activity.as_ref() {
                return Desired::Show(card.clone());
            }
        }
        Desired::Clear
    }

    fn wants_connection(&self) -> bool {
        self.enabled && self.activity.is_some() && !self.app_id.is_empty()
    }

    fn read_response(client: &mut DiscordIpcClient) -> bool {
        match client.recv() {
            // Opcode 2 is Discord closing the connection.
            Ok((opcode, _)) => opcode != 2,
            Err(_) => false,
        }
    }

    fn try_connect(&mut self, now: Instant) {
        if self.is_connected() || !self.wants_connection() || now < self.next_retry {
            return;
        }
        let mut client = DiscordIpcClient::new(&self.app_id);
        if client.connect().is_ok() {
            self.client = Some(client);
            self.set_connected(true);
            self.shown = None;
            self.outbox.last_sent = None;
            self.queue_desired();
        } else {
            self.next_retry = now + RECONNECT_INTERVAL;
            self.set_connected(false);
        }
    }

    fn queue_desired(&mut self) {
        if !self.is_connected() {
            self.outbox.pending = None;
            return;
        }
        let desired = self.desired();
        if self.shown.as_ref() == Some(&desired) && self.outbox.pending.is_none() {
            return;
        }
        if self.outbox.pending.as_ref() == Some(&desired) {
            return;
        }
        if self.shown.as_ref() == Some(&desired) {
            // The pending change returned to what is already shown, so nothing needs sending.
            self.outbox.pending = None;
            return;
        }
        self.outbox.push(desired);
    }

    fn showing_card(&self) -> bool {
        self.is_connected() && matches!(self.shown, Some(Desired::Show(_)))
    }

    /// Time until the shown card should be sent again, if a card is being shown.
    fn refresh_in(&self, now: Instant) -> Option<Duration> {
        if !self.showing_card() || !self.enabled || self.activity.is_none() {
            return None;
        }
        let last = self.outbox.last_sent?;
        Some(refresh_delay(last, now))
    }

    fn queue_refresh(&mut self, now: Instant) {
        if self.outbox.pending.is_some() {
            return;
        }
        if self.refresh_in(now) == Some(Duration::ZERO) {
            if let Some(shown) = self.shown.clone() {
                self.outbox.push(shown);
            }
        }
    }

    fn flush(&mut self, now: Instant) {
        if !self.is_connected() {
            return;
        }
        let Some(desired) = self.outbox.take_ready(now) else {
            return;
        };
        let Some(client) = self.client.as_mut() else {
            return;
        };
        let sent = match &desired {
            Desired::Show(card) => client.set_activity(activity_from_card(card)),
            Desired::Clear => client.clear_activity(),
        };
        let alive = sent.is_ok() && Self::read_response(client);
        if alive {
            self.shown = Some(desired);
        } else {
            self.client = None;
            self.set_connected(false);
            self.shown = None;
            self.outbox.pending = None;
            self.next_retry = now + RECONNECT_INTERVAL;
        }
    }

    fn check_expiry(&mut self, now_millis: i64) {
        let Some(card) = self.activity.as_ref() else {
            return;
        };
        if let Some(end) = card.end {
            if now_millis >= end.saturating_add(EXPIRY_GRACE.as_millis() as i64) {
                self.activity = None;
                self.queue_desired();
                if !self.is_connected() {
                    // A disconnected client has no card left on Discord.
                    self.outbox.pending = None;
                }
            }
        }
    }

    fn handle(&mut self, command: Command, now: Instant) -> bool {
        match command {
            Command::SetEnabled(enabled) => {
                self.enabled = enabled;
                if !enabled {
                    self.clear_and_disconnect();
                    self.next_retry = now;
                } else {
                    self.next_retry = now;
                    self.queue_desired();
                }
            }
            Command::Update(activity) => {
                self.activity = activity.as_ref().and_then(build_card);
                if self.activity.is_none() && !self.is_connected() {
                    self.outbox.pending = None;
                }
                self.queue_desired();
            }
            Command::Shutdown => {
                self.clear_and_disconnect();
                return false;
            }
        }
        true
    }

    fn next_wait(&self, now: Instant, now_millis: i64) -> Option<Duration> {
        let pending = if self.is_connected() {
            self.outbox.wait(now)
        } else {
            None
        };
        let reconnect = if !self.is_connected() && self.wants_connection() {
            Some(self.next_retry.saturating_duration_since(now))
        } else {
            None
        };
        let expiry = self.activity.as_ref().and_then(|card| card.end).map(|end| {
            let deadline = end.saturating_add(EXPIRY_GRACE.as_millis() as i64);
            Duration::from_millis(deadline.saturating_sub(now_millis).max(0) as u64)
        });
        earliest_wait([pending, reconnect, expiry, self.refresh_in(now)])
    }
}

fn refresh_delay(last_sent: Instant, now: Instant) -> Duration {
    REFRESH_INTERVAL.saturating_sub(now.duration_since(last_sent))
}

/// Returns the shortest scheduled wait, or `None` when nothing is scheduled.
fn earliest_wait(waits: [Option<Duration>; 4]) -> Option<Duration> {
    waits.into_iter().flatten().min()
}

fn run_worker(
    rx: Receiver<Command>,
    enabled: Arc<AtomicBool>,
    connected: Arc<AtomicBool>,
    app_id: String,
) {
    let now = Instant::now();
    let mut worker = Worker {
        app_id,
        enabled: enabled.load(Ordering::SeqCst),
        activity: None,
        client: None,
        connected,
        outbox: Outbox::default(),
        shown: None,
        next_retry: now,
    };

    loop {
        let now = Instant::now();
        worker.check_expiry(now_ms());
        worker.try_connect(now);
        worker.queue_refresh(Instant::now());
        worker.flush(Instant::now());

        let received = match worker.next_wait(Instant::now(), now_ms()) {
            Some(wait) => rx.recv_timeout(wait),
            None => rx.recv().map_err(|_| RecvTimeoutError::Disconnected),
        };
        match received {
            Ok(command) => {
                if !worker.handle(command, Instant::now()) {
                    break;
                }
                // Apply every command already waiting so only the latest state is sent.
                while let Ok(command) = rx.try_recv() {
                    if !worker.handle(command, Instant::now()) {
                        worker.set_connected(false);
                        return;
                    }
                }
            }
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => {
                worker.disconnect();
                break;
            }
        }
    }
    worker.set_connected(false);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn text_is_trimmed_cleaned_and_cut_to_128_characters() {
        assert_eq!(clean_text("  Hello \nWorld\u{0007}  "), "Hello World");
        let long = "가".repeat(200);
        let cut = clean_text(&long);
        assert_eq!(cut.chars().count(), 128);
        assert!(cut.chars().all(|ch| ch == '가'));
    }

    #[test]
    fn one_character_text_is_padded_for_discord() {
        assert_eq!(discord_text("I"), Some(format!("I{PAD}")));
        assert_eq!(discord_text(" I "), Some(format!("I{PAD}")));
        assert_eq!(discord_text("OK"), Some("OK".to_string()));
        assert_eq!(discord_text(" \n "), None);
    }

    #[test]
    fn artwork_url_accepts_only_https_mzstatic() {
        let good = "https://is1-ssl.mzstatic.com/image/thumb/cover.jpg";
        assert_eq!(valid_artwork_url(good).as_deref(), Some(good));
        assert!(valid_artwork_url("https://mzstatic.com/a.jpg").is_some());
        assert!(valid_artwork_url("http://is1-ssl.mzstatic.com/a.jpg").is_none());
        assert!(valid_artwork_url("https://mzstatic.com.evil.example/a.jpg").is_none());
        assert!(valid_artwork_url("https://evilmzstatic.com/a.jpg").is_none());
        assert!(valid_artwork_url("https://evil.example/mzstatic.com/a.jpg").is_none());
        assert!(valid_artwork_url("https://user@is1-ssl.mzstatic.com/a.jpg").is_none());

        let long = format!("https://is1-ssl.mzstatic.com/{}", "a".repeat(240));
        assert!(long.chars().count() > 256);
        assert!(valid_artwork_url(&long).is_none());
    }

    #[test]
    fn song_url_accepts_only_https_music_apple_com() {
        let good = "https://music.apple.com/kr/album/song/1?i=2";
        assert_eq!(valid_song_url(good).as_deref(), Some(good));
        assert!(valid_song_url("http://music.apple.com/kr/album/song/1").is_none());
        assert!(valid_song_url("https://music.apple.com.evil.example/song").is_none());
        assert!(valid_song_url("https://itunes.apple.com/song").is_none());
        assert!(valid_song_url("https://evil.example/?u=https://music.apple.com").is_none());
    }

    #[test]
    fn invalid_artwork_falls_back_to_logo_and_invalid_song_drops_button() {
        let input = ActivityInput {
            title: "Song".into(),
            artist: "Artist".into(),
            album: Some("Album".into()),
            artwork_url: Some("https://example.com/cover.jpg".into()),
            song_url: Some("https://example.com/song".into()),
            started_at: Some(1_000),
            ends_at: Some(2_000),
            locale: "ko".into(),
        };
        let card = build_card(&input).unwrap();
        assert_eq!(card.large_image, "logo");
        assert!(card.button.is_none());
        assert_eq!(card.large_text.as_deref(), Some("Album"));
    }

    #[test]
    fn album_equal_to_title_is_omitted_and_button_follows_locale() {
        let input = ActivityInput {
            title: "Song".into(),
            artist: "Artist".into(),
            album: Some(" Song ".into()),
            artwork_url: None,
            song_url: Some("https://music.apple.com/us/album/song/1".into()),
            started_at: Some(1_000),
            ends_at: None,
            locale: "en".into(),
        };
        let card = build_card(&input).unwrap();
        assert!(card.large_text.is_none());
        assert_eq!(
            card.button.as_ref().map(|(label, _)| label.as_str()),
            Some("Listen on Apple Music")
        );
        assert_eq!(card.start, Some(1_000));
        assert_eq!(card.end, None);
    }

    #[test]
    fn invalid_timestamps_are_dropped() {
        assert_eq!(valid_timestamps(Some(1_000), Some(2_000)), (Some(1_000), Some(2_000)));
        assert_eq!(valid_timestamps(Some(1_000), None), (Some(1_000), None));
        assert_eq!(valid_timestamps(Some(2_000), Some(1_000)), (None, None));
        assert_eq!(valid_timestamps(Some(2_000), Some(2_000)), (None, None));
        assert_eq!(valid_timestamps(Some(-5), Some(2_000)), (None, None));
        assert_eq!(valid_timestamps(None, Some(2_000)), (None, None));
    }

    #[test]
    fn outbox_sends_only_the_latest_update_after_four_seconds() {
        let start = Instant::now();
        let mut outbox = Outbox::default();

        outbox.push(Desired::Clear);
        assert_eq!(outbox.take_ready(start), Some(Desired::Clear));

        let card = |title: &str| {
            Desired::Show(Card {
                details: Some(title.into()),
                state: None,
                large_image: LOGO_ASSET.into(),
                large_text: None,
                button: None,
                start: None,
                end: None,
            })
        };

        outbox.push(card("first"));
        outbox.push(card("second"));
        outbox.push(card("third"));
        assert_eq!(outbox.take_ready(start + Duration::from_secs(3)), None);
        assert_eq!(
            outbox.take_ready(start + Duration::from_secs(4)),
            Some(card("third"))
        );
    }

    #[test]
    fn outbox_keeps_a_pending_clear() {
        let start = Instant::now();
        let mut outbox = Outbox::default();
        outbox.push(Desired::Show(Card {
            details: Some("Song".into()),
            state: None,
            large_image: LOGO_ASSET.into(),
            large_text: None,
            button: None,
            start: None,
            end: None,
        }));
        assert!(outbox.take_ready(start).is_some());

        outbox.push(Desired::Clear);
        assert_eq!(outbox.take_ready(start + Duration::from_secs(1)), None);
        assert_eq!(outbox.take_ready(start + Duration::from_secs(4)), Some(Desired::Clear));
        assert_eq!(outbox.take_ready(start + Duration::from_secs(10)), None);
    }

    #[test]
    fn next_wake_is_none_when_nothing_is_scheduled() {
        assert_eq!(earliest_wait([None, None, None, None]), None);

        let worker = Worker {
            app_id: DISCORD_APP_ID.into(),
            enabled: false,
            activity: None,
            client: None,
            connected: Arc::new(AtomicBool::new(false)),
            outbox: Outbox::default(),
            shown: None,
            next_retry: Instant::now(),
        };
        assert_eq!(worker.next_wait(Instant::now(), now_ms()), None);
    }

    #[test]
    fn next_wake_uses_the_earliest_scheduled_time() {
        let waits = [
            Some(Duration::from_secs(4)),
            Some(Duration::from_secs(15)),
            None,
            Some(Duration::from_secs(9)),
        ];
        assert_eq!(earliest_wait(waits), Some(Duration::from_secs(4)));
        assert_eq!(
            earliest_wait([None, Some(REFRESH_INTERVAL), None, None]),
            Some(Duration::from_secs(15))
        );
    }

    #[test]
    fn shown_card_is_resent_after_fifteen_seconds() {
        let start = Instant::now();
        assert_eq!(refresh_delay(start, start), REFRESH_INTERVAL);
        assert_eq!(
            refresh_delay(start, start + Duration::from_secs(10)),
            Duration::from_secs(5)
        );
        assert_eq!(refresh_delay(start, start + Duration::from_secs(15)), Duration::ZERO);
        assert_eq!(refresh_delay(start, start + Duration::from_secs(20)), Duration::ZERO);
        assert!(REFRESH_INTERVAL >= MIN_UPDATE_INTERVAL);
    }

    #[test]
    fn reconnect_is_scheduled_while_enabled_with_a_song_and_disconnected() {
        let now = Instant::now();
        let worker = Worker {
            app_id: DISCORD_APP_ID.into(),
            enabled: true,
            activity: Some(Card {
                details: Some("Song".into()),
                state: None,
                large_image: LOGO_ASSET.into(),
                large_text: None,
                button: None,
                start: None,
                end: None,
            }),
            client: None,
            connected: Arc::new(AtomicBool::new(false)),
            outbox: Outbox::default(),
            shown: None,
            next_retry: now + RECONNECT_INTERVAL,
        };
        assert_eq!(worker.next_wait(now, now_ms()), Some(RECONNECT_INTERVAL));

        let disabled = Worker {
            enabled: false,
            ..worker
        };
        assert_eq!(disabled.next_wait(now, now_ms()), None);
    }

    #[test]
    fn enabling_applies_only_after_a_successful_save() {
        let applied = std::cell::RefCell::new(Vec::new());
        let result = apply_setting(true, || Err("disk full".into()), |value| applied.borrow_mut().push(value));
        assert!(result.is_err());
        assert!(applied.borrow().is_empty());

        let result = apply_setting(true, || Ok(()), |value| applied.borrow_mut().push(value));
        assert!(result.is_ok());
        assert_eq!(*applied.borrow(), vec![true]);
    }

    #[test]
    fn disabling_applies_before_saving_even_when_saving_fails() {
        let events = std::cell::RefCell::new(Vec::new());
        let result = apply_setting(
            false,
            || {
                events.borrow_mut().push("save");
                Err("disk full".into())
            },
            |value| {
                assert!(!value);
                events.borrow_mut().push("apply");
            },
        );
        assert!(result.is_err());
        assert_eq!(*events.borrow(), vec!["apply", "save"]);
    }

    fn card_with(details: Option<&str>, state: Option<&str>) -> Card {
        Card {
            details: details.map(str::to_string),
            state: state.map(str::to_string),
            large_image: LOGO_ASSET.into(),
            large_text: None,
            button: None,
            start: None,
            end: None,
        }
    }

    #[test]
    fn status_display_type_uses_the_song_title_when_present() {
        let card = card_with(Some("Song title"), Some("Artist"));
        let activity = activity_from_card(&card);
        let json = serde_json::to_value(&activity).unwrap();
        assert_eq!(json["details"], "Song title");
        assert_eq!(json["status_display_type"], 2);
        assert_eq!(json["type"], 2);
    }

    #[test]
    fn status_display_type_is_omitted_without_a_song_title() {
        let card = card_with(None, Some("Artist"));
        let activity = activity_from_card(&card);
        let json = serde_json::to_value(&activity).unwrap();
        assert!(json.get("details").is_none());
        assert!(json.get("status_display_type").is_none());
    }

    #[test]
    fn activity_payload_is_parsed() {
        let value = serde_json::json!({
            "title": "Song",
            "artist": "Artist",
            "album": "Album",
            "artworkUrl": "https://is1-ssl.mzstatic.com/a.jpg",
            "songUrl": "https://music.apple.com/us/album/x/1",
            "startedAt": 1000,
            "endsAt": 5000,
            "locale": "ko"
        });
        let input = parse_activity(&value).unwrap();
        assert_eq!(input.title, "Song");
        assert_eq!(input.ends_at, Some(5000));
        assert_eq!(input.locale, "ko");
        assert!(parse_activity(&Value::String("bad".into())).is_none());
    }
}
