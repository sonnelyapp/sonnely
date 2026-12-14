/**
 * 우리 서버의 요청 검사(Origin·데스크톱 세션)가 막은 403 에 붙는 헤더.
 * Apple 이 준 403(로그인 문제)과 가려서, 이 403 으로는 Apple 연결을 끊지 않아요.
 */
export const GUARD_HEADER = "X-Sonnely-Guard"
