// 15/12 thầy chốt (cả hệ thống): tiền ghi "1.700.000đ" — dấu chấm ngăn nghìn, chữ "đ" liền sau số.
export function formatMoney(amount) {
  const value = Math.round(Number(amount));
  if (amount === null || amount === "" || !Number.isFinite(value)) return "";
  return `${value < 0 ? "-" : ""}${String(Math.abs(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}đ`;
}
