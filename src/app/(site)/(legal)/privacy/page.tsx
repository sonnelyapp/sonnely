import type { Metadata } from "next"

import { Clause, Contact, Ext, Items, LegalDoc } from "@/components/legal/legal-doc"
import { LEGAL, PROCESSORS } from "@/lib/legal"

export const metadata: Metadata = {
  title: "개인정보처리방침",
  description: "Sonnely가 어떤 정보를 다루고, Apple Music 연결 정보는 어디에 남는지 알려드려요.",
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

      <Clause title="1. 운영자가 보관하는 개인정보">
        <p>
          서비스에는 회원 가입이 없고, 운영자는 이용자의 이름, 이메일, Apple ID, 재생 기록, 보관함
          내용을 서버에 저장(보관)하지 않습니다.
        </p>
        <p>
          다만 사이트에 접속하면 호스팅 업체의 서버에 접속 기록(IP 주소, 브라우저·기기 정보, 접속
          일시)이 자동으로 남으며, 이는 보안과 오류 확인에만 쓰입니다. 또한 아래 2항처럼 일부 요청은
          처리 중에만 운영자 인프라를 거칩니다.
        </p>
      </Clause>

      <Clause title="2. Apple Music 연결과 서버 중계">
        <Items>
          <li>
            &ldquo;Apple Music 연결&rdquo;을 누르면 Apple이 직접 띄우는 창에서 Apple ID로 로그인하고
            허락하게 됩니다. 운영자는 Apple ID 비밀번호를 볼 수 없습니다.
          </li>
          <li>
            허락하면 Apple이 이 기기의 브라우저에 &ldquo;Music User Token&rdquo;(이하 토큰)을 둡니다.
            곡 재생과 카탈로그 조회는 주로 브라우저가 Apple 서버와 직접 주고받습니다.
          </li>
          <li>
            내 보관함·플레이리스트를 읽거나, Apple의 공식 API만으로는 제공되지 않는 보관함
            수정·삭제를 할 때와 가사를 볼 때, 브라우저가 토큰을 운영자의 서버({s} API)로 보내고,
            서버가 Apple 쪽으로 요청을 전달(프록시)할 수 있습니다.
            가사를 볼 때는 곡 식별자와 토큰을 보내 Apple에서 가사를 가져옵니다.
            보관함 읽기는 공식 API가 정상일 때 가능한 한 브라우저→Apple 직행을 쓰고, 장애 시에만 프록시를 씁니다.
          </li>
          <li>
            이때 처리하는 항목은 토큰, 요청 경로·방식, 곡 식별자, 필요한 요청 본문(예: 플레이리스트 이름),
            접속 IP입니다. 목적은 Apple Music 보관함 기능과 가사 기능을 서비스에서 제공하기 위함입니다.
            토큰, 보관함 내용과 가사 요청 정보는 서버에 저장하지 않으며, 해당 HTTP 요청이 끝나는 시점에
            메모리에서 사라집니다. 오류 로그에는 토큰·응답 본문을 남기지 않습니다.
          </li>
          <li>
            Apple 가사를 받을 수 없으면, 브라우저가 곡 제목과 가수 이름을 공개 가사 서비스
            LRCLIB(<Ext href="https://lrclib.net" />)에 직접 보내 가사를 찾습니다.
            이 요청은 운영자 서버를 거치지 않으며, LRCLIB은 다른 웹사이트처럼 이용자의 IP 주소를 볼 수 있습니다.
          </li>
          <li>
            컴퓨터 앱의 설정에서 &quot;듣는 곡을 프로필에 보여 주기&quot;를 켜면, 지금 듣는 곡의 제목, 가수,
            앨범 이름, 커버 주소, 곡 링크, 재생 시각을 이 컴퓨터에 설치된 Discord 앱에 전달하고, Discord가 이를
            이용자의 프로필에 표시합니다. 이 정보는 운영자 서버를 거치지 않습니다. 기본은 꺼져 있고 언제든
            끌 수 있습니다. Discord가 처리하는 정보는 Discord의 개인정보처리방침(
            <Ext href="https://discord.com/privacy">https://discord.com/privacy</Ext>)을 따릅니다.
            <p lang="en" className="mt-1.5">
              If you turn on &ldquo;Show what I&apos;m playing on my profile&rdquo; in the desktop app settings,
              Sonnely sends the song title, artist, album name, cover URL, song link, and playback timestamps to
              the Discord app on this computer. Discord displays this information on your profile. It does not
              pass through Sonnely&rsquo;s servers. This setting is off by default and you can turn it off at any
              time. <Ext href="https://discord.com/privacy">Discord&rsquo;s Privacy Policy</Ext> applies to the
              information Discord processes.
            </p>
          </li>
          <li>
            설정의 &ldquo;연결 해제&rdquo;를 누르면 이 기기에서 토큰이 지워집니다. Apple 계정 설정에서도
            {s}의 접근 권한을 거둘 수 있습니다.
          </li>
          <li>
            Apple이 처리하는 정보는 Apple의 개인정보처리방침(
            <Ext href="https://www.apple.com/kr/legal/privacy/" />
            )을 따릅니다.
          </li>
        </Items>
      </Clause>

      <Clause title="3. 기기에 저장하는 설정">
        <p>
          화면 모드(라이트·다크), 재생 화면 모드 같은 설정은 이용자 기기의 브라우저 저장소(localStorage)에만
          저장되며 운영자에게 전송되지 않습니다. 광고나 행태 분석을 위한 쿠키는 쓰지 않습니다.
        </p>
      </Clause>

      <Clause title="4. 제3자 제공">
        <p>
          운영자는 개인정보를 제3자에게 제공하지 않습니다. 다만 법령에 근거가 있거나 수사기관이 법령에
          정한 절차에 따라 요청하는 경우에는 예외로 합니다.
        </p>
      </Clause>

      <Clause title="5. 처리 위탁과 국외 이전">
        <p>
          운영자는 사이트를 운영하기 위해 아래 업체에 처리를 맡기고 있으며, 이 업체는 해외에 있어 접속
          기록이 국외로 이전됩니다. 접속 기록은 각 업체의 보관 주기에 따라 삭제됩니다.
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
      </Clause>

      <Clause title="6. 이용자의 권리와 행사 방법">
        <p>
          이용자는 언제든 자신의 개인정보 열람·정정·삭제나 처리 정지를 <Contact />로 요청할 수 있으며,
          운영자는 지체 없이 처리하고 결과를 알려드립니다.
        </p>
      </Clause>

      <Clause title="7. 개인정보 보호책임자">
        <Items>
          <li>성명: {LEGAL.privacyOfficer}</li>
          <li>
            연락처: <Contact />
          </li>
        </Items>
      </Clause>

      <Clause title="8. 권익 침해 구제">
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

      <Clause title="9. 방침의 변경">
        <p>
          이 방침은 {LEGAL.effectiveDate}부터 시행합니다. 내용이 바뀌면 시행 7일 전부터 서비스 안에
          알리며, 이용자에게 불리한 중요한 변경은 30일 전부터 알립니다.
        </p>
      </Clause>
    </LegalDoc>
  )
}
