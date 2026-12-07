/**
 * 이용약관·개인정보처리방침에 들어가는 운영 정보.
 * 출시 전에 [대괄호]로 된 값을 모두 실제 값으로 바꿔 주세요. 남아 있으면 문서 위에 "초안" 표시가 떠요.
 */
export const LEGAL = {
  serviceName: "Loop",
  /** 운영자 표시 이름. 사업자등록을 하면 상호로 바꿔요 */
  operator: "Loop 운영자",
  /** 개인정보 보호책임자: 개인정보보호법상 이름(또는 담당 부서)과 연락처를 적어야 해요 */
  privacyOfficer: "최시훈",
  /** 문의·신고·탈퇴 요청을 받을 이메일 (도메인을 산 뒤 전용 주소로, 예: help@getloopmusic.com) */
  contactEmail: "[문의 이메일]",
  /** 시행일: 정식 공개(배포)하는 날 */
  effectiveDate: "[시행일 (예: 2027년 1월 1일)]",
}

/**
 * 개인정보 처리를 맡기는(국외로 옮겨지는) 업체.
 * 실제로 쓰는 업체만 남겨 주세요. Supabase 지역은 대시보드 → Project Settings → General에서 확인해요.
 */
export const PROCESSORS = [
  {
    name: "Supabase, Inc.",
    country: "미국 (데이터 저장 지역: 대한민국 서울)",
    task: "회원 계정·로그인, 데이터베이스 보관",
    items: "이메일, 암호화된 비밀번호, 프로필, 곡 정보, 재생·좋아요·댓글·신고 기록, 접속 기록",
    privacyUrl: "https://supabase.com/privacy",
  },
  {
    name: "Cloudflare, Inc.",
    country: "미국 등 Cloudflare 데이터센터",
    task: "음원·커버 파일 보관과 전송",
    items: "회원이 올린 음원·커버 파일, 파일 요청 시 접속 기록",
    privacyUrl: "https://www.cloudflare.com/privacypolicy/",
  },
  {
    name: "Vercel Inc.",
    country: "미국 등 Vercel 데이터센터",
    task: "웹사이트 호스팅",
    items: "접속 기록 (IP 주소, 브라우저 정보, 접속 일시)",
    privacyUrl: "https://vercel.com/legal/privacy-policy",
  },
  {
    name: "Resend, Inc.",
    country: "미국",
    task: "가입 확인·비밀번호 재설정 메일 발송",
    items: "이메일 주소",
    privacyUrl: "https://resend.com/legal/privacy-policy",
  },
] as const

/** 아직 채우지 않은 [대괄호] 값이 남아 있는지 */
export const isLegalDraft = [
  ...Object.values(LEGAL),
  ...PROCESSORS.map((p) => p.country),
].some((v) => v.includes("["))
