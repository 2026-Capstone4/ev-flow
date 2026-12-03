import { Text } from '../../components/Text'
import { InfoBlock, SubPageLayout } from '../../components/SubPageLayout'
import { CONTACT_EMAIL, openContactMail } from '../../lib/links'

/** 시행일. 내용을 바꾸면 이 날짜도 바꿈 (웹 PrivacyPage와 같은 날짜) */
const EFFECTIVE_DATE = '2026년 12월 2일'

// 더보기 > 개인정보 처리방침. 웹 frontend/src/pages/PrivacyPage.tsx와 같은 내용이라 한쪽을 고치면 다른 쪽도 같이 고침
// 웹 페이지는 App Store · Play에 등록한 처리방침 주소라 그대로 둠
export default function PrivacyScreen() {
  return (
    <SubPageLayout title="개인정보 처리방침">
      <Text className="font-medium text-sm leading-[21px] text-text-secondary">
        팀 flow는 EV Flow 앱 · 웹(evflowkr.app)을 운영하면서 아래처럼 개인정보를 처리해요.{'\n'}
        회원가입이 없고, 서비스에 꼭 필요한 정보만 사용해요.
      </Text>
      <InfoBlock title="1. 처리하는 개인정보 항목">
        · 위치 정보(위도 · 경도): 충전소 추천 · 길찾기를 요청할 때만 사용해요.{'\n'}· 접속 기록: IP
        주소, 접속 시각, 요청 경로와 결과 코드, 브라우저 · 기기 정보.{'\n'}
        서버가 접속할 때마다 자동으로 남기는 기록이에요.{'\n'}· 앱 이용 기록(앱만): 앱 설치 · 실행
        시각, 본 화면 이름, 길찾기 버튼을 누른 기록, 기기 종류 · OS 버전 · 앱 버전, 앱이 만든 무작위
        식별자.{'\n'}
        위치 · 검색어는 이용 기록에 넣지 않아요.{'\n\n'}
        회원가입이 없어 이름 · 연락처 · 이메일을 받지 않아요.{'\n'}
        광고 식별자를 쓰지 않고, 다른 앱 · 웹사이트에서의 활동을 추적하지 않아요.
      </InfoBlock>
      <InfoBlock title="2. 처리 목적">
        · 가까운 충전소 추천{'\n'}· 충전소까지 이동 시간 · 경로 계산{'\n'}· 서비스 안정 운영 (과다
        호출 제한, 오류 확인){'\n'}· 서비스 개선을 위한 이용 통계 (재방문 · 기능 사용 분석)
      </InfoBlock>
      <InfoBlock title="3. 위치정보 처리">
        · 앱을 켤 때와 현재 위치 버튼을 누를 때 위치를 확인하고, 권한을 허용했다면 앱을 쓰는 동안
        위치를 따라가요.{'\n'}
        앱을 쓰지 않을 때(백그라운드) 위치를 확인하지 않아요.{'\n'}· 위치 권한을 허용하지 않아도 쓸
        수 있어요.{'\n'}
        이때는 마포구 안의 기본 위치(합정역 근처)를 기준으로 추천해요.{'\n'}· 위치는 추천 · 길찾기
        요청의 본문에 담아 암호화된 연결(HTTPS)로 서버에 보내요.{'\n'}· 서버는 이동 시간과 경로를
        계산하려고 출발 위치와 충전소 위치를 카카오모빌리티 길찾기 API에 전달해요.{'\n'}· 서버는
        위치를 접속 기록 · 서버 로그 · 데이터베이스 어디에도 저장하지 않아요.{'\n'}· 상태 이상
        충전기 화면은 처음 보여 줄 구를 고를 때만 위치를 쓰고, 서버로 보내지 않아요.
      </InfoBlock>
      <InfoBlock title="4. 보유 기간">
        · 접속 기록: 서버 구성 요소마다 최대 30MB를 넘으면 오래된 기록부터 자동으로 지워져요.{'\n'}·
        과다 호출 제한용 IP 횟수: 60초 뒤 자동으로 지워져요.{'\n'}· 앱 이용 기록: 1년 동안 보관하고,
        기간이 지난 기록은 분석 서비스가 차례로 지워요.{'\n'}· 위치 정보: 저장하지 않아요.
      </InfoBlock>
      <InfoBlock title="5. 외부 서비스 이용 (제3자 제공 · 처리 위탁)">
        · 카카오모빌리티: 출발 위치와 목적지 충전소 위치를 보내 경로와 이동 시간을 계산해요.{'\n'}·
        네이버클라우드(지도 표시): 지도를 불러올 때 기기가 네이버클라우드 서버에 접속해요. 위치
        정보는 보내지 않아요.{'\n'}· Amazon Web Services(서울 리전): 서비스 서버와 접속 기록을
        보관하는 서버 호스팅이에요.{'\n'}· PostHog(앱 이용 통계): 앱 이용 기록을 보관하고 분석해요.
        {'\n\n'}위 경우 외에는 개인정보를 다른 곳에 제공하지 않아요.
      </InfoBlock>
      <InfoBlock title="6. 개인정보의 국외 이전">
        · 이전받는 자: PostHog, Inc. (미국){'\n'}· 이전 항목: 1번의 앱 이용 기록{'\n'}· 시기와 방법:
        앱을 쓰는 동안 암호화된 연결(HTTPS)로 수시로 보내요.{'\n'}· 목적과 보유 기간: 이용 통계, 1년
        동안 보관 (기간이 지난 기록은 차례로 지워요){'\n'}
        국외 이전을 원하지 않으면 앱을 지워 주세요. 앱을 지우면 더 보내지 않아요.
      </InfoBlock>
      <InfoBlock title="7. 기기에 저장하는 정보">
        · 앱: 처음 사용법 안내를 봤는지 여부와 이용 통계용 무작위 식별자를 기기 안에 저장해요.{'\n'}
        무작위 식별자는 이름 · 연락처 · 광고 식별자와 연결하지 않아요.{'\n'}· 웹: 처음 사용법 안내를
        봤는지 여부와 마지막으로 받은 충전소 목록을 브라우저 저장소에 저장해요.{'\n'}
        앱을 지우거나 브라우저 저장 데이터를 지우면 함께 지워져요.
      </InfoBlock>
      <InfoBlock title="8. 이용자의 권리와 행사 방법">
        위치 권한은 기기 설정에서 언제든 끌 수 있어요.{'\n'}
        개인정보 처리에 관한 열람 · 삭제 등의 요청이나 문의는 아래 메일로 보내 주세요.
      </InfoBlock>
      <Text className="font-medium text-sm text-brand-primary underline" onPress={openContactMail}>
        {CONTACT_EMAIL}
      </Text>
      <InfoBlock title="9. 개인정보 보호책임자">
        · 보호책임자: 김무겸{'\n'}· 연락처: {CONTACT_EMAIL}
        {'\n'}· 운영: 팀 flow
      </InfoBlock>
      <InfoBlock title="10. 시행일과 변경">
        이 방침은 {EFFECTIVE_DATE}부터 시행해요.{'\n'}
        내용이 바뀌면 이 화면과 웹 처리방침 페이지에 알려 드려요.
      </InfoBlock>
    </SubPageLayout>
  )
}
