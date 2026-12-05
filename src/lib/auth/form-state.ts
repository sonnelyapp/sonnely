/** 이메일 인증 폼들이 서버 액션에서 돌려받는 상태 */
export type AuthFormState = {
  error?: string
  /** 성공 안내 문구 (예: "메일을 보냈어요") */
  success?: string
  /** 에러가 나도 입력한 값이 지워지지 않게 다시 채워줄 값 (비밀번호는 제외) */
  fields?: {
    email?: string
    displayName?: string
  }
}

export const initialAuthFormState: AuthFormState = {}

export const PASSWORD_MIN_LENGTH = 8
