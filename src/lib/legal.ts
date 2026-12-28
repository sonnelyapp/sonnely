/**
 * 이용약관·개인정보처리방침에 들어가는 운영 정보.
 * 출시 전에 [대괄호]로 된 값을 모두 실제 값으로 바꿔 주세요. 남아 있으면 문서 위에 "초안" 표시가 떠요.
 */
export const LEGAL = {
  serviceName: "Sonnely",
  /** 운영자 표시 이름. 사업자등록을 하면 상호로 바꿔요 */
  operator: "Sonnely 운영자",
  /** 개인정보 보호책임자: 개인정보보호법상 이름(또는 담당 부서)과 연락처를 적어야 해요 */
  privacyOfficer: "최시훈",
  /** 문의를 받을 이메일. Cloudflare 이메일 라우팅으로 운영자 메일함에 전달돼요 */
  contactEmail: "help@sonnely.app",
  /** 시행일. 내용이 바뀌면 그 문서의 날짜도 맞춰 주세요 (방침은 7일 전에 알려야 해요) */
  termsDate: "2026년 12월 21일",
  privacyDate: "2027년 1월 5일",
  previousPrivacyDate: "2026년 12월 21일",
}

/**
 * 개인정보 처리를 맡기는(국외로 옮겨지는) 업체. 실제로 쓰는 업체만 남겨 주세요.
 * Sonnely는 회원 DB를 두지 않지만, 보관함 프록시 요청은 호스팅을 잠깐 거칩니다.
 */
export const PROCESSORS = [
  {
    name: "Vercel Inc.",
    country: "미국 등 Vercel 데이터센터",
    task: "웹사이트 호스팅 및 Apple Music 보관함 요청 중계(프록시)",
    items:
      "접속 기록(IP 주소, 브라우저 정보, 접속 일시); 보관함 관련 요청 처리 중 잠시 전달되는 Music User Token·요청 경로(서버에 보관하지 않음)",
    privacyUrl: "https://vercel.com/legal/privacy-policy",
  },
] as const

/** 아직 채우지 않은 [대괄호] 값이 남아 있는지 */
export const isLegalDraft = [
  ...Object.values(LEGAL),
  ...PROCESSORS.map((p) => p.country),
].some((v) => v.includes("["))
