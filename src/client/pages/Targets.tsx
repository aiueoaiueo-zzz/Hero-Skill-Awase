import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { Avatar } from "../components/Avatar";
import { matchMode, MATCH_MAX, saveMatchMode } from "./Match";
import { heroMatches } from "../../shared/text";
import { Header } from "../components/Header";
import { HeroFilter, useHeroFilter } from "../components/HeroFilter";
import { HeroGrid } from "../components/HeroGrid";
import { hsJudge } from "../../shared/hs";
import { useData } from "../lib/data";
import { PROG, useBootFx } from "../lib/fx";
import type { Hero } from "../../shared/types";

/** 2. HSを使う相手の選択 */
export function Targets() {
  const { a = "" } = useParams();
  const { heroes, registered: reg } = useData();
  const attacker = heroes.find((h) => h.slug === a);
  useBootFx(true); // 登録済みの組み合わせは最初の読み込みで受け取っているので、待たずに表示できる
  if (!attacker) return <Navigate to="/" replace />;
  return (
    <>
      <Header title={`${attacker.name} で攻撃`} sub="② HSを使う側（相手）を選択" back="/" prog={PROG.step2} />
      <TargetsBody attacker={attacker} registered={new Set(reg[attacker.id] ?? [])} base="/h" match />
    </>
  );
}

/** 相手キャラの選択（検索・並び替え・登録済み／未登録）。一般向けと管理画面の公開中タブで同じものを使う */
export function TargetsBody({ attacker, registered, base, match }: { attacker: Hero; registered: Set<string>; base: string; match?: boolean }) {
  const { heroes } = useData();
  const nav = useNavigate();
  // 試合モード：相手を 3 キャラまで選んで、まとめて見る（docs/DECISIONS.md BV）
  const [on, setOn] = useState(matchMode.on);
  const [picked, setPicked] = useState<string[]>(matchMode.picked);
  // ON／OFF を切り替えたら、選んだ相手はリセットする
  const toggle = (v: boolean) => {
    matchMode.on = v;
    matchMode.picked = [];
    saveMatchMode();
    setOn(v);
    setPicked([]);
  };
  const pick = (h: Hero) =>
    setPicked((p) => {
      const n = p.includes(h.id) ? p.filter((x) => x !== h.id) : p.length >= MATCH_MAX ? p : [...p, h.id];
      matchMode.picked = n;
      saveMatchMode();
      return n;
    });
  const pickedHeroes = picked.map((id) => heroes.find((h) => h.id === id)).filter((h): h is Hero => !!h);
  const openMatch = () => nav(`${base}/${attacker.slug}/vs/${pickedHeroes.map((h) => h.slug).join("_")}`);
  const [q, setQ] = useState("");
  const f = useHeroFilter("target");
  const list = f.apply(heroes.filter((h) => heroMatches(h, q)));
  const w = list.filter((h) => registered.has(h.id));
  const wo = list.filter((h) => !registered.has(h.id));
  const to = (h: { slug: string }) => `${base}/${attacker.slug}/${h.slug}`;
  // 自分の HS のダメージ発生が、相手の HS の無敵時間に（どの場面でも）間に合わない相手（HS が不可のキャラなら出さない）
  const ng = new Set(heroes.filter((h) => hsJudge(attacker, h)?.all).map((h) => h.id));
  // 一部の場面（例：1,2回目）だけ間に合わない相手（docs/DECISIONS.md AJ）
  const partial = new Set(heroes.filter((h) => hsJudge(attacker, h)?.all === false).map((h) => h.id));
  const preload = (h: { slug: string }) => `/api/pairs/${encodeURIComponent(attacker.slug)}/${encodeURIComponent(h.slug)}`;
  const mm = match && on;
  return (
    <>
      {match && (
        // 画面の下に固定。枠のどこを押しても ON/OFF が切り替わる（キャラのアイコン・×・「見る」を除く。docs/DECISIONS.md BV）
        <div className={`matchbar ${on ? "on" : ""}`} role="switch" aria-checked={on} tabIndex={0} onClick={() => toggle(!on)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && toggle(!on)}>
          <span className="mt">⚔ 試合モード</span>
          <span className="mstate">{on ? "ON" : "OFF"}</span>
          {on && (
            <>
              <div className="mpicked">
                {[0, 1, 2].map((i) =>
                  pickedHeroes[i] ? (
                    <button
                      key={i}
                      className="mchip"
                      title={pickedHeroes[i].name}
                      onClick={(e) => {
                        e.stopPropagation();
                        pick(pickedHeroes[i]);
                      }}
                    >
                      <Avatar hero={pickedHeroes[i]} />
                      <b>×</b>
                    </button>
                  ) : (
                    <span key={i} className="mchip empty">
                      {i + 1}
                    </span>
                  ),
                )}
              </div>
              <button
                className="mopen"
                disabled={!pickedHeroes.length}
                onClick={(e) => {
                  e.stopPropagation();
                  openMatch();
                }}
              >
                見る ›
              </button>
            </>
          )}
        </div>
      )}
      <input className="search" placeholder="相手キャラを検索" value={q} onChange={(e) => setQ(e.target.value)} />
      <HeroFilter {...f} />
      {w.length > 0 && (
        <>
          <div className="sec">登録済み</div>
          <HeroGrid heroes={w} to={to} preload={preload} ng={ng} partial={partial} kind={f.kind} pick={mm ? pick : undefined} picked={mm ? picked : undefined} />
        </>
      )}
      {wo.length > 0 && (
        <>
          <div className="sec">未登録</div>
          <HeroGrid heroes={wo} to={to} preload={preload} ng={ng} partial={partial} kind={f.kind} pick={mm ? pick : undefined} picked={mm ? picked : undefined} />
        </>
      )}
      {!list.length && <div className="empty">該当するキャラがいません</div>}
      {match && <div className="targets-pad" />}
    </>
  );
}
