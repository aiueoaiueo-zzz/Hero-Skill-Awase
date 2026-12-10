import { copyText } from "../lib/ui";

export function SupportCodeButton({ code, big, compact }: { code: string; big?: boolean; compact?: boolean }) {
  return (
    <button
      type="button"
      className={big ? "supc big" : compact ? "supc compact" : "supc"}
      title={compact ? "応援コードをコピー" : undefined}
      aria-label={compact ? `応援コード ${code} をコピー` : undefined}
      onClick={(e) => {
        e.stopPropagation();
        copyText(code, "応援コードをコピーしました");
      }}
    >
      {big ? `${code}　📋` : compact ? `📋 ${code}` : `応援コード ${code}`}
    </button>
  );
}
