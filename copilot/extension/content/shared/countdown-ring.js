// A ring that empties as the countdown runs, seconds in the middle (13/12 thầy: "như hạn mức Claude 5 giờ").
// Used by Sales "Tạo hồ sơ" (nothing created yet) and by Bảo lưu (already saved, grace period to undo).

export function renderCountdownRing(endsAt, totalSeconds) {
  const leftMs = Math.max(0, endsAt - Date.now());
  const circumference = 2 * Math.PI * 18;
  const offset = circumference * (1 - leftMs / (totalSeconds * 1000));
  return `<svg class="countdown-ring" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
      <circle class="countdown-ring-track" cx="22" cy="22" r="18"/>
      <circle class="countdown-ring-bar" cx="22" cy="22" r="18" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 22 22)"/>
      <text class="countdown-ring-number" x="22" y="27" text-anchor="middle">${Math.ceil(leftMs / 1000)}</text>
    </svg>`;
}
