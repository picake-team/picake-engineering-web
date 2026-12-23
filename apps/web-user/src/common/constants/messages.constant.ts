import { createElement, Fragment } from "react";

export const PAYMENT_COMPLETE_MODAL = {
  title: "입금 완료",
  description: createElement(
    Fragment,
    null,
    "판매자에게 확인 알림이 전달되며,",
    createElement("br"),
    createElement("span", { className: "text-primary font-bold" }, "입금 확인 후 예약이 확정"),
    "돼요.",
  ),
} as const;
