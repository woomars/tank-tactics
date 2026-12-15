/** 화면 글자. 시험판은 한국어만(2단계에서 en/ja 추가). */
const ko = {
  run: '재생', pause: '정지', speed: '2배속', squad: '부대', stop: '취소', reverse: '후진',
  hintPaused: '정지 중 · 전차를 고르고 지도나 적을 눌러 명령',
  hintRunning: '진행 중 · 화면을 누르면 멈춥니다',
  pickFirst: '먼저 전차를 선택하세요',
  cantGo: '갈 수 없는 곳입니다',
  unknownEnemy: '아직 모르는 적입니다',
  win: '승리', lose: '패배', retry: '다시 하기',
  help: '시험판 규칙',
  helpLines: [
    '전차를 눌러 고르고, [부대]로 전체를 고릅니다.',
    '빈 땅을 누르면 이동만 합니다. 이동 중에는 쏘지 않습니다(포신은 보이는 적을 따라감).',
    '적을 누르면 그 적을 공격합니다. 멀면 사거리까지 접근합니다. 이동 중인 전차에 주면 이동하며 쏩니다.',
    '[재생]으로 시작하고, 진행 중 화면을 누르면 멈춰서 명령을 고칠 수 있습니다.',
    '정면은 단단하고 측면과 후면은 약합니다. 포신이 도는 시간, 숲·언덕·건물을 이용하세요.',
  ],
  start: '시작',
};
export function t(key) {
  const v = ko[key];
  if (v === undefined) throw new Error('글자 키 없음: ' + key);
  return v;
}
