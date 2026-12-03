// AX팀 참가자 명단 (PRD 1.2). 운영자는 플레이어도 겸한다.
export const ROSTER = [
  '김수현', '김민지', '김승형', '박희덕', '서보라', '신지아', '원전환',
  '정문원', '조이레', '최윤지', '구경민', '정재은', '오수정', '최지은',
] as const

export const ADMIN_NAME = '신지아'
/** 운영 화면을 같이 쓰는 사람 (서버가 켜질 때마다 DB 의 is_admin 을 이 명단에 맞춘다) */
export const ADMINS: readonly string[] = [ADMIN_NAME, '서보라']
