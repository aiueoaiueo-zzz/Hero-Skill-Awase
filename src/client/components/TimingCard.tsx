import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useData } from "../lib/data";
import { isXId, normalizeXId } from "../../shared/ranking";
import { CUE_LABEL, type CueType } from "../../shared/constants";
import { formatCue } from "../../shared/text";
import { fmtDate, fmtYmd } from "../lib/ui";
import { openShare } from "../lib/share";
import { shortLink, timingLink, timingShareText } from "../../shared/share";
import type { AttackType } from "../../shared/constants";
import { SupportCodeButton } from "./SupportCode";
import { PostVideo } from "./PostVideo";
import { UseButton } from "./UseButton";

/** 一般向けの画面の SNS 風カードで使うボタンの動き（docs/DECISIONS.md BZ） */
export type CardSocial = { share: () => void; fix: () => void };

/** 共有・修正の提案に使うキャラとタイミング */
type SocialHero = { name: string; slug: string };
type SocialTiming = { id: string; attackType: AttackType; cueType: CueType; timingText: string; nickname: string | null; supportCode: string | null; shareCode: string | null };

/** 一般向けの画面のカードのボタンの動き（共有シートを開く・修正の提案へ）。詳細・試合モード・HS タイムラインで同じ */
export function useTimingSocial() {
  const nav = useNavigate();
  const { publicAppUrl } = useData();
  return (A: SocialHero, T: SocialHero, x: SocialTiming): CardSocial => ({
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
  });
}

/** 共有アイコン（□↑） */
function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12" />
      <path d="M7.5 7.5 12 3l4.5 4.5" />
      <path d="M8 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7.5A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5V12a1.5 1.5 0 0 0-1.5-1.5h-2" />
    </svg>
  );
}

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
export function TimingCard({ t, num, actions, social, id, flash, className, videoFold, head }: { t: TimingCardData; num: number; actions?: ReactNode; social?: CardSocial; id?: string; flash?: boolean; className?: string; videoFold?: boolean; /** カードのいちばん上に出すもの（HS タイムラインのキャラの組み合わせ） */ head?: ReactNode }) {
  // 試合モード：目印・タイミング・備考だけを出し、カードのタップで動画・投稿者・ボタンを開閉する（三角は出さない。docs/DECISIONS.md BV）
  const [open, setOpen] = useState(false);
  const shut = videoFold && !open;
  return (
    <div
      className={`entry ${flash ? "flash" : ""} ${videoFold ? "tfold" : ""} ${shut ? "shut" : ""} ${className ?? ""}`}
      id={id}
      onClick={videoFold ? (e) => { if (!(e.target as HTMLElement).closest(".tbody, .shead, .sbar")) setOpen((o) => !o); } : undefined}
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
      {head}
      <div className="thead">
        {/* 番号（0 のときは出さない：HS タイムライン） */}
        {num > 0 && <span className="pnum">{num}</span>}
        <span className="chip">目印：{CUE_LABEL[t.cueType] || "その他"}</span>
        {/* 一般向け：右上に承認日（yyyy/mm/dd） */}
        {social && !shut && t.reviewedAt && <span className="sdate">{fmtYmd(t.reviewedAt)}</span>}
      </div>
      {/* 開いているときも場所はとっておく（開閉でタイミングの枠が動かないように） */}
      {videoFold && <div className="taphint" style={{ visibility: shut ? "visible" : "hidden" }}>タップで表示</div>}
      <div className="tim" style={{ marginTop: 6 }}>
        {formatCue(t.cueType, t.timingText)}
      </div>
      {t.note && <div className="note">{t.note}</div>}
      {!shut &&
        (social ? (
          <>
            {t.videoUrl && (
              <div className="tbody">
                <PostVideo src={t.videoUrl} />
              </div>
            )}
            {/* 下の 1 段目：投稿者・バッジ・応援コード（中央揃え） */}
            {(t.nickname || t.supportCode) && (
              <div className="swho">
                {t.nickname && (
                  <span className="by">
                    投稿者：<Poster nickname={t.nickname} badge={t.badge} />
                  </span>
                )}
                {t.supportCode && <SupportCodeButton code={t.supportCode} compact />}
              </div>
            )}
            {/* 下の 2 段目：左に「修正を提案」、右に「👍」「共有（□↑）」。枠なしで並べる（X/Twitter 風） */}
            <div className="sbar">
              <button type="button" className="sact" onClick={(e) => { e.stopPropagation(); social.fix(); }}>
                修正を提案
              </button>
              <span className="sp"></span>
              {t.id && t.uses !== undefined && <UseButton id={t.id} uses={t.uses} />}
              <button type="button" className="sact share" aria-label="共有" title="共有" onClick={(e) => { e.stopPropagation(); social.share(); }}>
                <ShareIcon />
              </button>
            </div>
          </>
        ) : (
          <div className="tbody">
            {t.videoUrl && <PostVideo src={t.videoUrl} />}
            <Who nickname={t.nickname} supportCode={t.supportCode} badge={t.badge} />
            <div className="foot">
              <span>{t.reviewedAt ? `${fmtDate(t.reviewedAt)} 承認` : ""}</span>
              <span className="sp"></span>
              {actions}
            </div>
          </div>
        ))}
    </div>
  );
}
