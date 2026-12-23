import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ATTACK_LABEL } from "../../shared/constants";
import { blockedAttacks } from "../../shared/hs";
import { shortLink, timingLink, timingShareText } from "../../shared/share";
import type { Hero, TimelineItem, TimelineResponse } from "../../shared/types";
import { Avatar } from "../components/Avatar";
import { Header } from "../components/Header";
import { TimingCard } from "../components/TimingCard";
import { api } from "../lib/api";
import { useData } from "../lib/data";
import { PROG, useBootFx, useHeaderHeight } from "../lib/fx";
import { openShare } from "../lib/share";

type Tab = "random" | "new";
const TABS: [Tab, string][] = [
  ["random", "おすすめ"],
  ["new", "新着"],
];
/** 1 回に読む件数 */
const PAGE = 8;
/** この時間より前に読んだものは、画面を開き直したときに読み直す */
const KEEP_MS = 10 * 60 * 1000;

type Feed = { at: number; order: string[]; items: TimelineItem[]; scroll: number };
/** タブごとに読んだところを覚えておく（詳細画面から戻ったときに、同じ並びと位置に戻す） */
const memory: { tab: Tab; feeds: Partial<Record<Tab, Feed>> } = { tab: "random", feeds: {} };

const shuffle = <X,>(a: X[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/** HS タイムライン：公開中の合わせを、おすすめ（ランダム）と新着（承認の新しい順）で流す */
export function Timeline() {
  const nav = useNavigate();
  const { heroes, publicAppUrl } = useData();
  const [tab, setTab] = useState<Tab>(memory.tab);
  const fresh = (t: Tab) => {
    const f = memory.feeds[t];
    return f && Date.now() - f.at < KEEP_MS ? f : undefined;
  };
  const [feed, setFeed] = useState<Feed | undefined>(() => fresh(memory.tab));
  const [error, setError] = useState(false);
  // おすすめのタブをもう一度押したとき、混ぜ直すための番号
  const [round, setRound] = useState(0);
  const busy = useRef(false);
  // タブはスクロールしてもヘッダーのすぐ下に固定する
  const top = useHeaderHeight();
  const feedRef = useRef(feed);
  feedRef.current = feed;

  // 最初の読み込み（id の一覧と先頭の何件か）
  useEffect(() => {
    memory.tab = tab;
    const kept = fresh(tab);
    if (kept) {
      setFeed(kept);
      return;
    }
    setFeed(undefined);
    let alive = true;
    api<TimelineResponse>(`/api/timeline?n=${tab === "new" ? PAGE : 0}`).then(
      async (r) => {
        let f: Feed;
        if (tab === "new") f = { at: Date.now(), order: r.ids, items: r.items, scroll: 0 };
        else {
          const order = shuffle(r.ids);
          const { items } = await api<{ items: TimelineItem[] }>(`/api/timeline/items?ids=${order.slice(0, PAGE).join(",")}`);
          f = { at: Date.now(), order, items, scroll: 0 };
        }
        if (!alive) return;
        memory.feeds[tab] = f;
        setFeed(f);
      },
      () => alive && setError(true),
    );
    return () => {
      alive = false;
    };
  }, [tab, round]);

  // 続きを読む（下の端が見えたら）
  const more = useCallback(async () => {
    const f = feedRef.current;
    if (!f || busy.current) return;
    const loaded = new Set(f.items.map((x) => x.id));
    // 読み込んだ件数（非公開になって返ってこなかったものも含める）の続きから
    const start = f.order.findIndex((id, i) => i >= f.items.length && !loaded.has(id));
    const next = start < 0 ? [] : f.order.slice(start, start + PAGE);
    if (!next.length) return;
    busy.current = true;
    try {
      const { items } = await api<{ items: TimelineItem[] }>(`/api/timeline/items?ids=${next.join(",")}`);
      // 返ってこなかったもの（非公開になったなど）は一覧から外す
      const got = new Set(items.map((x) => x.id));
      const order = f.order.filter((id) => !next.includes(id) || got.has(id));
      const nf = { ...f, order, items: [...f.items, ...items] };
      if (memory.feeds[tab] === f) memory.feeds[tab] = nf;
      setFeed(nf);
    } catch {
      setError(true);
    } finally {
      busy.current = false;
    }
  }, [tab]);

  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = end.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && more(), { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, feed]);

  // 戻ってきたときは前の位置へ（画面の切り替えで先頭に戻されたあとに動かす）
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !feed) return;
    restored.current = true;
    if (feed.scroll > 0) requestAnimationFrame(() => window.scrollTo(0, feed.scroll));
  }, [feed]);
  useEffect(
    () => () => {
      const f = memory.feeds[memory.tab];
      if (f) f.scroll = window.scrollY;
    },
    [],
  );

  useBootFx(!!feed || error);
  const byId = new Map(heroes.map((h) => [h.id, h]));
  const rows = (feed?.items ?? [])
    .map((x) => ({ x, A: byId.get(x.attackerId), T: byId.get(x.targetId) }))
    .filter((r): r is { x: TimelineItem; A: Hero; T: Hero } => !!r.A && !!r.T && !blockedAttacks(r.A, r.T).has(r.x.attackType));
  const left = feed ? feed.order.length > feed.items.length : false;

  const pick = (t: Tab) => {
    if (t === tab) {
      // 同じタブをもう一度押したら、先頭へ（おすすめは混ぜ直す）
      window.scrollTo(0, 0);
      if (t === "random") {
        delete memory.feeds.random;
        setRound((n) => n + 1);
      }
      return;
    }
    const cur = memory.feeds[tab];
    if (cur) cur.scroll = window.scrollY;
    restored.current = false;
    setTab(t);
    window.scrollTo(0, 0);
  };

  return (
    <>
      <Header title="HSタイムライン" sub="みんなが投稿した合わせ" back="/" prog={PROG.other} />
      <div className="tabs tltabs" style={{ top }}>
        {TABS.map(([k, l]) => (
          <button key={k} className={k === tab ? "on" : ""} onClick={() => pick(k)}>
            {l}
          </button>
        ))}
      </div>
      {error && !feed && <div className="empty">読み込みに失敗しました</div>}
      {feed && !rows.length && !left && <div className="empty">まだ公開中の合わせはありません</div>}
      {rows.map(({ x, A, T }) => (
        <TimingCard
          key={x.id}
          t={x}
          num={0}
          className="tlcard"
          head={
            <Link className="tlpair" to={`/h/${A.slug}/${T.slug}#t-${x.id}`}>
              <Avatar hero={A} />
              <b>{A.name}</b>
              <span className="ar">▶</span>
              <Avatar hero={T} />
              <b>{T.name}</b>
              <span className="atk">{ATTACK_LABEL[x.attackType]}</span>
            </Link>
          }
          social={{
            share: () =>
              openShare({
                title: `${A.name} → ${T.name}｜ヒロアプ`,
                text: timingShareText({
                  attacker: A.name,
                  target: T.name,
                  attackType: x.attackType,
                  cueType: x.cueType,
                  timingText: x.timingText,
                  nickname: x.nickname,
                  supportCode: x.supportCode,
                }),
                url: x.shareCode ? shortLink(publicAppUrl, x.shareCode) : timingLink(publicAppUrl, A.slug, T.slug, x.id),
              }),
            fix: () => nav(`/submit?fix=${x.id}`),
          }}
        />
      ))}
      <div ref={end} className="tlend">
        {feed && left ? "読み込み中…" : feed && rows.length ? "すべて表示しました" : ""}
      </div>
      <button className="fab" onClick={() => nav("/submit")}>
        ＋ 投稿する
      </button>
    </>
  );
}
