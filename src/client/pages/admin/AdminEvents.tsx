import { Fragment, useEffect, useState } from "react";
import type { EventInfo, FeaturedHero, RewardPayout } from "../../../shared/types";
import { fmtYen } from "../../../shared/reward";
import { api, ApiError, useApi } from "../../lib/api";
import { useData } from "../../lib/data";
import { useBootFx } from "../../lib/fx";
import { toast, fmtMd } from "../../lib/ui";
import { ArmedButton } from "./AdminHeroes";
import { AdminLayout, adminErrorMessage, pendingTotal } from "./AdminLayout";

type Data = { events: EventInfo[]; featured: FeaturedHero[] };

/** 日本時間の今日（YYYY-MM-DD） */
const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400_000).toISOString().slice(0, 10);
const stateOf = (s: string, e: string) => {
  const t = today();
  return t < s ? { label: "予定", cls: "plan" } : t > e ? { label: "終了", cls: "done" } : { label: "表示中", cls: "live" };
};
const errText = (e: unknown) =>
  e instanceof ApiError && e.status === 409 ? "バッジを配ったイベントは削除できません（もらった人のバッジが消えるため）" :
  e instanceof ApiError ? (e.status === 400 ? "入力内容を確認してください（日付・終了日は開始日以降）" : "保存できませんでした") : "保存できませんでした";

/** 管理：イベント（期間・目標）と今週のキャラのスケジュール（docs/DECISIONS.md AL） */
export function AdminEvents() {
  const { heroes, reload } = useData();
  const pending = useApi<{ groups: { timings: unknown[] }[]; posterChanges?: unknown[] }>("/api/admin/pending");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<number | null>(null);
  useEffect(() => {
    api<Data>("/api/admin/events").then(setData, (e) => setError(e instanceof ApiError ? e.status : 0));
  }, []);
  useBootFx(!!data || error !== null);

  const run = async (fn: () => Promise<Data>, msg: string) => {
    try {
      setData(await fn());
      await reload(); // トップの表示にもすぐ反映
      toast(msg);
      return true;
    } catch (e) {
      toast(errText(e));
      return false;
    }
  };

  // イベントの追加
  const [name, setName] = useState("全組み合わせ埋めチャレンジ");
  const [es, setEs] = useState(today());
  const [ee, setEe] = useState(addDays(today(), 27));
  const [goal, setGoal] = useState("");
  // イベントのバッジ（docs/DECISIONS.md BM）
  const [bn, setBn] = useState("");
  const [tl, setTl] = useState("");
  const [tm, setTm] = useState("");
  const [th, setTh] = useState("");
  // お金のイベント（docs/DECISIONS.md CD）
  const [ry, setRy] = useState("");
  const [rcu, setRcu] = useState("");
  const [rct, setRct] = useState("");
  // 開始の時刻と詳しい内容の画像（docs/DECISIONS.md CE）
  const [st, setSt] = useState("");
  const [pu, setPu] = useState("");
  // 編集中のイベント（null なら追加）
  const [editId, setEditId] = useState<string | null>(null);
  const num = (s: string) => (s.trim() ? Number(s) : null);
  const startEdit = (e: EventInfo) => {
    setEditId(e.id);
    setName(e.name);
    setEs(e.startsOn);
    setEe(e.endsOn);
    setGoal(e.goal ? String(e.goal) : "");
    setBn(e.badgeName ?? "");
    setTl(e.tiers.low != null ? String(e.tiers.low) : "");
    setTm(e.tiers.mid != null ? String(e.tiers.mid) : "");
    setTh(e.tiers.high != null ? String(e.tiers.high) : "");
    setRy(e.reward ? String(e.reward.perTiming) : "");
    setRcu(e.reward?.capUser != null ? String(e.reward.capUser) : "");
    setRct(e.reward?.capTotal != null ? String(e.reward.capTotal) : "");
    setSt(e.startsTime ?? "");
    setPu(e.detailImage ?? "");
    setTimeout(() => document.getElementById("ev-form")?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
  };
  const saveEvent = async () => {
    const body = JSON.stringify({ name, startsOn: es, endsOn: ee, goal: num(goal), badgeName: bn.trim() || null, tierLow: num(tl), tierMid: num(tm), tierHigh: num(th), rewardYen: num(ry), rewardCapUser: num(rcu), rewardCapTotal: num(rct), startsTime: st || null, detailImage: pu.trim() || null });
    const ok = editId
      ? await run(() => api<Data>(`/api/admin/events/${editId}`, { method: "PUT", body }), "保存しました")
      : await run(() => api<Data>("/api/admin/events", { method: "POST", body }), "イベントを追加しました");
    if (ok) setEditId(null);
  };
  // お金のイベントの送金リスト（docs/DECISIONS.md CF）
  const [payId, setPayId] = useState<string | null>(null);
  // 今週のキャラの追加（1 週間ずつ。直前の予定の翌日から始まるように初期値を入れる）
  const nextStart = data?.featured.length ? addDays(data.featured[data.featured.length - 1].endsOn, 1) : today();
  const [fh, setFh] = useState("");
  const [fs, setFs] = useState("");
  const [fe, setFe] = useState("");
  useEffect(() => {
    setFs(nextStart);
    setFe(addDays(nextStart, 6));
  }, [nextStart]);

  const heroName = (id: string) => {
    const h = heroes.find((x) => x.id === id);
    return h ? h.fullName || h.name : "（削除されたキャラ）";
  };
  const count = pendingTotal(pending.data);

  return (
    <AdminLayout tab="events" pendingCount={count}>
      {error !== null && <div className="empty">{adminErrorMessage(error)}</div>}
      {data && (
        <>
          <details className="box hhelp">
            <summary>イベントの使い方</summary>
            <ul>
              <li>イベントの期間中は、トップに「開催中」の枠と進み具合（投稿がある組み合わせの数 / 目標）が出ます。期間の前後は何も出ません。</li>
              <li>今週のキャラは、期間中だけトップに表示され、キャラ選択のカードに「今週」の印が付きます。1 週間ずつ、先の分まで予約しておけます。</li>
              <li>日付は日本時間。開始日の 0 時から、終了日の 23 時 59 分まで表示されます。</li>
              <li>バッジの名前を入れると、ナイス・グッド・ベスト合わせ賞は期間中に達成したらすぐ投稿者のページに出ます。1〜3位のバッジは、イベント終了の翌日に確定します（「確定し直す」で付け直せます）。</li>
            </ul>
          </details>

          <h2 className="evh">イベント</h2>
          {data.events.length === 0 && <div className="empty">イベントはまだありません</div>}
          {data.events.map((e) => {
            const st = stateOf(e.startsOn, e.endsOn);
            return (
              <Fragment key={e.id}>
              <div className="evrow">
                <span className={`evst ${st.cls}`}>{st.label}</span>
                <div className="evmain">
                  <b>{e.name}</b>
                  <span>
                    {fmtMd(e.startsOn)}
                    {e.startsTime ? ` ${e.startsTime}` : ""} 〜 {fmtMd(e.endsOn)}
                    {e.startsTime ? " 23:59" : ""}
                    {e.goal ? `・目標 ${e.goal} タイミング` : ""}
                  </span>
                  <span>
                    {e.badgeName && e.reward
                      ? `バッジ：1人の上限まで行った人に「${e.badgeName}」`
                      : e.badgeName
                      ? `バッジ：${e.badgeName}（1〜3位／ベスト ${e.tiers.high ?? "−"}pt・グッド ${e.tiers.mid ?? "−"}pt・ナイス ${e.tiers.low ?? "−"}pt〜）`
                      : "バッジなし"}
                    {e.finalizedAt && `・確定済み（${e.badgeCount}人）`}
                  </span>
                  {e.reward && (
                    <span>
                      お金のイベント：1件 {e.reward.perTiming}円・1人 最大{e.reward.capUser ?? "なし"}{e.reward.capUser != null ? "円" : ""}・全体 {e.reward.capTotal ?? "上限なし"}{e.reward.capTotal != null ? "円" : ""}
                    </span>
                  )}
                </div>
                {st.cls === "done" && e.badgeName && (
                  <ArmedButton
                    className="sbtn"
                    label={e.finalizedAt ? "確定し直す" : "バッジを確定"}
                    armedLabel="実行"
                    onConfirm={() => run(() => api<Data>(`/api/admin/events/${e.id}/finalize`, { method: "POST" }), "バッジを確定しました")}
                  />
                )}
                {e.reward && (
                  <button className="sbtn" aria-expanded={payId === e.id} onClick={() => setPayId(payId === e.id ? null : e.id)}>
                    送金リスト
                  </button>
                )}
                <button className="sbtn" onClick={() => startEdit(e)}>
                  編集
                </button>
                <ArmedButton className="sbtn danger" label="削除" armedLabel="確定" onConfirm={() => run(() => api<Data>(`/api/admin/events/${e.id}`, { method: "DELETE" }), "削除しました")} />
              </div>
              {payId === e.id && <Payout id={e.id} />}
              </Fragment>
            );
          })}
          <div className="box evform" id="ev-form">
            <p>
              <b>{editId ? "イベントを編集" : "イベントを追加"}</b>
            </p>
            <label>
              名前
              <input className="inp" id="ev-name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <div className="evdates">
              <label>
                開始日
                <input className="inp" id="ev-start" type="date" value={es} onChange={(e) => setEs(e.target.value)} />
              </label>
              <label>
                終了日
                <input className="inp" id="ev-end" type="date" value={ee} onChange={(e) => setEe(e.target.value)} />
              </label>
            </div>
            <label>
              開始の時刻（任意。空なら開始日の 0 時から。この時刻からトップに出て、承認された合わせを数え始めます）
              <input className="inp" id="ev-time" type="time" value={st} onChange={(e) => setSt(e.target.value)} />
            </label>
            <label>
              詳しい内容の画像（任意。入れると、トップのイベントの枠を押したときにこの画像を見せます。お年玉チャレンジは /events/otoshidama-2027.jpg）
              <input className="inp" id="ev-image" inputMode="url" maxLength={300} placeholder="例：/events/〇〇.jpg" value={pu} onChange={(e) => setPu(e.target.value)} />
            </label>
            <label>
              目標のタイミング数（任意。イベント期間中に承認されたタイミングの数）
              <input className="inp" id="ev-goal" type="number" inputMode="numeric" min={1} placeholder="例：50" value={goal} onChange={(e) => setGoal(e.target.value)} />
            </label>
            <label>
              バッジの名前（任意。空ならバッジなし）
              <input className="inp" id="ev-badge" maxLength={20} placeholder="例：リリース記念イベント" value={bn} onChange={(e) => setBn(e.target.value)} />
            </label>
            <p className="evnote">
              お金のイベント（下の「1件の金額」を入れたとき）は、1人の上限まで行った人だけに「{bn.trim() || "（名前）"}」のバッジを付けます（ナイス・グッド・ベストと順位のバッジは付けません）。イベントが終わった翌日の自動処理で確定します。
              <br />
              ふつうのイベントの合わせ賞：イベントの合わせポイントで「{bn.trim() || "（名前）"} ナイス合わせ賞」「グッド合わせ賞」「ベスト合わせ賞」（空の段階は付けません。目安：1・5・15pt）。達成したらすぐもらえます。順位のバッジ：1〜3位に「{bn.trim() || "（名前）"}1位」など。イベントが終わった翌日の自動処理で確定します。どちらも投稿者のページに残ります。
            </p>
            <div className="evdates ev3">
              {(
                [
                  ["ナイス", tl, setTl, "ev-tl"],
                  ["グッド", tm, setTm, "ev-tm"],
                  ["ベスト", th, setTh, "ev-th"],
                ] as const
              ).map(([lb, v, set, id]) => (
                <label key={id}>
                  {lb}（pt 以上）
                  <input className="inp" id={id} type="number" inputMode="decimal" min={0.5} step={0.5} value={v} onChange={(e) => set(e.target.value)} />
                </label>
              ))}
            </div>
            <p className="evnote">
              お金のイベント（任意。お年玉チャレンジなど）：1件の金額を入れると、イベント期間中に承認された合わせ1件ごとに、承認された順（早い者勝ち）でその金額を数えます。ランキングは金額で並び、トップの枠に「達成済み・残り」の金額が出ます。空なら今までどおりポイントのイベントです。
            </p>
            <div className="evdates ev3">
              {(
                [
                  ["1件の金額（円）", ry, setRy, "ev-ry"],
                  ["1人の上限（円）", rcu, setRcu, "ev-rcu"],
                  ["全体の上限（円）", rct, setRct, "ev-rct"],
                ] as const
              ).map(([lb, v, set, id]) => (
                <label key={id}>
                  {lb}
                  <input className="inp" id={id} type="number" inputMode="numeric" min={1} step={1} value={v} onChange={(e) => set(e.target.value)} />
                </label>
              ))}
            </div>
            <div className="btns">
              {editId && <button onClick={() => setEditId(null)}>やめる</button>}
              <button className="primary" onClick={saveEvent}>
                {editId ? "保存" : "追加"}
              </button>
            </div>
          </div>

          <h2 className="evh">今週のキャラ</h2>
          {data.featured.length === 0 && <div className="empty">まだ予定がありません</div>}
          {data.featured.map((f) => {
            const st = stateOf(f.startsOn, f.endsOn);
            return (
              <div className="evrow" key={f.id}>
                <span className={`evst ${st.cls}`}>{st.label}</span>
                <div className="evmain">
                  <b>{heroName(f.heroId)}</b>
                  <span>
                    {fmtMd(f.startsOn)} 〜 {fmtMd(f.endsOn)}
                  </span>
                </div>
                <ArmedButton className="sbtn danger" label="削除" armedLabel="確定" onConfirm={() => run(() => api<Data>(`/api/admin/events/featured/${f.id}`, { method: "DELETE" }), "削除しました")} />
              </div>
            );
          })}
          <div className="box evform">
            <p>
              <b>今週のキャラを予約</b>
            </p>
            <label>
              キャラ
              <select className="inp" id="ft-hero" value={fh} onChange={(e) => setFh(e.target.value)}>
                <option value="">選んでください</option>
                {heroes.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.fullName || h.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="evdates">
              <label>
                開始日
                <input className="inp" id="ft-start" type="date" value={fs} onChange={(e) => setFs(e.target.value)} />
              </label>
              <label>
                終了日
                <input className="inp" id="ft-end" type="date" value={fe} onChange={(e) => setFe(e.target.value)} />
              </label>
            </div>
            <div className="btns">
              <button
                className="primary"
                onClick={async () => {
                  if (!fh) return toast("キャラを選んでください");
                  if (await run(() => api<Data>("/api/admin/events/featured", { method: "POST", body: JSON.stringify({ heroId: fh, startsOn: fs, endsOn: fe }) }), "予約しました")) setFh("");
                }}
              >
                予約
              </button>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}

/** お金のイベントの送金リスト：誰に何円送るか。10円の人も全員出す。コピーして送金の記録に使える */
function Payout({ id }: { id: string }) {
  const [d, setD] = useState<RewardPayout | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    api<RewardPayout>(`/api/admin/events/${id}/reward`).then(setD, () => setErr(true));
  }, [id]);
  if (err) return <div className="empty">送金リストを読み込めませんでした</div>;
  if (!d) return <div className="empty">読み込み中…</div>;
  const text = ["X の ID\t件数\t金額（円）", ...d.rows.map((r) => `@${r.xId}\t${r.count}\t${r.yen}`), `合計\t\t${d.paid}`].join("\n");
  return (
    <div className="box payout">
      <p>
        <b>送金リスト</b>（{d.people}人・合計 {fmtYen(d.paid)}円。承認された順に数えた今の金額。期間が終わるまでは増えます）
      </p>
      {d.rows.length === 0 ? (
        <div className="empty">まだ対象の合わせがありません</div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>X の ID</th>
              <th>件数</th>
              <th>金額</th>
            </tr>
          </thead>
          <tbody>
            {d.rows.map((r) => (
              <tr key={r.xId}>
                <td>
                  <a href={`https://x.com/${encodeURIComponent(r.xId)}`} target="_blank" rel="noopener noreferrer">
                    @{r.xId}
                  </a>
                </td>
                <td>{r.count}件</td>
                <td>{fmtYen(r.yen)}円</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="btns">
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              toast("コピーしました（表計算に貼り付けられます）");
            } catch {
              toast("コピーできませんでした");
            }
          }}
        >
          リストをコピー
        </button>
      </div>
    </div>
  );
}
