import { Link, useNavigate } from "react-router";
import { blockedAttacks } from "../../shared/hs";
import { formatCue } from "../../shared/text";
import type { TimelineResponse } from "../../shared/types";
import { useApi } from "../lib/api";
import { useData } from "../lib/data";
import { Avatar } from "./Avatar";

/** トップ画面の HS タイムラインの枠：新着 3 件と「すべて見る」（ランキングの枠と同じ作り） */
export function TimelineBox() {
  const nav = useNavigate();
  const { heroes } = useData();
  const { data } = useApi<TimelineResponse>("/api/timeline?n=6", { cached: true });
  if (!data) return null;
  const byId = new Map(heroes.map((h) => [h.id, h]));
  const rows = data.items
    .map((x) => ({ x, A: byId.get(x.attackerId), T: byId.get(x.targetId) }))
    .filter((r) => r.A && r.T && !blockedAttacks(r.A, r.T).has(r.x.attackType))
    .slice(0, 3);
  if (!rows.length) return null;
  return (
    <div className="rankbox tlbox" role="link" tabIndex={0} onClick={() => nav("/timeline")} onKeyDown={(e) => e.key === "Enter" && nav("/timeline")}>
      <div className="rb-head">
        <b>📺 HSタイムライン</b>
        <Link to="/timeline" onClick={(e) => e.stopPropagation()}>
          すべて見る ›
        </Link>
      </div>
      {rows.map(({ x, A, T }) => (
        <Link key={x.id} className="tlrow" to={`/h/${A!.slug}/${T!.slug}#t-${x.id}`} onClick={(e) => e.stopPropagation()}>
          <span className="pair">
            <Avatar hero={A!} />
            <b>{A!.name}</b>
            <span className="ar">▶</span>
            <Avatar hero={T!} />
            <b>{T!.name}</b>
          </span>
          <span className="tx">{formatCue(x.cueType, x.timingText)}</span>
        </Link>
      ))}
    </div>
  );
}
