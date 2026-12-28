import assert from "node:assert/strict"
import { describe, it } from "node:test"

import type { Track } from "@/lib/types"
import { findInList } from "./queue-tracks"
import { splitRepeats } from "./start-queue"

const song = (id: string, over: Partial<Track> = {}) =>
  ({ id, title: id, artistName: "", playParams: { id, kind: "song" }, ...over }) as Track
const locked = (id: string) => song(id, { playParams: undefined })

describe("findInList", () => {
  const [a, b, c] = [song("a"), song("b"), song("c")]

  it("starts at the clicked row when a song is in the list twice", () => {
    const list = [a, b, a, c]
    assert.deepEqual(
      [findInList(a, list, 2).index, findInList(a, list, 0).index, findInList(a, list).index],
      [2, 0, 0]
    )
    assert.equal(findInList(a, list, 2).repeated, true)
    assert.equal(findInList(b, list, 1).repeated, false)
  })

  it("counts only the songs that can play", () => {
    const { playable, index } = findInList(c, [locked("x"), a, locked("y"), c], 3)
    assert.deepEqual([playable.map((t) => t.id), index], [["a", "c"], 1])
  })

  it("matches the library copy with the catalog song", () => {
    const saved = song("1", { libraryId: "i.1", playParams: { id: "i.1", kind: "song", isLibrary: true, catalogId: "1" } })
    assert.equal(findInList(song("1"), [a, saved]).index, 1)
    assert.equal(findInList(saved, [a, song("1")]).index, 1)
  })

  it("reports a song that is not in the list, and ignores a row that holds another song", () => {
    assert.equal(findInList(c, [a, b]).index, -1)
    assert.equal(findInList(b, [a, b], 0).index, 1)
  })
})

describe("splitRepeats", () => {
  it("keeps the order and never has a song twice in one run", () => {
    const [a, b, c] = ["a", "b", "c"].map((id) => ({ playParams: { id, kind: "song" } }))
    const ids = (list: { playParams: { id: string } }[]) => splitRepeats(list as never[]).map((run: typeof list) => run.map((t) => t.playParams.id).join(""))
    assert.deepEqual(ids([a, b, c]), ["abc"])
    assert.deepEqual(ids([a, b, a, c, c]), ["ab", "ac", "c"])
  })
})
