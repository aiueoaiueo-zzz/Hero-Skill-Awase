import { useLayoutEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import type { AttackType } from "../../shared/constants";
import { hsJudge } from "../../shared/hs";
import type { Hero, PairResponse } from "../../shared/types";
import { shortLink, timingLink, timingShareText } from "../../shared/share";
import { Avatar } from "../components/Avatar";
import { Header } from "../components/Header";
import { PairView, tabMemory } from "../components/PairView";
import { useApi } from "../lib/api";
import { useData } from "../lib/data";
import { PROG, useBootFx } from "../lib/fx";
import { openShare } from "../lib/share";

/** 試合モードで選べる相手の数 */
export const MATCH_MAX = 3;
/** 試合モードのスイッチと選んだ相手（画面を行き来しても覚えておく。再読み込みやスマホがタブを読み込み直したときも消えないよう sessionStorage にも置く） */
const MM_KEY = "matchMode";
export const matchMode: { on: boolean; picked: string[] } = (() => {
  try {
    const v = JSON.parse(sessionStorage.getItem(MM_KEY) ?? "null");
    if (v && typeof v.on === "boolean" && Array.isArray(v.picked)) return { on: v.on, picked: v.picked.filter((x: unknown) => typeof x === "string").slice(0, MATCH_MAX) };
  } catch {
    // 保存できない環境では、画面を行き来する間だけ覚えておく
  }
  return { on: false, picked: [] };
})();
export function saveMatchMode() {
  try {
    sessionStorage.setItem(MM_KEY, JSON.stringify(matchMode));
  } catch {
    // 保存できなくても動作は続ける
  }
}

/** 合わせ可否の印（タブに出す）。自分のキャラの HS が攻撃型でない（カードが「−」）ときは出さない */
function judgeMark(A: Hero, T: Hero) {
  if (A.ngAttacks.includes("hs")) return null;
  const j = hsJudge(A, T);
  if (!j) return { cls: "ok", text: "● 可" };
  return j.all ? { cls: "ng", text: "× 不可" } : { cls: "pt", text: "▲ 一部不可" };
}

/** 試合モード：相手 3 キャラをタブで切り替えて見る（docs/DECISIONS.md BV） */
export function Match() {
  const { a = "", list = "" } = useParams();
  const { heroes } = useData();
  const A = heroes.find((h) => h.slug === a);
  const targets = list
    // 区切りは「_」。「,」は Cloudflare が %2C に書き換え、ブラウザが戻してリダイレクトが止まらなくなるため使わない（古い「,」も読めるようにしておく）
    .split(/[_,]/)
    .map((s) => heroes.find((h) => h.slug === s))
    .filter((h): h is Hero => !!h)
    .slice(0, MATCH_MAX);
  const [cur, setCur] = useState(0);
  // タブはスクロールしてもヘッダーのすぐ下に固定する（ヘッダーの高さを測る）
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    const h = document.querySelector("header");
    if (!h) return;
    const f = () => setTop(h.getBoundingClientRect().height);
    f();
    const ro = new ResizeObserver(f);
    ro.observe(h);
    return () => ro.disconnect();
  }, []);
  useBootFx(true);
  // 試合モードの画面を開いている＝試合モードは ON。URL の相手を選んだ状態にしておく
  // （直接開いた・読み込み直したときでも、← で戻ると ON のまま 3 キャラが選ばれている）
  const ids = targets.map((t) => t.id).join(",");
  useLayoutEffect(() => {
    if (!A || !ids) return;
    matchMode.on = true;
    matchMode.picked = ids.split(",");
    saveMatchMode();
  }, [A, ids]);
  if (!A || !targets.length) return <Navigate to={A ? `/h/${a}` : "/"} replace />;
  const T = targets[Math.min(cur, targets.length - 1)];
  return (
    <>
      <Header title={`${A.name} で攻撃`} sub={`試合モード：相手${targets.length}キャラ`} back={`/h/${a}`} prog={PROG.step3} />
      <div className="mtabs" style={{ top }}>
        {targets.map((t, i) => {
          const m = judgeMark(A, t);
          return (
            <button
              key={t.id}
              className={`mtab ${i === cur ? "on" : ""}`}
              onClick={() => {
                setCur(i);
                // 切り替えたら、その相手の先頭から見せる
                window.scrollTo({ top: 0 });
              }}
            >
              <Avatar hero={t} />
              <span className="mn">{t.name}</span>
              {m && <span className={`mj ${m.cls}`}>{m.text}</span>}
            </button>
          );
        })}
      </div>
      <div className="mpanel">
        <MatchPair key={T.id} A={A} T={T} />
      </div>
    </>
  );
}

/** 1 組み合わせ分（中身はいつもの詳細画面と同じ） */
function MatchPair({ A, T }: { A: Hero; T: Hero }) {
  const nav = useNavigate();
  const { publicAppUrl } = useData();
  const { data, error } = useApi<PairResponse>(`/api/pairs/${encodeURIComponent(A.slug)}/${encodeURIComponent(T.slug)}`, { cached: true });
  const key = `${A.slug}/${T.slug}`;
  const [tab, setTab] = useState<AttackType | undefined>(tabMemory.get(key));
  const select = (k: AttackType) => {
    tabMemory.set(key, k);
    setTab(k);
  };
  return (
    <>
      {error && <div className="empty">読み込みに失敗しました</div>}
      <PairView
        A={A}
        T={T}
        timings={data?.timings ?? []}
        loaded={!!data}
        tab={tab}
        onTab={select}
        videoFold
        emptyText={
          <>
            まだ情報がありません。
            <br />
            知っている方はぜひ投稿してください！
          </>
        }
        actionsTop
        actions={(x) => (
          <>
            <button
              className="sbtn"
              onClick={() =>
                openShare({
                  title: `${A.name} → ${T.name}｜ヒロアプ`,
                  text: timingShareText({ attacker: A.name, target: T.name, attackType: x.attackType, cueType: x.cueType, timingText: x.timingText, nickname: x.nickname, supportCode: x.supportCode }),
                  url: x.shareCode ? shortLink(publicAppUrl, x.shareCode) : timingLink(publicAppUrl, A.slug, T.slug, x.id),
                })
              }
            >
              共有
            </button>
            <button className="sbtn" onClick={() => nav(`/submit?fix=${x.id}`)}>
              修正を提案
            </button>
          </>
        )}
      />
    </>
  );
}
