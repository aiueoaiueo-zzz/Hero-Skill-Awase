import { useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { useData } from "../lib/data";
import { isXId, normalizeXId } from "../../shared/ranking";
import { CUE_LABEL, type CueType } from "../../shared/constants";
import { formatCue } from "../../shared/text";
import { fmtDate } from "../lib/ui";
import { SupportCodeButton } from "./SupportCode";
import { PostVideo } from "./PostVideo";
import { UseButton } from "./UseButton";

export type TimingCardData = {
  cueType: CueType;
  timingText: string;
  note: string | null;
  videoUrl: string | null;
  nickname: string | null;
  badge?: string | null;
  supportCode: string | null;
  reviewedAt: string | null;
  /** 「使った」の数（一般向けの画面だけ。docs/DECISIONS.md BZ） */
  uses?: number;
  id?: string;
};

/**
 * 投稿者の表示。X の ID なら「@ID」で投稿者ページへのリンク（古い投稿の自由入力の名前はそのまま）。
 * 管理画面では、管理画面から離れないよう、一般向けの投稿者ページを新しいタブで開く
 */
export function Poster({ nickname, badge }: { nickname: string; badge?: string | null }) {
  const id = normalizeXId(nickname);
  const { pathname } = useLocation();
  const { publicAppUrl } = useData();
  const admin = pathname.startsWith("/admin");
  return isXId(id) ? (
    <>
      {admin ? (
        <a className="nick" href={`${publicAppUrl.replace(/\/+$/, "")}/u/${encodeURIComponent(id)}`} target="_blank" rel="noopener noreferrer" title="一般向けの投稿者ページを新しいタブで開く">
          @{id}
        </a>
      ) : (
        <Link className="nick" to={`/u/${id}`}>
          @{id}
        </Link>
      )}
      {badge && <span className="badge">{badge}</span>}
    </>
  ) : (
    <span className="nick">{nickname}</span>
  );
}

export function Who({ nickname, supportCode, badge }: { nickname: string | null; supportCode: string | null; badge?: string | null }) {
  if (!nickname && !supportCode) return null;
  return (
    <div className="foot who">
      {nickname && (
        <span>
          投稿者：<Poster nickname={nickname} badge={badge} />
        </span>
      )}
      {supportCode && <SupportCodeButton code={supportCode} />}
    </div>
  );
}

/** 詳細画面のタイミングカード（試作版 pointCard を移植） */
export function TimingCard({ t, num, actions, actionsTop, id, flash, className, videoFold }: { t: TimingCardData; num: number; actions?: ReactNode; actionsTop?: boolean; id?: string; flash?: boolean; className?: string; videoFold?: boolean }) {
  // 試合モード：目印・タイミング・備考だけを出し、カードのタップで動画・投稿者・ボタンを開閉する（三角は出さない。docs/DECISIONS.md BV）
  const [open, setOpen] = useState(false);
  const shut = videoFold && !open;
  return (
    <div
      className={`entry ${flash ? "flash" : ""} ${videoFold ? "tfold" : ""} ${shut ? "shut" : ""} ${className ?? ""}`}
      id={id}
      onClick={videoFold ? (e) => { if (!(e.target as HTMLElement).closest(".tbody, .tacts")) setOpen((o) => !o); } : undefined}
      // 読み上げ（VoiceOver・TalkBack）とキーボードでも開閉できるように、ボタンとして扱う
      role={videoFold ? "button" : undefined}
      tabIndex={videoFold ? 0 : undefined}
      aria-expanded={videoFold ? open : undefined}
      onKeyDown={
        videoFold
          ? (e) => {
              if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                setOpen((o) => !o);
              }
            }
          : undefined
      }
    >
      <div className="thead">
        <span className="pnum">{num}</span>
        <span className="chip">目印：{CUE_LABEL[t.cueType] || "その他"}</span>
        {/* 一般向けの画面では「共有」「修正を提案」をカードの右上に置く（docs/DECISIONS.md BZ） */}
        {actionsTop && actions && !shut && <div className="tacts">{actions}</div>}
      </div>
      {/* 開いているときも場所はとっておく（開閉でタイミングの枠が動かないように） */}
      {videoFold && <div className="taphint" style={{ visibility: shut ? "visible" : "hidden" }}>タップで表示</div>}
      <div className="tim" style={{ marginTop: 6 }}>
        {formatCue(t.cueType, t.timingText)}
      </div>
      {t.note && <div className="note">{t.note}</div>}
      {!shut && (
        <div className="tbody">
          {t.videoUrl && <PostVideo src={t.videoUrl} />}
          <Who nickname={t.nickname} supportCode={t.supportCode} badge={t.badge} />
          <div className="foot">
            <span>{t.reviewedAt ? `${fmtDate(t.reviewedAt)} 承認` : ""}</span>
            <span className="sp"></span>
            {t.id && t.uses !== undefined && <UseButton id={t.id} uses={t.uses} />}
            {!actionsTop && actions}
          </div>
        </div>
      )}
    </div>
  );
}
