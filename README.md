# 똥글이 합주단

노래를 틀면 동글동글한 단원들이 장르에 맞는 악기를 들고 나와 박자에 맞춰 연주하는 웹페이지.

실행: 이 폴더에서 `python3 -m http.server 8000` 후 http://localhost:8000 (첫 실행 때 TensorFlow.js를 CDN에서 받음)

- `dsp.js` 박자·타점·음량·음높이 분석 (곡 전체 / 마이크 실시간)
- `ai.js`, `yamnet.json` 악기·장르 인식. Google YAMNet(Apache-2.0)을 8비트로 줄인 것
- `chars.js` 캐릭터, 옷장(`STYLE`), 성격(`PERSONA`), 악기 동작(`R`)
- `sets.js` 장르별 무대 배경
- `demos.js` 브라우저에서 합성하는 연습곡
- `app.js` 편성표(`LINE`), 게스트(`GUEST`), 입퇴장, 재생, 화면 조작
- `find.js` 노래 검색(iTunes 공개 검색)과 유튜브 링크 인식
- `players.js` 유튜브·스포티파이·애플뮤직(퍼가기 플레이어 / MusicKit) 전곡 재생, 미리듣기 박자 반복, 박자 맞추기
- `config.js` 애플 개발자 토큰, 유튜브 검색 키 (비워 두면 해당 기능만 꺼짐)

립싱크 시간표: [LRCLIB](https://lrclib.net) (가사 글자는 화면에 내보내거나 저장하지 않습니다). 전곡 재생 때 마이크 소리는 기기 안에서만 분석합니다.
