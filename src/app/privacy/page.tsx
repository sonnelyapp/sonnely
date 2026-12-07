import type { Metadata } from "next"

import { Clause, Contact, Ext, Items, LegalDoc } from "@/components/legal/legal-doc"
import { LEGAL, PROCESSORS } from "@/lib/legal"

export const metadata: Metadata = {
  title: "개인정보처리방침",
  description: "Loop가 어떤 개인정보를 왜 모으고, 어떻게 보관하고 지우는지 알려드려요.",
}

export default function PrivacyPage() {
  const { serviceName: s } = LEGAL

  return (
    <LegalDoc title="개인정보처리방침" other={{ href: "/terms", label: "이용약관 보기" }}>
      <p>
        {LEGAL.operator}(이하 &ldquo;운영자&rdquo;)는 {s} 서비스(이하 &ldquo;서비스&rdquo;)를
        이용하는 분의 개인정보를 「개인정보 보호법」 등 관련 법령에 따라 보호하고, 관련 문의를 빠르게
        처리하기 위해 다음과 같이 개인정보처리방침을 둡니다.
      </p>

      <Clause title="1. 처리하는 개인정보와 목적">
        <p>운영자는 서비스에 꼭 필요한 정보만 처리하며, 아래 목적 외에는 쓰지 않습니다.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-4 font-medium">구분</th>
                <th className="py-2 pr-4 font-medium">항목</th>
                <th className="py-2 font-medium">목적</th>
              </tr>
            </thead>
            <tbody className="align-top [&_td]:py-2.5 [&_td]:pr-4 [&_tr]:border-b">
              <tr>
                <td className="whitespace-nowrap">이메일 가입</td>
                <td>이메일, 비밀번호(암호화하여 저장), 닉네임</td>
                <td>회원 식별, 로그인, 가입 확인·비밀번호 재설정 메일 발송</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">Google 로그인</td>
                <td>
                  Google 계정의 이메일, 이름, 프로필 사진 주소 (이름과 사진은 로그인 서버에만 보관되며
                  공개 프로필에 쓰지 않습니다)
                </td>
                <td>회원 식별, 로그인</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">프로필</td>
                <td>아이디(@핸들), 활동명, 소개, 프로필 사진</td>
                <td>아티스트 페이지 표시 (누구나 볼 수 있도록 공개됩니다)</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">아티스트 등록</td>
                <td>아티스트 이름, 대표 장르, 등록 일시, 권리 동의 일시</td>
                <td>곡 올리기 권한 부여, 권리 침해 신고 처리 (이름과 장르는 공개됩니다)</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">서비스 이용</td>
                <td>
                  올린 곡(음원·커버·제목·소개·장르), 재생 기록(회원이 어떤 곡을 언제 들었는지),
                  좋아요, 댓글, 팔로우, 플레이리스트(이름·소개·담은 곡·공개 여부), 알림, 신고 내용
                </td>
                <td>
                  곡 재생과 공개, 차트·루프 수 집계, 보관함·최근 들은 곡 보여 주기, 팔로우·좋아요·댓글
                  알림, 부정 재생 걸러내기, 신고 처리
                </td>
              </tr>
              <tr>
                <td className="whitespace-nowrap">자동 수집</td>
                <td>IP 주소, 브라우저·기기 정보, 접속 일시, 로그인 유지 쿠키</td>
                <td>로그인 유지, 보안과 부정 이용 방지, 오류 확인</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          곡, 댓글, 좋아요 수, 프로필, 공개로 설정한 플레이리스트는 서비스 특성상 다른 이용자에게
          공개됩니다. 비공개 플레이리스트와 알림은 본인만 볼 수 있습니다. 재생 기록은 공개되지 않으며,
          곡마다 합계(루프 수, 들은 사람 수)로만 보여집니다.
        </p>
      </Clause>

      <Clause title="2. 보유 기간과 파기">
        <Items>
          <li>
            개인정보는 회원 탈퇴 시 지체 없이 파기합니다. 다른 회원의 곡에 남은 재생 기록은 누구의
            기록인지 알 수 없도록 바꾼 뒤 그 곡의 루프 수 집계에만 남깁니다.
          </li>
          <li>
            회원이 곡을 지우면 음원·커버 파일과 그 곡의 루프 수, 좋아요, 댓글, 재생 기록이 함께
            지워집니다. 댓글은 회원이 직접 지울 수 있습니다.
          </li>
          <li>
            서비스 제공 업체의 시스템 로그와 백업에 남은 정보는 각 업체의 보관 주기에 따라 삭제됩니다.
          </li>
          <li>
            법령에 따라 보관해야 하는 정보가 있으면, 그 정보만 따로 분리해 법령이 정한 기간 동안 보관한
            뒤 파기합니다.
          </li>
          <li>전자 파일은 복구할 수 없는 방법으로 삭제합니다.</li>
        </Items>
      </Clause>

      <Clause title="3. 제3자 제공">
        <p>
          운영자는 개인정보를 제3자에게 제공하지 않습니다. 다만 법령에 근거가 있거나 수사기관이 법령에
          정한 절차에 따라 요청하는 경우에는 예외로 합니다.
        </p>
      </Clause>

      <Clause title="4. 처리 위탁과 국외 이전">
        <p>
          운영자는 서비스를 운영하기 위해 아래 업체에 개인정보 처리를 맡기고 있으며, 이 업체들은 해외에
          있어 개인정보가 국외로 이전됩니다. 개인정보는 서비스 이용 시 네트워크를 통해 수시로 전송되며,
          회원 탈퇴 또는 위탁 계약 종료 시까지 보관됩니다.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-4 font-medium">업체 (연락처)</th>
                <th className="py-2 pr-4 font-medium">국가</th>
                <th className="py-2 pr-4 font-medium">맡기는 일</th>
                <th className="py-2 font-medium">이전 항목</th>
              </tr>
            </thead>
            <tbody className="align-top [&_td]:py-2.5 [&_td]:pr-4 [&_tr]:border-b">
              {PROCESSORS.map((p) => (
                <tr key={p.name}>
                  <td>
                    {p.name}
                    <br />
                    <span className="text-xs text-muted-foreground">
                      <Ext href={p.privacyUrl}>개인정보 문의</Ext>
                    </span>
                  </td>
                  <td>{p.country}</td>
                  <td>{p.task}</td>
                  <td>{p.items}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          국외 이전을 원하지 않으면 가입하지 않거나 탈퇴할 수 있습니다. 다만 이 업체들 없이는 서비스를
          제공할 수 없어 서비스를 이용할 수 없게 됩니다.
        </p>
        <p>
          Google 로그인을 쓰면 Google LLC가 회원의 동의를 받아 이메일, 이름, 프로필 사진을 운영자에게
          보내 줍니다. 이 과정은 Google의 개인정보처리방침(
          <Ext href="https://policies.google.com/privacy" />
          )을 따릅니다.
        </p>
      </Clause>

      <Clause title="5. 이용자의 권리와 행사 방법">
        <p>
          이용자는 언제든 자신의 개인정보를 열람·정정·삭제하거나 처리 정지를 요구할 수 있습니다.
        </p>
        <Items>
          <li>프로필: 프로필 설정에서 직접 고칠 수 있습니다.</li>
          <li>곡: 곡 페이지의 &ldquo;곡 관리&rdquo;에서 고치거나 지울 수 있습니다.</li>
          <li>댓글: 내 댓글의 삭제 버튼으로 지울 수 있습니다.</li>
          <li>
            회원 탈퇴: 프로필 수정 화면 맨 아래의 &ldquo;회원 탈퇴&rdquo;에서 바로 할 수 있습니다.
          </li>
          <li>
            그 밖의 열람·삭제 요청: <Contact />로 요청하면 지체 없이 처리하고 결과를 알려드립니다.
          </li>
        </Items>
        <p>
          법정대리인이나 위임을 받은 사람을 통해서도 요청할 수 있으며, 이때는 위임장을 내야 합니다.
        </p>
      </Clause>

      <Clause title="6. 만 14세 미만 아동">
        <p>서비스는 만 14세 이상만 가입할 수 있으며, 만 14세 미만 아동의 개인정보를 받지 않습니다.</p>
      </Clause>

      <Clause title="7. 안전성 확보 조치">
        <Items>
          <li>비밀번호는 복원할 수 없는 방식으로 암호화해 저장합니다.</li>
          <li>모든 통신은 HTTPS로 암호화합니다.</li>
          <li>
            데이터베이스는 회원이 자기 정보만 읽고 고칠 수 있도록 행 단위로 접근을 제한합니다.
          </li>
          <li>관리용 비밀 키는 서버에만 두고, 접근할 수 있는 사람을 운영자로 한정합니다.</li>
        </Items>
      </Clause>

      <Clause title="8. 쿠키">
        <p>
          서비스는 로그인 상태를 유지하기 위한 쿠키만 씁니다. 광고나 행태 분석을 위한 쿠키는 쓰지
          않습니다. 브라우저 설정에서 쿠키를 막을 수 있지만, 그러면 로그인이 필요한 기능을 쓸 수
          없습니다.
        </p>
      </Clause>

      <Clause title="9. 개인정보 보호책임자">
        <Items>
          <li>성명: {LEGAL.privacyOfficer}</li>
          <li>
            연락처: <Contact />
          </li>
        </Items>
        <p>개인정보와 관련한 문의, 불만, 피해 구제는 위 연락처로 보내 주시면 빠르게 답변드립니다.</p>
      </Clause>

      <Clause title="10. 권익 침해 구제">
        <p>개인정보 침해에 대한 신고나 상담이 필요하면 아래 기관에 문의할 수 있습니다.</p>
        <Items>
          <li>
            개인정보침해신고센터: 국번 없이 118, <Ext href="https://privacy.kisa.or.kr" />
          </li>
          <li>
            개인정보분쟁조정위원회: 1833-6972, <Ext href="https://www.kopico.go.kr" />
          </li>
          <li>
            대검찰청: 국번 없이 1301, <Ext href="https://www.spo.go.kr" />
          </li>
          <li>
            경찰청: 국번 없이 182, <Ext href="https://ecrm.police.go.kr" />
          </li>
        </Items>
      </Clause>

      <Clause title="11. 방침의 변경">
        <p>
          이 방침은 {LEGAL.effectiveDate}부터 시행합니다. 내용이 바뀌면 시행 7일 전부터 서비스 안에
          알리며, 이용자에게 불리한 중요한 변경은 30일 전부터 알립니다.
        </p>
      </Clause>
    </LegalDoc>
  )
}
