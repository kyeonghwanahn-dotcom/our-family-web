# OUR FAMILY — 가족 전용 홈페이지
감사 커뮤니티와 독립된 Next.js + Supabase 프로젝트입니다. 동일한 GitHub 저장소 또는 기존 커뮤니티 Supabase 프로젝트에 덮어쓰지 마세요.

## 1. 새 Supabase 프로젝트
1. https://supabase.com/dashboard 에서 New project를 선택하여 이름을 our-family로 만듭니다.
2. 새 프로젝트의 SQL Editor에서 전달된 our-family-setup.sql 전체를 한 번 실행합니다. (정책 중복을 막기 위해 같은 스크립트 반복 실행 금지)
3. Authentication > Providers/Sign In > Email에서 이메일 회원가입 및 이메일 확인(Confirm email)을 활성화하세요.
4. 프로젝트 Connect 또는 Settings > API Keys에서 프로젝트 URL과 공개 anon/publishable 키를 확인합니다. service_role/secret key는 브라우저 환경 변수에 절대 넣지 않습니다.

## 2. GitHub/Vercel
1. https://github.com/new 에서 새 private 저장소 our-family-web을 만들고, ZIP을 풀어 내용물을 저장소 루트에 업로드합니다. 기존 기독교 커뮤니티 저장소에 업로드하지 마세요. ZIP 파일 자체가 아닌 내부 폴더 및 파일을 올립니다.
2. https://vercel.com/new 에서 새 GitHub 저장소를 Import합니다. Framework: Next.js. Environment Variables에 NEXT_PUBLIC_SUPABASE_URL과 NEXT_PUBLIC_SUPABASE_ANON_KEY를 입력합니다.
3. Deploy. 생성된 고정 운영 URL(예: our-family-web.vercel.app)을 확인합니다.
4. Supabase Authentication > URL Configuration에 실제 고정 운영 URL을 Site URL과 Redirect URLs에 등록합니다.
5. 환경 변수를 수정했으면 Vercel 재배포를 실행합니다.

## 3. 첫 관리자 지정
홈페이지에서 본인 이메일로 가입하고 인증 메일 링크를 확인한 뒤 로그인합니다. 화면에 승인 대기가 표시됩니다. 새 가족용 Supabase SQL Editor에서 다음 문장을 본인의 실제 이메일로 수정해 1번 실행하세요.
```sql
update public.family_members
set status='approved', role='admin'
where lower(email)=lower('my-email@example.com');
```
홈페이지에서 승인 상태 확인을 누릅니다. 이후 가족 관리 메뉴에서 실제 인증 이메일을 확인하여 가족을 승인하거나 차단합니다. 가입만 한 외부인은 게시판/사진/채팅을 읽을 수 없습니다. 관리자 외에는 회원 이메일을 조회할 수 없습니다.

## 4. 사용
- 가족 자유게시판, 사진첩, 영상첩, 편지, 일기, 일정, 여행, 기념일
- 좋아요, 댓글/답글, 본인 게시글 수정·삭제, 관리자의 게시글 삭제
- 가족 채팅은 3초 자동 갱신(최근 100건); 게시판은 15초 자동 갱신
- 일정 게시글 날짜가 다가오는 일정에 표시됨; 관리자에서 귀국 예정일 설정
- 사진/영상 게시글 당 한 첨부파일, 파일 최대 50MB. 비공개 버킷 및 5분 유효 서명 URL 사용. 이미 발급된 서명 URL은 권한 차단 뒤에도 최대 유효기간 동안 작동할 수 있으므로 외부 공유 금지.
- 모바일 홈 화면에 추가: Safari 공유 > 홈 화면에 추가 / Chrome 메뉴 > 홈 화면에 추가. 오프라인 데이터 캐시는 제공하지 않습니다.
- 비밀번호 재설정, 푸시 알림, 무제한 사진·영상 보관, 데이터 백업은 현재 버전에서 별도로 제공되지 않습니다. 용량/전송량은 Supabase 요금제에 따릅니다. 이메일 발송 제한 시 SMTP 설정이 필요할 수 있습니다.

## 5. 개인정보 보호
실제 가족의 인증 이메일을 반드시 확인한 뒤 승인하세요. 공개 가입 요청을 받더라도 승인하지 않은 사람의 데이터 접근은 Supabase RLS로 막도록 설계되었습니다. 초기 운영 전에 테스트 계정 3개(관리자, 승인 가족, 미승인 계정)로 게시물/사진/채팅 접근 차단을 직접 검증하세요. 계정 비밀번호 및 서비스 비밀키를 공유하지 마세요.
배경 이미지는 이전 커뮤니티 제작 과정에서 만든 AI 풍경 이미지를 재사용하였습니다.
