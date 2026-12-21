import assert from "node:assert/strict"
import { test } from "node:test"

import { classifyUpdateFailure } from "../../components/settings/app-version"
import { en } from "./en"
import { ko } from "./ko"

test("download failures are classified as network errors", () => {
  for (const message of [
    "error sending request for url (https://github.com/example)",
    "Download request failed with status: 404 Not Found",
    "operation timed out",
    "error decoding response body",
    "ERROR SENDING REQUEST",
  ]) {
    assert.equal(classifyUpdateFailure(message, "darwin"), "installFailedNetwork", message)
    assert.equal(classifyUpdateFailure(message, "win32"), "installFailedNetwork", message)
  }
})

test("Mac install location failures are classified as location errors", () => {
  for (const message of [
    "Read-only file system (os error 30)",
    "temp directory is not on the same mount point as the app",
    "Permission denied (os error 13)",
    "Operation not permitted (os error 1)",
    "Failed to move the new app into place",
    "Authentication failed or was cancelled",
    "Cross-device link (os error 18)",
    "PERMISSION DENIED",
  ]) {
    assert.equal(classifyUpdateFailure(message, "darwin"), "installFailedLocation", message)
  }
})

test("location failures outside Mac and other failures are unknown", () => {
  assert.equal(classifyUpdateFailure("Permission denied (os error 13)", "win32"), "installFailedUnknown")
  assert.equal(classifyUpdateFailure("signature verification failed", "darwin"), "installFailedUnknown")
  assert.equal(classifyUpdateFailure(new Error("something else"), "darwin"), "installFailedUnknown")
})

test("os error 1 does not match longer error numbers", () => {
  assert.equal(classifyUpdateFailure("failure (os error 1)", "darwin"), "installFailedLocation")
  assert.equal(classifyUpdateFailure("failure (os error 110)", "darwin"), "installFailedUnknown")
  assert.equal(classifyUpdateFailure("failure (os error 130)", "darwin"), "installFailedUnknown")
  assert.equal(classifyUpdateFailure("failure (os error 180)", "darwin"), "installFailedUnknown")
  assert.equal(classifyUpdateFailure("failure (os error 300)", "darwin"), "installFailedUnknown")
})

test("update failure messages match the requested wording", () => {
  assert.equal(
    ko.settings.appVersion.installFailedNetwork,
    "새 버전을 받지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요."
  )
  assert.equal(
    ko.settings.appVersion.installFailedLocation,
    "Sonnely가 응용 프로그램 폴더에 없거나 바꿀 권한이 없어요. 앱을 새로 받아 응용 프로그램 폴더로 옮긴 뒤 거기서 열어 주세요."
  )
  assert.equal(
    ko.settings.appVersion.installFailedUnknown,
    "업데이트를 설치하지 못했어요. 앱을 새로 받아 설치하면 최신 버전이 돼요."
  )
  assert.equal(ko.settings.appVersion.downloadAgain, "새로 받기")
  assert.equal(
    en.settings.appVersion.installFailedNetwork,
    "Couldn't download the new version. Check your internet connection and try again."
  )
  assert.equal(
    en.settings.appVersion.installFailedLocation,
    "Sonnely isn't in the Applications folder, or doesn't have permission to update itself. Download it again, drag it to Applications, and open it from there."
  )
  assert.equal(
    en.settings.appVersion.installFailedUnknown,
    "Couldn't install the update. Download and install the app again to get the latest version."
  )
  assert.equal(en.settings.appVersion.downloadAgain, "Download Again")
})
