// 総合テスト：ブラウザ（Playwright）で、利用者の操作どおりに画面を通して確かめる。
//   一般向け：node tests/e2e/system.cjs https://hs-awase-staging.cmps.workers.dev
//   管理画面も（ローカルの Worker だけ。ログインが省略されるため）：node tests/e2e/system.cjs http://127.0.0.1:8787 --admin
// Playwright（require("playwright")）が使える環境で動かす。データは書き換えない（--admin のときだけ、非公開→公開に戻すを 1 回する）。
const { chromium } = require("playwright");
const BASE = (process.argv[2] || "http://127.0.0.1:8787").replace(/\/+$/, "");
const ADMIN = process.argv.includes("--admin");
let fails = 0;
const ok = (c, m) => {
  if (!c) fails++;
  console.log(`${c ? "OK" : "NG"}  ${m}`);
};
const MD = /^\d{1,2}\/\d{1,2}（[日月火水木金土]）$/;

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const go = async (path) => {
    await p.goto(BASE + path);
    await p.waitForLoadState("networkidle").catch(() => {});
    await p.waitForTimeout(400);
  };
  const path = () => new URL(p.url()).pathname;
  const geo = (sel) => p.evaluate((s) => ({ hb: document.querySelector("header").getBoundingClientRect().bottom, tt: document.querySelector(s).getBoundingClientRect().top }), sel);

  // 管理画面のテスト（ローカル）では、日付の表示を確かめるためのイベントがなければ作る
  const W = ["日", "月", "火", "水", "木", "金", "土"];
  const day = (n) => new Date(Date.now() + 9 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
  const mdOf = (d) => {
    const t = new Date(d + "T00:00:00Z");
    return `${t.getUTCMonth() + 1}/${t.getUTCDate()}（${W[t.getUTCDay()]}）`;
  };
  let expectEv = null;
  if (ADMIN && !(await (await p.request.get(BASE + "/api/bootstrap")).json()).event) {
    const r = await p.request.post(BASE + "/api/admin/events", { data: { name: "総合テストのイベント", startsOn: day(-1), endsOn: day(5), goal: 10, badgeName: null, tierLow: null, tierMid: null, tierHigh: null } });
    ok(r.status() === 200, `（準備）テスト用のイベントを作る ${r.status()}`);
    expectEv = `${mdOf(day(-1))}〜${mdOf(day(5))}`;
  }
  const boot = await (await p.request.get(BASE + "/api/bootstrap")).json();
  const slug = Object.fromEntries(boot.heroes.map((h) => [h.id, h.slug]));
  const [A0, Ts] = Object.entries(boot.registered).sort((x, y) => y[1].length - x[1].length)[0];
  const A = slug[A0];
  const T = Ts.map((t) => slug[t]);

  console.log("■ トップ");
  await go("/");
  ok((await p.$$(".hgrid a, .hgrid button, .grid a, .hcard").then((x) => x.length)) > 0 || (await p.$$eval("input.search", (e) => e.length)) === 1, "キャラ一覧と検索欄がある");
  ok((await p.$$(".tlbox")).length === 0, "HSタイムラインの枠はない");
  ok((await p.$$(".infob")).length === 0 && (await p.$$(".hamb")).length === 1, "右上はメニューボタンだけ");
  const ev = await p.$$eval(".evdate", (e) => e.map((x) => x.textContent));
  ok(ev.every((t) => t.split("〜").every((d) => MD.test(d))), `イベントの日付の形 ${ev.join(" ") || "（イベントなし）"}`);
  if (expectEv) ok(ev[0] === expectEv, `イベントの日付が正しい（${ev[0]} ＝ ${expectEv}）`);

  console.log("■ メニュー");
  await p.click(".hamb");
  await p.waitForTimeout(400);
  const items = await p.$$eval(".dpanel a", (e) => e.map((a) => [a.getAttribute("href"), a.textContent.trim(), a.className]));
  ok(items.map((x) => x[0]).join(" ") === "/ /timeline /ranking /submit /about /status /operator /terms /contact https://yagitools.cloudfree.jp/compas-deck/", "項目と順番");
  ok(items[0][2].includes("cur"), "今いるページ（ホーム）の色が変わる");
  ok(await p.evaluate(() => document.body.style.overflow === "hidden"), "開いている間は後ろをスクロールしない");
  await p.mouse.click(20, 400); // 暗いところ
  await p.waitForTimeout(450);
  ok((await p.$$(".drawer")).length === 0, "暗いところを押すと閉じる");
  ok(await p.evaluate(() => document.body.style.overflow === ""), "閉じるとスクロールが戻る");
  await p.click(".hamb");
  await p.waitForTimeout(300);
  await p.click('.dhead button[aria-label="閉じる"]');
  await p.waitForTimeout(450);
  ok((await p.$$(".drawer")).length === 0, "✕で閉じる");
  for (const [to, sel] of [["/about", ".about, .box"], ["/status", "main, .box, .empty, input"], ["/operator", ".about, .box"], ["/terms", ".about, .box"], ["/contact", "textarea, form, .box"], ["/ranking", ".box, .empty"], ["/submit", "form, .box, .pick, input, select"], ["/timeline", ".tlcard, .empty"]]) {
    await p.click(".hamb");
    await p.waitForTimeout(300);
    await p.click(`.dpanel a[href="${to}"]`);
    await p.waitForTimeout(1200);
    ok(path() === to && (await p.$$(".drawer")).length === 0 && (await p.$$(sel)).length > 0, `メニュー → ${to}（中身が出る・メニューは閉じる）`);
  }
  await p.click(".hamb");
  await p.waitForTimeout(300);
  ok((await p.$eval(".dpanel a.cur", (a) => a.getAttribute("href"))) === "/timeline", "タイムラインでは「HSタイムライン」の色が変わる");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(450);
  ok((await p.$$(".drawer")).length === 0, "Esc で閉じる");

  console.log("■ 先読み（メニューを開いた時点で、ランキングと HSタイムラインを読み始める）");
  {
    const p2 = await ctx.newPage();
    await p2.goto(BASE + "/about");
    await p2.waitForLoadState("networkidle").catch(() => {});
    const seen = [];
    p2.on("request", (r) => r.url().includes("/api/") && seen.push(new URL(r.url()).pathname + new URL(r.url()).search));
    await p2.click(".hamb");
    await p2.waitForTimeout(1500);
    ok(seen.includes("/api/ranking") && seen.includes("/api/timeline?n=8&order=random"), `メニューを開くと読み始める ${JSON.stringify(seen)}`);
    seen.length = 0;
    await p2.click('.dpanel a[href="/timeline"]');
    await p2.waitForSelector(".tlcard");
    await p2.waitForTimeout(500);
    ok(!seen.some((u) => u.startsWith("/api/timeline?")), `タイムラインを開いても読み直さない ${JSON.stringify(seen)}`);
    seen.length = 0;
    await p2.click(".hamb");
    await p2.waitForTimeout(300);
    await p2.click('.dpanel a[href="/ranking"]');
    await p2.waitForSelector(".box, .empty");
    await p2.waitForTimeout(500);
    ok(!seen.includes("/api/ranking"), `ランキングを開いても読み直さない ${JSON.stringify(seen)}`);
    await p2.close();
  }

  console.log("■ ランキング");
  await go("/ranking");
  const rk = await p.$$eval(".rkperiod", (e) => e.map((x) => x.textContent));
  ok(rk.every((t) => t.split("〜").every((d) => MD.test(d))), `期間の日付の形 ${rk.join(" ") || "（イベントなし）"}`);
  if (expectEv) ok(rk[0] === expectEv, `ランキングの期間が正しい（${rk[0]}）`);
  const u = await p.$("a[href^='/u/']");
  if (u) {
    await u.click();
    await p.waitForTimeout(1500);
    ok(path().startsWith("/u/") && (await p.$$(".pcard")).length === 1, "投稿者のページが開く");
  }

  console.log("■ 詳細（組み合わせ）");
  await go(`/h/${A}/${T[0]}`);
  ok((await p.$$(".vs")).length === 1 && (await p.$$(".atabs button")).length === 5, "VS と攻撃方法のタブ");
  const cards = await p.$$(".entry");
  ok(cards.length > 0, `タイミングのカード ${cards.length} 件`);
  ok((await p.$$eval(".entry .pnum", (e) => e.map((x) => x.textContent))).every((t, i) => t === String(i + 1)), "カードの番号が 1 から順");
  ok((await p.$$eval(".entry .sdate", (e) => e.map((x) => x.textContent))).every((t) => /^\d{4}\/\d{2}\/\d{2}$/.test(t)), "承認日が yyyy/mm/dd");
  await p.click(".entry .sact.share");
  await p.waitForTimeout(800);
  const sheet = await p.evaluate(() => document.body.innerText);
  ok(sheet.includes("リンクをコピー") && sheet.includes("X"), "共有シートが開く");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(500);
  await go(`/h/${A}/${T[0]}`);
  await p.click(".entry .sact:not(.share)");
  await p.waitForTimeout(1200);
  ok(/^\/submit$/.test(path()) && /fix=/.test(p.url()), "「修正を提案」で投稿画面へ（fix=）");

  console.log("■ 共有用の短いリンク");
  const tl = await (await p.request.get(BASE + "/api/timeline?n=1")).json();
  if (tl.items[0]?.shareCode) {
    await go(`/s/${tl.items[0].shareCode}`);
    await p.waitForTimeout(1500);
    ok(p.url().includes(`#t-${tl.items[0].id}`) && (await p.$$(`#t-${tl.items[0].id}`)).length === 1, "/s/<コード> でそのタイミングが開く");
  }

  console.log("■ 試合モード");
  if (T.length >= 2) {
    await go(`/h/${A}/vs/${T.slice(0, 3).join("_")}`);
    await p.evaluate(() => window.scrollTo(0, 500));
    await p.waitForTimeout(400);
    const g = await geo(".mtabs");
    ok(Math.abs(g.tt - g.hb) <= 1.5, `タブがヘッダーのすぐ下（${g.tt.toFixed(1)} / ${g.hb.toFixed(1)}）`);
    const f = await p.$(".entry.tfold");
    if (f) {
      await f.click();
      await p.waitForTimeout(300);
      ok((await p.$$(".entry .sact.share")).length > 0, "カードを開くと共有ボタン");
    }
  }

  console.log("■ HSタイムライン");
  await go("/timeline");
  await p.waitForSelector(".tlcard");
  ok((await p.$eval(".tltabs .on", (e) => e.textContent)) === "おすすめ", "最初はおすすめ");
  for (const y of [0, 900, 2500]) {
    await p.evaluate((y) => window.scrollTo(0, y), y);
    await p.waitForTimeout(400);
    const g = await geo(".tltabs");
    ok(Math.abs(g.tt - g.hb) <= 1.5, `スクロール ${y}：タブがヘッダーのすぐ下（${g.tt.toFixed(1)} / ${g.hb.toFixed(1)}）`);
  }
  ok(await p.evaluate(() => getComputedStyle(document.querySelector(".tltabs")).backgroundColor !== "rgba(0, 0, 0, 0)"), "タブの後ろは透けない");
  ok((await p.$$(".tlcard .pnum")).length === 0, "カードに番号は出さない");
  const fabPos = async () =>
    p.evaluate(() => {
      const r = document.querySelector(".fab").getBoundingClientRect();
      const col = document.getElementById("root").getBoundingClientRect();
      return { right: Math.round(window.innerWidth - r.right), colRight: Math.round(window.innerWidth - col.right), bottom: Math.round(window.innerHeight - r.bottom), left: Math.round(r.left), vw: window.innerWidth };
    });
  const fp = await fabPos();
  ok(fp.right === fp.colRight + 14 && fp.bottom >= 14 && fp.bottom <= 30 && fp.left > fp.vw / 2 - 20, `「＋ 投稿する」は右下（右から ${fp.right}px・下から ${fp.bottom}px）`);

  const ids = await (await p.request.get(BASE + "/api/timeline")).json();
  const n0 = (await p.$$(".tlcard")).length;
  for (let i = 0; i < 6; i++) {
    await p.mouse.wheel(0, 5000);
    await p.waitForTimeout(900);
  }
  const n1 = (await p.$$(".tlcard")).length;
  ok(ids.ids.length <= 8 ? n1 === n0 : n1 > n0, `下までスクロールすると続きを読む（${n0} → ${n1}／全 ${ids.ids.length} 件）`);
  await go("/timeline");
  await p.click(".tltabs button:nth-child(2)");
  await p.waitForTimeout(1500);
  const firstNew = await p.$eval(".tlcard .tlpair", (a) => a.getAttribute("href"));
  ok(firstNew.endsWith(`#t-${ids.ids[0]}`), "新着の先頭は、いちばん新しく承認されたもの");
  const dates = await p.$$eval(".tlcard .sdate", (e) => e.map((x) => x.textContent));
  ok(dates.every((d, i) => i === 0 || d <= dates[i - 1]), "新着は新しい順");
  // 少し下まで見てから詳細へ行き、戻ると同じタブ・同じ位置
  // （押すキャラ部分は画面の中に入れておく。見えていないものを押すと、ブラウザがそこまでスクロールしてしまう）
  const link = await p.evaluateHandle(() => [...document.querySelectorAll(".tlcard .tlpair")].find((a) => a.getBoundingClientRect().top + window.scrollY > 1200));
  await link.evaluate((a) => a.scrollIntoView({ block: "center" }));
  await p.waitForTimeout(500);
  const y0 = await p.evaluate(() => window.scrollY);
  ok(y0 > 500, `少し下までスクロールした（${y0}）`);
  await link.click();
  await p.waitForTimeout(1500);
  ok(path().startsWith("/h/") && (await p.$$(".entry")).length > 0, "キャラ部分を押すと詳細へ");
  await p.goBack();
  await p.waitForTimeout(1500);
  const y1 = await p.evaluate(() => window.scrollY);
  ok((await p.$eval(".tltabs .on", (e) => e.textContent)) === "新着", "戻ると新着のタブのまま");
  ok(Math.abs(y1 - y0) < 40, `戻ると同じ位置（${y0} → ${y1}）`);
  // タブを切り替えて戻ると、それぞれのタブの位置に戻る
  await p.click(".tltabs button:nth-child(1)");
  await p.waitForTimeout(1500);
  ok((await p.evaluate(() => window.scrollY)) < 5, "おすすめに切り替えると先頭から");
  await p.evaluate(() => window.scrollTo(0, 700));
  await p.waitForTimeout(500);
  await p.click(".tltabs button:nth-child(2)");
  await p.waitForTimeout(800);
  const y2 = await p.evaluate(() => window.scrollY);
  ok(Math.abs(y2 - y1) < 40, `新着に戻すと新着の位置（${y1} → ${y2}）`);
  await p.click(".tltabs button:nth-child(1)");
  await p.waitForTimeout(800);
  const y3 = await p.evaluate(() => window.scrollY);
  ok(Math.abs(y3 - 700) < 40, `おすすめに戻すとおすすめの位置（700 → ${y3}）`);
  // おすすめをもう一度押すと先頭へ
  await p.click(".tltabs button:nth-child(1)");
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.scrollTo(0, 800));
  await p.click(".tltabs button:nth-child(1)");
  await p.waitForTimeout(1200);
  ok((await p.evaluate(() => window.scrollY)) < 5 && (await p.$$(".tlcard")).length > 0, "おすすめをもう一度押すと先頭から（混ぜ直し）");

  console.log("■ パソコンの幅");
  await p.setViewportSize({ width: 1280, height: 900 });
  await go("/timeline");
  await p.evaluate(() => window.scrollTo(0, 900));
  await p.waitForTimeout(400);
  const gd = await geo(".tltabs");
  ok(Math.abs(gd.tt - gd.hb) <= 1.5, "タブがヘッダーのすぐ下");
  const fd = await fabPos();
  ok(fd.right === fd.colRight + 14, `「＋ 投稿する」は中身の列の右下（右から ${fd.right}px／列の外 ${fd.colRight}px）`);
  await p.click(".hamb");
  await p.waitForTimeout(400);
  const pw = await p.$eval(".dpanel", (e) => e.getBoundingClientRect());
  ok(Math.round(pw.width) === 320 && Math.round(pw.right) === 1280, `メニューは右端に 320px（${Math.round(pw.width)}px）`);
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 844 });

  if (ADMIN) {
    console.log("■ 管理画面（ローカル）");
    await go("/admin");
    ok((await p.$$(".hamb")).length === 0, "管理画面にはメニューボタンを出さない");
    await go("/admin/settings");
    ok((await p.evaluate(() => document.body.innerText)).includes("右上のメニューの「概要」で表示"), "設定：説明が「右上のメニューの『概要』」");
    const boxes = await p.$$(".box");
    let resets = 0,
      previews = 0;
    for (const bx of boxes) {
      const r = await bx.$("button:has-text('初期の文面に戻す')");
      if (!r) continue;
      const ta = await bx.$("textarea");
      await ta.fill("テスト用に書き換えた文");
      await r.click();
      await p.waitForTimeout(300);
      const v = await ta.inputValue();
      const toast = await p.$eval("#toast", (e) => e.textContent).catch(() => "");
      if (v !== "テスト用に書き換えた文" && v.length > 0 && toast.includes("初期の文面を入れました")) resets++;
      const pv = await bx.$("button:has-text('プレビュー')");
      if (pv) {
        await pv.click();
        await p.waitForTimeout(200);
        if ((await bx.$$(".about .lbl")).length === 1) previews++;
      }
    }
    ok(resets === 4, `設定：「初期の文面に戻す」で初期の文面とお知らせが出る（${resets}/4 か所）`);
    ok(previews === 2, `設定：「プレビュー」で下にプレビューが出る（${previews}/2 か所）`);
    await go("/admin/settings"); // 保存していないので、読み直せば元のまま
    // イベント：日付の形（なければ作らずに飛ばす）
    await go("/admin/events");
    const evs = await p.$$eval(".evmain span:first-of-type", (e) => e.map((x) => x.textContent));
    const dated = evs.filter((t) => t.includes("〜"));
    ok(dated.length > 0 && dated.every((t) => t.split("〜").map((s) => s.replace(/・.*/, "").trim()).every((d) => MD.test(d))), `イベント：日付の形 ${dated.join(" / ") || "（イベントなし）"}`);
    if (expectEv) ok(dated.some((t) => t.startsWith(expectEv.replace("〜", " 〜 "))), "イベント：作ったイベントの日付が正しい");
    // 非公開にする → 公開に戻す
    const t = (await (await p.request.get(BASE + "/api/timeline?n=1")).json()).items[0];
    const ta = slug[t.attackerId],
      tt = slug[t.targetId];
    const TYPES = ["hs", "normal", "action", "card", "other"];
    const openEdit = async () => {
      await go(`/admin/published/h/${ta}/${tt}`);
      await p.locator(".atabs button").nth(TYPES.indexOf(t.attackType)).click();
      await p.waitForTimeout(300);
      await p.locator(".entry", { hasText: t.timingText }).first().locator("button:has-text('編集')").click();
    };
    await openEdit();
    await p.waitForTimeout(500);
    await p.click("button:has-text('非公開にする')");
    await p.waitForTimeout(1500);
    let pub = await (await p.request.get(BASE + "/api/timeline")).json();
    ok(!pub.ids.includes(t.id), "公開中：「非公開にする」で一般向けから消える");
    await openEdit();
    await p.waitForTimeout(500);
    await p.click("button:has-text('公開に戻す')");
    await p.waitForTimeout(1500);
    pub = await (await p.request.get(BASE + "/api/timeline")).json();
    ok(pub.ids[0] === t.id, "公開中：「公開に戻す」で元の場所に戻る");
  }

  ok(errs.length === 0, `画面のエラーなし ${errs.length ? JSON.stringify(errs) : ""}`);
  console.log(fails ? `\n失敗 ${fails} 件` : "\nすべて OK");
  await b.close();
  process.exit(fails ? 1 : 0);
})();
