// 📱 휴대폰·태블릿처럼 터치로만 쓰는 기기인지.
// 마우스나 트랙패드가 하나라도 붙어 있으면 (터치 노트북, 키보드 붙인 아이패드) 마을 그대로.
// 주소 뒤에 ?phone 을 붙이면 PC 에서도 휴대폰 화면을 볼 수 있다 (?phone=0 은 반대).
export const isPhone: boolean = (() => {
  try {
    const q = new URLSearchParams(window.location.search)
    if (q.has('phone')) return q.get('phone') !== '0'
    return window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches
  } catch {
    return false
  }
})()
