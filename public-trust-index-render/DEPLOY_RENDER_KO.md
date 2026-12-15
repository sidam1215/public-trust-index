# Render 배포 안내

이 프로젝트는 Docker 방식으로 프런트엔드와 FastAPI 백엔드를 한 서비스에서 실행합니다.
기존 React 화면과 `/api/law-terms` 등 API 경로는 같은 도메인에서 제공됩니다.

## 배포
1. 수정된 ZIP을 압축 해제하고 GitHub 저장소에 전체 파일을 올립니다.
2. Render에서 **New + → Blueprint**를 선택하고 해당 GitHub 저장소를 연결합니다.
3. Blueprint가 `render.yaml`과 `Dockerfile`을 읽어 웹 서비스를 생성하도록 진행합니다.
4. 서비스 생성 중 환경변수 `KOREACONNECT_API_USER_KEY_ID` 입력란에 디지털융합플랫폼에서 발급받은 사용자 인증키를 입력합니다.
   - 키는 채팅창, 프런트엔드 코드, GitHub 파일에 붙여 넣지 않습니다.
   - Render 서비스의 Environment 설정에서 Secret 값으로 등록합니다.
5. 배포가 완료되면 `https://서비스주소/api/health`에 접속해 `{"ok":true}` 응답을 확인합니다.
6. 앱에서 법령용어 검색을 실행합니다.

## 참고
- `/api/law-terms`는 서버의 `KOREACONNECT_API_USER_KEY_ID` 환경변수를 읽습니다.
- 환경변수가 없으면 503 응답을 반환하도록 기존 코드가 작성되어 있습니다.
- 이 앱의 SQLite 데이터는 데모용 로컬 시드 데이터입니다. Render 무료 인스턴스의 파일은 재시작/재배포 시 초기화될 수 있습니다.
- 외부 법령용어 API의 인증 승인 여부와 실제 검색 응답은 발급키 및 외부 서비스 상태에 따라 달라지며, 배포 후 검색 테스트로 확인해야 합니다.
