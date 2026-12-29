import { goods } from "./economy.js";
import "./trade.css";
export function tradePanel(onClose) {
  const panel = document.createElement("dialog");
  panel.id = "barter";
  document.body.append(panel);
  let session,
    buy = true;
  function close() {
    if (!panel.open) return;
    panel.close();
    session = null;
    onClose();
  }
  panel.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  function draw(note = "") {
    const { order, brain, m, store, count, offer, trade, request, decide } =
      session;
    const trust = Math.floor(brain.trust * 100),
      r = request();
    function el(parent, tag, text, cls) {
      const element = document.createElement(tag);
      element.textContent = text;
      if (cls) element.className = cls;
      parent.append(element);
      return element;
    }
    function button(parent, text, click, disabled = false, cls = "") {
      const btn = el(parent, "button", text, cls);
      btn.disabled = disabled;
      btn.onclick = click;
      return btn;
    }
    const top = panel.scrollTop,
      scroll = panel.querySelector("section")?.scrollTop || 0;
    panel.replaceChildren();
    const head = el(panel, "header", "");
    const title = el(head, "div", "");
    el(title, "small", brain.profile.role);
    el(title, "h2", brain.name);
    el(head, "strong", "Purse  ·  Rs " + store.rupees);
    button(head, "Leave  ×", close);
    const grid = el(panel, "div", "", "exchange"),
      list = el(grid, "section", ""),
      side = el(grid, "aside", "");
    const tabs = el(list, "nav", "");
    for (const mode of [true, false])
      button(
        tabs,
        mode ? "Buy" : "Sell",
        () => {
          buy = mode;
          draw();
        },
        false,
        buy === mode ? "gold" : "",
      );
    el(tabs, "span", "Trader  ·  Rs " + m.funds);
    for (const [key, [label, , , benefit]] of Object.entries(goods)) {
      const { allowed, price } = offer(key, buy),
        row = el(list, "div", "", "lot"),
        info = el(row, "div", "");
      el(info, "b", label);
      el(
        info,
        "div",
        "You  " +
          count(key) +
          "    /    Stock  " +
          m.stock[key] +
          (benefit ? "  ·  " + benefit : ""),
      );
      button(
        row,
        buy && benefit && count(key)
          ? "Owned"
          : (buy ? "Buy" : "Sell") + "  Rs " + price,
        () => {
          if (order) {
            if (order(brain, key, price, buy, () => trade(key, buy))) close();
            return;
          }
          if (trade(key, buy))
            draw(
              (buy ? "Bought " : "Sold ") +
                label.toLowerCase() +
                " for Rs " +
                price +
                ".",
            );
        },
        !allowed,
      );
    }
    el(side, "small", "Personal trust · " + trust + "%");
    const meter = el(side, "progress", "");
    meter.max = 100;
    meter.value = trust;
    el(
      side,
      "div",
      brain.trust >= 0.75
        ? "Trusted · 10% off base prices"
        : brain.trust < 0.35
          ? "Wary · 25% surcharge"
          : "Standard prices · Discount at 75%",
    );
    el(side, "small", "Requests  ·  " + m.stage + " of 3 complete");
    function act(id, label, disabled = false) {
      button(
        side,
        label,
        () => {
          if (order && ["deliver", "gift", "help"].includes(id)) {
            if (
              order(
                brain,
                id === "help" ? "wood" : r.key,
                id === "deliver" ? r.reward : 0,
                false,
                () => decide(id),
              )
            )
              close();
            return;
          }
          if (decide(id)) draw();
        },
        disabled,
      );
    }
    if (r) {
      el(side, "h3", r.title);
      el(
        side,
        "p",
        "Bring " +
          r.n +
          " × " +
          goods[r.key][0].toLowerCase() +
          "  ·  You have " +
          count(r.key) +
          "  ·  Rs " +
          r.reward,
      );
      if (m.accepted) {
        act("deliver", "Deliver for pay", !r.ready);
        act("gift", "Give freely · Extra trust", !r.ready);
        act("withdraw", "Break promise  −12 trust");
      } else if (r.available) act("accept", "Accept request");
      else {
        el(side, "p", "Requires " + r.threshold * 100 + "% trust.");
        act("help", "Give 3 wood  +10 trust", count("wood") < 3);
      }
    } else el(side, "h3", "Thank you for all your help.");
    el(side, "small", "What I remember");
    for (const memory of m.history.slice(0, 3)) el(side, "p", memory);
    if (!m.history.length)
      el(side, "p", "Keep your promises and I’ll have more work for you.");
    const status = el(
      panel,
      "footer",
      note || "Sell supplies to earn rupees. Traders restock every 10 minutes.",
    );
    status.setAttribute("role", "status");
    list.scrollTop = scroll;
    panel.scrollTop = top;
  }
  return {
    get open() {
      return panel.open;
    },
    close,
    show(s) {
      session = s;
      buy = s.store.rupees > 0;
      draw();
      panel.showModal();
    },
  };
}
