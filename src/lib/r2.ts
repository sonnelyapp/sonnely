import "server-only"

import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"

/**
 * Cloudflare R2 연결. R2는 S3와 같은 방식으로 쓸 수 있어서 AWS SDK를 그대로 써요.
 * 비밀 키는 서버에서만 읽고, 브라우저에는 "10분짜리 업로드 허가 주소"만 넘겨줘요.
 */
const accountId = process.env.R2_ACCOUNT_ID ?? ""
const accessKeyId = process.env.R2_ACCESS_KEY_ID ?? ""
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY ?? ""
const bucket = process.env.R2_BUCKET ?? ""

export const isR2Configured =
  accountId !== "" &&
  accessKeyId !== "" &&
  secretAccessKey !== "" &&
  bucket !== "" &&
  (process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "") !== ""

let client: S3Client | null = null

function getClient(): S3Client {
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
    // 최신 SDK가 기본으로 붙이는 체크섬 헤더를 R2 업로드 주소에서는 빼야 브라우저 업로드가 돼요
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  })
  return client
}

/** 브라우저가 이 주소로 PUT 하면 파일이 R2에 바로 올라가요 (서버를 거치지 않음) */
export async function createUploadUrl(key: string, contentType: string): Promise<string> {
  return getSignedUrl(
    getClient(),
    new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }),
    { expiresIn: 600 }
  )
}

/** 업로드가 실제로 끝났는지, 크기와 형식이 맞는지 확인할 때 써요 */
export async function getObjectInfo(
  key: string
): Promise<{ size: number; contentType: string | undefined } | null> {
  try {
    const res = await getClient().send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
    return { size: res.ContentLength ?? 0, contentType: res.ContentType }
  } catch {
    return null
  }
}

/** 파일 지우기. 이미 없거나 실패해도 곡 삭제는 계속 진행해요 (남은 파일은 나중에 정리) */
export async function deleteObjects(keys: (string | null | undefined)[]): Promise<void> {
  await Promise.all(
    keys
      .filter((k): k is string => !!k)
      .map((key) =>
        getClient()
          .send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
          .catch((err: unknown) => console.error("[r2] deleteObject", key, err))
      )
  )
}
