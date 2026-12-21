import assert from "node:assert/strict"
import { test } from "node:test"

import { classifyUpdateFailure } from "../../components/settings/app-version"

test("download failures are classified as network errors", () => {
  for (const message of [
    "error sending request for url (https://github.com/example)",
    "Download request failed with status: 404 Not Found",
    "operation timed out",
    "error decoding response body",
    "request or response body error",
    "error following redirect",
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
