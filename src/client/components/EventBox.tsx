import { useNavigate } from "react-router";
import { useData } from "../lib/data";
import { Avatar } from "./Avatar";
import { fmtMd } from "../lib/ui";
import { fmtYen } from "../../shared/reward";

/** トップ：開催中のイベントと今週のキャラ（docs/DECISIONS.md AL）。どちらもなければ何も出さない */
export function EventBox() {
  const { event, featured, heroes } = useData();
  const nav = useNavigate();
  const feat = featured.map((f) => ({ ...f, hero: heroes.find((h) => h.id === f.heroId) })).filter((f) => f.hero);
  if (!event && !feat.length) return null;
  const pct = event?.goal ? Math.min(100, Math.round((event.filled / event.goal) * 100)) : null;
  // 目標に届いたら「目標達成！」。そのあとも集まった数は増えていく（docs/DECISIONS.md BP）
  const done = !!event?.goal && event.filled >= event.goal;
  return (
    <section className="evbox" aria-label="開催中のイベント">
      {event && (
        <div className="evtop">
          <span className="evlive">開催中</span>
          <b className="evname">{event.name}</b>
          <span className="evdate">
            {fmtMd(event.startsOn)}〜{fmtMd(event.endsOn)}
          </span>
        </div>
      )}
      {/* お金のイベント：今までに配った金額と、残り（docs/DECISIONS.md CD） */}
      {event?.reward && <RewardProgress reward={event.reward} paid={event.paid ?? 0} />}
      {event && !event.reward && (
        <div className={`evprog ${done ? "done" : ""}`}>
          <div className="evnum">
            イベント中に集まったタイミング <b>{event.filled}</b>
            {event.goal ? (
              <span className="evgoal">
                {" "}/ 目標 {event.goal}
                {done && <span className="evdone">目標達成！</span>}
              </span>
            ) : (
              ""
            )}
          </div>
          {pct !== null && (
            <div className="evbar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ width: `${pct}%` }} />
            </div>
          )}
        </div>
      )}
      {feat.length > 0 && (
        <div className="evfeat">
          <div className="evheroes">
            <span className="evlabel">今週のキャラ</span>
            {feat.map((f) => (
              <button key={f.heroId} className="evhero" onClick={() => nav(`/h/${f.hero!.slug}`)}>
                <Avatar hero={f.hero} />
                <span>
                  <b>{f.hero!.fullName || f.hero!.name}</b>
                  <small>
                    {fmtMd(f.startsOn)}〜{fmtMd(f.endsOn)}
                  </small>
                </span>
              </button>
            ))}
          </div>
          <p className="evhint">このキャラが自分でも相手でもOK。知ってるHS合わせを投稿すると、イベントポイントがプラス！</p>
        </div>
      )}
    </section>
  );
}

/** お金のイベントの進み具合：達成済みの金額・残りの金額・バー。全体の上限に届いたら「終了」 */
function RewardProgress({ reward, paid }: { reward: { perTiming: number; capUser: number | null; capTotal: number | null }; paid: number }) {
  const cap = reward.capTotal;
  const left = cap != null ? Math.max(0, cap - paid) : null;
  const pct = cap ? Math.min(100, Math.round((paid / cap) * 100)) : null;
  const full = left === 0;
  return (
    <div className={`evyen ${full ? "full" : ""}`}>
      <div className="evy-rule">
        合わせ1件につき <b>{fmtYen(reward.perTiming)}円</b>
        {reward.capUser != null && <span>（お一人さま最大 {fmtYen(reward.capUser)}円）</span>}
      </div>
      <div className="evy-nums">
        <div>
          <span>達成済み</span>
          <b>
            {fmtYen(paid)}
            <small>円</small>
          </b>
        </div>
        {left != null && (
          <div className="left">
            <span>{full ? "総額に達しました" : "残り"}</span>
            <b>
              {fmtYen(left)}
              <small>円</small>
            </b>
          </div>
        )}
      </div>
      {pct !== null && (
        <>
          <div className="evbar evy-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="達成済みの金額">
            <i style={{ width: `${pct}%` }} />
          </div>
          <div className="evy-cap">総額 {fmtYen(cap!)}円{full ? "・終了しました" : ""}</div>
        </>
      )}
    </div>
  );
}
