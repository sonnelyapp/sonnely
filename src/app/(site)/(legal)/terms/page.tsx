import type { Metadata } from "next"

import { Clause, Contact, Ext, Items, LegalDoc } from "@/components/legal/legal-doc"
import { LEGAL } from "@/lib/legal"

export const metadata: Metadata = {
  title: "이용약관",
  description: "Sonnely를 이용할 때의 약속과 Apple Music 연결에 대해 알려드려요.",
}

export default function TermsPage() {
  const { serviceName: s } = LEGAL

  return (
    <LegalDoc
      title="이용약관"
      effectiveDate={LEGAL.termsDate}
      other={{ href: "/privacy", label: "개인정보처리방침 보기" }}
    >
      <Clause title="제1조 (목적)">
        <p>
          이 약관은 {LEGAL.operator}(이하 &ldquo;운영자&rdquo;)가 제공하는 {s} 서비스(이하
          &ldquo;서비스&rdquo;)를 이용할 때 운영자와 이용자 사이의 권리, 의무, 책임을 정합니다.
        </p>
      </Clause>

      <Clause title="제2조 (서비스 내용)">
        <Items ordered>
          <li>
            서비스는 Apple의 MusicKit과 Apple Music API를 이용해 Apple Music의 차트, 검색, 앨범,
            아티스트, 플레이리스트를 보여 주고 재생하는 웹·데스크톱 클라이언트입니다.
          </li>
          <li>
            서비스는 Apple Inc.가 만들거나 보증하는 서비스가 아니며, 운영자는 Apple과 제휴 관계가
            없습니다. Apple, Apple Music은 Apple Inc.의 상표입니다.
          </li>
          <li>
            곡 전체를 듣거나 내 보관함을 보려면 Apple Music을 구독 중인 Apple ID로 연결해야 합니다.
            연결하지 않으면 곡마다 미리듣기만 재생됩니다.
          </li>
          <li>
            보관함 일부 기능(특히 공식 API에 없는 수정·삭제)은 운영자 서버가 요청을 Apple 쪽으로
            중계할 수 있습니다. 자세한 처리는 개인정보처리방침을 따릅니다.
          </li>
          <li>
            Apple Music 구독, 결제, 해지, Apple ID 관리는 Apple이 제공하며 Apple의 약관(
            <Ext href="https://www.apple.com/kr/legal/internet-services/itunes/kr/terms.html" />
            )을 따릅니다. 이용자는 Apple의 이용 조건도 함께 지켜야 합니다.
          </li>
        </Items>
      </Clause>

      <Clause title="제3조 (약관의 효력과 변경)">
        <Items ordered>
          <li>이 약관은 서비스 화면에 게시하여 효력이 생깁니다.</li>
          <li>
            운영자는 관련 법령을 어기지 않는 범위에서 약관을 바꿀 수 있으며, 바꿀 때는 시행 7일
            전부터(이용자에게 불리하면 30일 전부터) 서비스 안에 알립니다.
          </li>
        </Items>
      </Clause>

      <Clause title="제4조 (콘텐츠의 권리)">
        <p>
          서비스에서 재생되는 음원, 커버 이미지, 곡 정보의 권리는 각 권리자와 Apple에 있습니다. 이용자는
          이를 개인적인 감상 목적으로만 이용해야 하며, 녹음, 복제, 재배포, 공개 상영 등 Apple Music
          이용 조건이 허락하지 않는 방법으로 이용해서는 안 됩니다.
        </p>
      </Clause>

      <Clause title="제5조 (금지 행위)">
        <Items>
          <li>서비스나 Apple Music의 보호 장치를 우회하거나 음원을 내려받으려는 행위</li>
          <li>자동화된 방법으로 서비스에 과도한 요청을 보내는 행위</li>
          <li>서비스의 정상적인 운영을 방해하는 행위</li>
        </Items>
      </Clause>

      <Clause title="제6조 (서비스의 변경과 중단)">
        <p>
          서비스는 Apple의 MusicKit·Apple Music API 및 이와 관련된 인터페이스에 기대어 동작하므로,
          Apple의 정책이나 기술이 바뀌면 기능 일부가 바뀌거나 중단될 수 있습니다. 운영자 계정·키가
          제한되면 서비스 전체가 멈출 수도 있습니다.
        </p>
      </Clause>

      <Clause title="제7조 (책임의 제한)">
        <Items ordered>
          <li>
            서비스는 무료로 제공되며, 운영자는 천재지변, Apple을 비롯한 서비스 제공 업체의 장애 등
            운영자가 막을 수 없는 사유로 생긴 손해에 대해서는 책임지지 않습니다.
          </li>
          <li>Apple Music 구독과 결제에 관한 문제는 Apple에 문의해야 합니다.</li>
          <li>다만 운영자의 고의나 중대한 과실로 생긴 손해에 대해서는 법령에 따라 책임집니다.</li>
        </Items>
      </Clause>

      <Clause title="제8조 (문의)">
        <p>
          서비스에 관한 문의는 <Contact />로 보내 주세요.
        </p>
      </Clause>

      <Clause title="제9조 (준거법과 관할)">
        <p>
          이 약관은 대한민국 법에 따라 해석하며, 서비스와 관련한 분쟁은 「민사소송법」에 따른 관할
          법원에서 해결합니다.
        </p>
      </Clause>

      <Clause title="부칙">
        <p>이 약관은 {LEGAL.termsDate}부터 시행합니다.</p>
      </Clause>
    </LegalDoc>
  )
}
