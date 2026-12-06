/** 업로드 허가 주소로 파일을 올려요. 진행률을 보려고 fetch 대신 XMLHttpRequest를 써요 */
export function putFile(
  url: string,
  file: Blob,
  contentType: string,
  onProgress: (ratio: number) => void = () => {}
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", url)
    xhr.setRequestHeader("Content-Type", contentType)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total)
    }
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`HTTP ${xhr.status}`))
    xhr.onerror = () => reject(new Error("network"))
    xhr.send(file)
  })
}
