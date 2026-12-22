import { createRequire } from "node:module"
import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const require = createRequire(import.meta.url)
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const source = resolve(dirname(require.resolve("@patdx/kuromoji")), "../dict")
const metadata = JSON.parse(await readFile(resolve(source, "../package.json"), "utf8"))
if (metadata.version !== "1.0.4") throw new Error("Update reading/assets.ts when upgrading kuromoji")
const target = resolve(root, "public/reading-dictionaries", `kuromoji-${metadata.version}`)
await mkdir(target, { recursive: true })
const files = (await readdir(source)).filter((file) => file.endsWith(".dat.gz"))
if (files.length !== 12) throw new Error("Incomplete kuromoji dictionary package")
await Promise.all(files.map((file) => copyFile(resolve(source, file), resolve(target, file))))
const notices = await Promise.all([
  "THIRD_PARTY_LYRIC_READINGS.md",
  "licenses/lyrics-reading/kuromoji-Apache-2.0.txt",
  "licenses/lyrics-reading/IPADIC-COPYING.txt",
  "licenses/lyrics-reading/cmu-package-ISC.txt",
  "licenses/lyrics-reading/cmudict-BSD.txt",
].map((file) => readFile(resolve(root, file))))
await writeFile(resolve(target, "NOTICE.txt"), Buffer.concat(notices.flatMap((notice) => [notice, Buffer.from("\n\n---\n\n")])))
console.log(`Copied ${files.length} reading dictionaries to public/reading-dictionaries/kuromoji-${metadata.version}`)
