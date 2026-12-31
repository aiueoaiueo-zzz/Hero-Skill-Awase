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

/** お金のイベントの枠：残りの金額を真ん中に大きく、達成済みを右下に小さく（docs/DECISIONS.md CD） */
function RewardProgress({ reward, paid }: { reward: { perTiming: number; capUser: number | null; capTotal: number | null }; paid: number }) {
  const left = reward.capTotal != null ? Math.max(0, reward.capTotal - paid) : null;
  return (
    <div className={`evyen ${left === 0 ? "full" : ""}`}>
      {left != null && (
        <div className="evy-left">
          <span>{left === 0 ? "総額に達しました" : "残り"}</span>
          <b>
            {fmtYen(left)}
            <small>円</small>
          </b>
        </div>
      )}
      <div className="evy-paid">
        達成済み <b>{fmtYen(paid)}円</b>
      </div>
    </div>
  );
}
