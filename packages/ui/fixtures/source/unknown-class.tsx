const BASE = 'bg-secondary'
const TONES = { quiet: 'bg-tertiary' }

export const UnknownClass = () => (
  <p className="bg-primary">
    <span className={BASE}>저장</span>
    <span className={TONES.quiet}>취소</span>
  </p>
)
