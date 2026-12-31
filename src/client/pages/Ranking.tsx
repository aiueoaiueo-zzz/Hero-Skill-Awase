import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import { BADGES, EVENT_TIER_LABEL, FEATURED_BONUS, fmtPoints } from "../../shared/ranking";
import { EventBadge } from "../components/EventBadge";
import type { RankingResponse } from "../../shared/types";
import { Header } from "../components/Header";
import { NotYet, Podium } from "../components/RankBits";
import { useApi } from "../lib/api";
import { PROG, useBootFx } from "../lib/fx";
import { fmtMd } from "../lib/ui";
import { fmtYen } from "../../shared/reward";

/** ▼でたためる枠（イベント期間中の累計ランキング・通常のバッジ。docs/DECISIONS.md BU） */
function Fold({ title, open, rules, children }: { title: string; open: boolean; rules?: boolean; children: ReactNode }) {
  return (
    <details className={`box fold ${rules ? "rules" : ""}`} open={open}>
      <summary className="bt">{title}</summary>
      {children}
    </details>
  );
}

/** ランキング（イベント期間中はイベントだけ。それ以外は公開にしたもの）と、参加の注意事項・バッジの種類（docs/DECISIONS.md AM） */
export function Ranking() {
  const nav = useNavigate();
  const { data, error } = useApi<RankingResponse>("/api/ranking", { cached: true });
  // イベント期間中で合わせ賞の設定があるときの段階（下から）
  const ev = data?.mode === "event" ? data.event : null;
  const evTiers = ev?.badgeName ? (["low", "mid", "high"] as const).filter((k) => ev.tiers[k] != null).map((k) => ({ kind: k, min: ev.tiers[k]! })) : [];
  useBootFx(!!data || !!error);
  return (
    <>
      <Header title="ランキング" sub="承認された合わせで集計" back="/" prog={PROG.other} />
      {error && <div className="empty">読み込みに失敗しました</div>}
      {data && (
        <>
          {data.event && (
            <div className="box">
              <p className="bt">
                {data.event.name} ランキング
                <small className="rkperiod">
                  {fmtMd(data.event.startsOn)}
                  {data.event.startsTime && ` ${data.event.startsTime}`}〜{fmtMd(data.event.endsOn)}
                  {data.event.startsTime && " 23:59"}
                </small>
              </p>
              {data.event.reward && <p className="rkyen">もらえる金額のランキング（合わせ1件 {fmtYen(data.event.reward.perTiming)}円）</p>}
              {data.event.rows ? <Podium rows={data.event.rows} yen={!!data.event.reward} /> : data.event.reward ? <p className="notyet">まだ対象の合わせがありません</p> : <NotYet />}
            </div>
          )}
          {/* イベントのバッジ（合わせ賞）の説明はイベントランキングのすぐ下（docs/DECISIONS.md BU） */}
          {evTiers.length > 0 && (
            <div className="box rules">
              <p className="bt">イベントバッジ</p>
              <ul className="badges">
                {evTiers.map((t) => (
                  <li key={t.kind}>
                    <EventBadge label={EVENT_TIER_LABEL[t.kind]} kind={t.kind} /> イベント {fmtPoints(t.min)}pt〜
                  </li>
                ))}
              </ul>
            </div>
          )}
          {data.mode === "normal" && !data.show.total && !data.show.month && <div className="empty">ランキングは現在お休み中です</div>}
          {data.mode === "event" && (
            <div className="links">
              <button onClick={() => nav("/submit")}>＋ 投稿する</button>
            </div>
          )}
          {data.show.total && (
            <Fold open={data.mode !== "event"} title="累計ランキング">
              {data.total ? <Podium rows={data.total} /> : <NotYet />}
            </Fold>
          )}
          {data.mode === "normal" && data.show.month && (
            <div className="box">
              <p className="bt">今月のランキング</p>
              {data.month ? <Podium rows={data.month} /> : <NotYet />}
            </div>
          )}
          {data.mode === "normal" && (
            <div className="links">
              <button onClick={() => nav("/submit")}>＋ 投稿する</button>
            </div>
          )}
          <Fold open={data.mode !== "event"} title="バッジの種類" rules>
            <ul className="badges">
              {BADGES.map((b) => (
                <li key={b.name}>
                  <span className="badge">{b.name}</span> 累計 {b.min} 合わせポイント〜
                </li>
              ))}
            </ul>
          </Fold>
          <div className="box rules">
            <p className="bt">ランキング参加にあたっての注意事項</p>
            <ul>
              <li>X の ID はご自身のもののみ入力してください</li>
              {data.mode === "event" && data.event && (
                <li>イベントの対象は、最終日（{Number(data.event.endsOn.slice(5, 7))}/{Number(data.event.endsOn.slice(8))}）までに承認された合わせです</li>
              )}
              {data.mode === "event" && !data.event?.reward && <li>イベント期間中は、今週のキャラが関わる合わせ（その週に投稿したもの）が承認されると、イベントのポイントが {FEATURED_BONUS}pt 増えます</li>}
              {data.event?.reward && (
                <>
                  <li>イベント期間中に承認された合わせ1件につき {fmtYen(data.event.reward.perTiming)}円。承認された順に数えます（早い者勝ち）</li>
                  {data.event.reward.capUser != null && <li>お一人さま最大 {fmtYen(data.event.reward.capUser)}円までです</li>}
                  {data.event.reward.capUser != null && data.event.badgeName && (
                    <li>
                      {fmtYen(data.event.reward.capUser)}円まで行った人には、イベントが終わった翌日に <EventBadge label={data.event.badgeName} kind="cap" /> のバッジが付きます
                    </li>
                  )}
                  {data.event.reward.capTotal != null && <li>総額 {fmtYen(data.event.reward.capTotal)}円に達した時点で終了します</li>}
                  <li>投稿に X の ID を載せた合わせが対象です。載せた X の ID が有効で、DM を受け取れる状態であることが条件です（送金時点で満たしていない場合は対象外となります）</li>
                </>
              )}
              <li>投稿する動画は、ご自身で撮影したもの、または撮影者（友人・知人）の許可を得たもののみにしてください</li>
            </ul>
          </div>
        </>
      )}
    </>
  );
}
