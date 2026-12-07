"use server"

import { redirect } from "next/navigation"

import { isGenreId } from "@/lib/genres"
import { createClient } from "@/lib/supabase/server"

export type ArtistFormState = {
  error?: string
  fields?: { name?: string; genre?: string; agree?: boolean }
}

/** 아티스트 등록: 이름·대표 장르·권리 동의를 받고 DB 함수로 등록해요 */
export async function registerAsArtist(
  _prev: ArtistFormState,
  formData: FormData
): Promise<ArtistFormState> {
  const name = String(formData.get("name") ?? "").trim()
  const genre = String(formData.get("genre") ?? "")
  const agree = formData.get("agree") === "on"
  const fields = { name, genre, agree }

  if (name.length < 1 || name.length > 30) return { error: "아티스트 이름은 1~30자로 적어 주세요.", fields }
  if (!isGenreId(genre)) return { error: "대표 장르를 골라 주세요.", fields }
  if (!agree) return { error: "권리 동의에 체크해 주세요.", fields }

  const supabase = await createClient()
  if (!supabase) return { error: "아직 로그인 서버가 연결되지 않았어요.", fields }
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims?.sub) return { error: "로그인이 필요해요.", fields }

  const { error } = await supabase.rpc("register_as_artist", {
    p_name: name,
    p_genre: genre,
    p_agree: agree,
  })
  if (error) {
    console.error("[artist] registerAsArtist", error.message)
    return { error: "등록하지 못했어요. 잠시 후 다시 시도해 주세요.", fields }
  }

  redirect("/upload?welcome=1")
}
