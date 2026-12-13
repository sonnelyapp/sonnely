import assert from "node:assert/strict"
import { test } from "node:test"

import { formatClockTime, formatReleaseDate, formatTotalDuration } from "../format"
import { en } from "./en"
import { ko } from "./ko"
import { LOCALES, parseLocale } from "./locale-script"

/** 사전 모양: 키 경로마다 값의 종류(string / function) */
function shape(value: unknown, path = ""): string[] {
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => shape(child, path ? `${path}.${key}` : key))
  }
  return [`${path}:${typeof value}`]
}

test("en and ko dictionaries have the same keys and value kinds", () => {
  assert.deepEqual(shape(ko).sort(), shape(en).sort())
})

test("no dictionary value is empty", () => {
  for (const dict of [en, ko]) {
    for (const entry of shape(dict)) {
      const path = entry.slice(0, entry.lastIndexOf(":"))
      const value = path.split(".").reduce<unknown>((v, k) => (v as Record<string, unknown>)[k], dict)
      if (typeof value === "string") assert.notEqual(value.trim(), "", path)
    }
  }
})

test("function values agree on arity", () => {
  const fns = (dict: object) =>
    shape(dict)
      .filter((e) => e.endsWith(":function"))
      .map((e) => {
        const path = e.slice(0, e.lastIndexOf(":"))
        const fn = path.split(".").reduce<unknown>((v, k) => (v as Record<string, unknown>)[k], dict)
        return `${path}/${(fn as (...args: unknown[]) => string).length}`
      })
  assert.deepEqual(fns(ko).sort(), fns(en).sort())
})

test("parseLocale accepts only known locales", () => {
  for (const l of LOCALES) assert.equal(parseLocale(l), l)
  assert.equal(parseLocale("fr"), undefined)
  assert.equal(parseLocale(""), undefined)
})

test("formatTotalDuration follows the locale", () => {
  assert.equal(formatTotalDuration(38 * 60, "en"), "38 minutes")
  assert.equal(formatTotalDuration(60, "en"), "1 minute")
  assert.equal(formatTotalDuration(72 * 60, "en"), "1 hour, 12 minutes")
  assert.equal(formatTotalDuration(120 * 60, "en"), "2 hours")
  assert.equal(formatTotalDuration(72 * 60, "ko"), "1시간 12분")
  assert.equal(formatTotalDuration(38 * 60, "ko"), "38분")
})

test("formatReleaseDate follows the locale", () => {
  assert.equal(formatReleaseDate("2024-03-15", "en"), "March 15, 2024")
  assert.equal(formatReleaseDate("2024-03", "en"), "March 2024")
  assert.equal(formatReleaseDate("2024", "en"), "2024")
  assert.equal(formatReleaseDate("2024-03-15", "ko"), "2024년 3월 15일")
  assert.equal(formatReleaseDate("2024", "ko"), "2024년")
})

test("formatClockTime follows the locale", () => {
  // Intl 이 공백 대신 좁은 공백(U+202F)을 쓸 때가 있어서 공백은 하나로 맞춰 비교해요
  const norm = (s: string) => s.replace(/\s/g, " ")
  assert.equal(norm(formatClockTime("02:00", "en")), "2:00 AM")
  assert.equal(norm(formatClockTime("14:05", "en")), "2:05 PM")
  assert.equal(norm(formatClockTime("02:00", "ko")), "오전 2:00")
})
