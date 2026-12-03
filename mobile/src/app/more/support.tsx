import { router } from 'expo-router'
import { Text } from '../../components/Text'
import { InfoBlock, SubPageLayout } from '../../components/SubPageLayout'
import { CONTACT_EMAIL, openContactMail } from '../../lib/links'

/** 자주 묻는 질문. 답은 문장마다 줄을 바꿈 (서비스 지역 안내 화면과 같은 기준) */
const FAQ_ITEMS: { question: string; answer: string }[] = [
  {
    question: '왜 혼잡 예측이 안 나오나요?',
    answer:
      '혼잡 예측은 서울 마포구 급속 충전소만 제공해요.\n' +
      '다른 지역은 이동 시간과 충전기 현재 상태로 추천해요.',
  },
  {
    question: '예측이 실제와 달라요.',
    answer:
      '혼잡도와 예상 대기 시간은 과거 이용 기록으로 계산한 예측값이에요.\n' +
      '그날의 상황에 따라 실제와 다를 수 있어요.',
  },
  {
    question: '위치 권한을 꼭 허용해야 하나요?',
    answer:
      '허용하지 않아도 쓸 수 있어요.\n' +
      '위치는 앱을 쓰는 동안에만 확인해요.\n' +
      '거부하면 마포구 안의 기본 위치(합정역 근처)를 기준으로 추천해요.',
  },
  {
    question: '충전기 상태가 실제와 달라요.',
    answer:
      '충전기 상태는 공공 데이터를 받아 보여 줘요.\n' +
      '데이터가 늦게 바뀌거나 현장과 다를 수 있어요.',
  },
]

// 더보기 > 고객 지원. 웹 /support와 같은 역할이지만 FAQ는 지금 앱 기능에 맞춘 문구
// 웹 페이지는 App Store · Play에 등록한 지원 주소라 그대로 둠
export default function SupportScreen() {
  return (
    <SubPageLayout title="고객 지원">
      <Text className="font-medium text-sm leading-[21px] text-text-secondary">
        EV Flow는 전기차 충전소의 혼잡도를 미리 예측해 덜 붐비는 충전소를 추천해요.{'\n'}
        대학생 팀 flow가 캡스톤 프로젝트로 만든 서비스예요.
      </Text>
      <InfoBlock title="문의">
        이용 중 불편한 점이나 궁금한 점은 메일로 보내 주세요.{'\n'}
        작은 팀이 운영해서 답변까지 며칠 걸릴 수 있어요.
      </InfoBlock>
      <Text className="font-medium text-sm text-brand-primary underline" onPress={openContactMail}>
        {CONTACT_EMAIL}
      </Text>
      {FAQ_ITEMS.map(({ question, answer }) => (
        <InfoBlock key={question} title={`Q. ${question}`}>
          {answer}
        </InfoBlock>
      ))}
      <InfoBlock title="더 알아보기">
        지역마다 볼 수 있는 정보와 개인정보 처리 방식을 안내해요.
      </InfoBlock>
      <Text
        className="font-medium text-sm text-brand-primary underline"
        onPress={() => router.push('/more/service-area')}
      >
        서비스 지역 안내 보기
      </Text>
      <Text
        className="font-medium text-sm text-brand-primary underline"
        onPress={() => router.push('/more/privacy')}
      >
        개인정보 처리방침 보기
      </Text>
    </SubPageLayout>
  )
}
