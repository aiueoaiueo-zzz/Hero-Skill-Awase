import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router";
import { prefetch } from "../lib/api";
import { prefetchTimeline } from "../lib/timeline";

/** メニューの項目（フッターのリンクも全部ここに入れる。docs/DECISIONS.md CB） */
const ITEMS: { to: string; label: string; icon: string }[] = [
  { to: "/", label: "ホーム（キャラを選ぶ）", icon: "🏠" },
  { to: "/timeline", label: "HSタイムライン", icon: "📺" },
  { to: "/ranking", label: "ランキング", icon: "🏆" },
  { to: "/submit", label: "投稿する", icon: "＋" },
  { to: "/about", label: "概要", icon: "ⓘ" },
  { to: "/status", label: "審査状況", icon: "📋" },
  { to: "/operator", label: "運営者情報", icon: "👤" },
  { to: "/terms", label: "注意事項・プライバシー", icon: "📄" },
  { to: "/contact", label: "お問い合わせ・ご要望", icon: "✉" },
];

/** 右上のハンバーガーボタンと、右からスライドして出るメニュー */
export function MenuButton() {
  const [open, setOpen] = useState(false);
  // 出ている間だけ描く（閉じるときは引っ込む動きのあとで消す）
  const [shown, setShown] = useState(false);
  // 画面の外（閉じた位置）で一度描いてから、次のコマで開いた位置へ動かす（そうしないと出てくる動きが付かない）
  const [slid, setSlid] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    if (open) setShown(true);
    else if (shown) {
      const id = setTimeout(() => setShown(false), 260);
      return () => clearTimeout(id);
    }
  }, [open, shown]);
  useEffect(() => {
    if (!open || !shown) {
      setSlid(false);
      return;
    }
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => setSlid(true));
    });
    return () => cancelAnimationFrame(id);
  }, [open, shown]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    // 開いている間は後ろの画面をスクロールさせない
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);
  return (
    <>
      <button
        className="ibtn hamb"
        aria-label="メニュー"
        aria-expanded={open}
        onClick={() => {
          setOpen(true);
          // データのいるページ（ランキング・HSタイムライン）は、メニューを開いた時点で読み始める（docs/DECISIONS.md CC）
          prefetch("/api/ranking").catch(() => {});
          prefetchTimeline();
        }}
      >
        <i />
        <i />
        <i />
      </button>
      {shown &&
        createPortal(
          <div className={`drawer ${open && slid ? "on" : ""}`} onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
            <nav className="dpanel" role="dialog" aria-label="メニュー">
              <div className="dhead">
                <b>MENU</b>
                <button className="ibtn" aria-label="閉じる" onClick={() => setOpen(false)}>
                  ✕
                </button>
              </div>
              {ITEMS.map((x) => (
                <Link key={x.to} to={x.to} className={pathname === x.to ? "cur" : ""} onClick={() => setOpen(false)}>
                  <span className="di">{x.icon}</span>
                  {x.label}
                  <span className="dar">›</span>
                </Link>
              ))}
              <div className="dfoot">
                データ提供：
                <a href="https://yagitools.cloudfree.jp/compas-deck/" target="_blank" rel="noopener noreferrer">
                  やぎシミュ
                </a>
                （チームやぎシミュ）
              </div>
            </nav>
          </div>,
          document.body,
        )}
    </>
  );
}
