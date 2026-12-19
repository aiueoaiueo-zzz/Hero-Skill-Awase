#!/usr/bin/env python3
"""ヒロアプ「今日の合わせ紹介」3案づくり

使い方（python3 -I で実行）:
  python3 -I daily.py --templates <promo-assets の today_awase> --out <出力先> [--date YYYY-MM-DD] [--n 3]
               [--base https://hs-awase.cmps.workers.dev] [--no-shot]

やること:
  1. 公開 API から承認済みの合わせを集める（/api/bootstrap → /api/pairs/:a/:t）
  2. 使ったことのある組み合わせを除き、動画のある合わせからランダムに 3 つ選ぶ
     （3 案に出てくるキャラはなるべく全部別。乱数の種は日付なので同じ日は同じ 3 案）
  3. 案ごとに data.js を作り、card.html を Playwright で撮って（shot.cjs）、render_tw.sh で動画にする
  4. ツイート文を書き出す（12/18 の型）
出力: <out>/<日付>/案N_<攻撃側>→<相手>.mp4、<out>/<日付>/tweets.md、<out>/<日付>/candidates.json
"""
import argparse, datetime as dt, glob, json, os, random, re, shutil, subprocess, sys, urllib.request

ATTACK = {"hs": "ヒーロースキル", "normal": "通常攻撃", "action": "ヒーローアクション", "card": "スキルカード", "other": "その他"}
CUE = {"voice": "ボイス", "motion": "動き", "time": "時間", "other": "その他"}
KIT = os.path.dirname(os.path.abspath(__file__))
JST = dt.timezone(dt.timedelta(hours=9))


def get(base, path, raw=False):
    req = urllib.request.Request(base + path, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        b = r.read()
    return b if raw else json.loads(b)


def used_combos(templates, extra):
    """これまで紹介した組み合わせ（promo-assets の data_*.js と data.js、used.json）"""
    used = set()
    for f in glob.glob(os.path.join(templates, "templates", "data*.js")):
        m = re.search(r"a:'([^']+)',b:'([^']+)'", open(f, encoding="utf-8").read())
        if m:
            used.add((m.group(1), m.group(2)))
    if extra and os.path.exists(extra):
        for a, b in json.load(open(extra, encoding="utf-8")):
            used.add((a, b))
    return used


def sec(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return s


def esc(s):
    return s.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ")


def timing_html(t):
    """ボイスの目印は 「」 の中を強調。長いときは 「 の前で改行"""
    tx = esc(t["timingText"])
    tx = tx.replace("<", "&lt;").replace(">", "&gt;")
    m = re.search(r"[「｢]([^」｣]+)[」｣]", tx)
    if t["cueType"] == "voice" and m:
        inner = m.group(1)
        tx = tx[: m.start()] + "「<em class=\"key\">" + inner + "</em>」" + tx[m.end():]
        if len(t["timingText"]) > 10 and m.start() > 0:
            tx = tx[: m.start()] + "<br>" + tx[m.start():]
    return tx


def data_js(c, date):
    a, b, t = c["attacker"], c["target"], c["timing"]
    st = []
    if t["attackType"] == "hs" and a.get("hsAttack"):
        st.append([sec(a["hsAttack"][0]["sec"]), "秒", f"{a['name']}のダメージ発生"])
    if b.get("hsInvincible"):
        st.append([sec(b["hsInvincible"][0]["sec"]), "秒", f"{b['name']}の無敵時間"])
    note = (t.get("note") or "").strip()
    nt = ("備考：" + esc(note)) if note else ""
    st_js = ",".join("['%s','%s','%s']" % (n, u, esc(l)) for n, u, l in st)
    return (
        f"const D={{a:'{esc(a['name'])}',b:'{esc(b['name'])}',atk:'⚔ {ATTACK.get(t['attackType'],'その他')}',"
        f"cue:'目印：{CUE.get(t['cueType'],'その他')}',tx:'{timing_html(t)}',nt:'{nt}',\n"
        f" st:[{st_js}],date:'{date.replace('-', '.')}'}};"
    )


def tweet(c, host):
    a, b, t = c["attacker"], c["target"], c["timing"]
    lines = ["🎯今日の合わせ紹介", f"{a['name']}（{ATTACK.get(t['attackType'],'その他')}） →{b['name']}", "", "合わせ方は動画でチェック👀🔊", ""]
    if t.get("nickname"):
        lines.append(f"投稿者：{t['nickname']}")
    if t.get("supportCode"):
        lines.append(f"応援コード：{t['supportCode']}")
    if t.get("nickname") or t.get("supportCode"):
        lines.append("")
    lines += ["ほかの組み合わせもヒロアプで👇", f"{host}/s/{t['shareCode']}" if t.get("shareCode") else host, "", "#ヒロアプ #HS合わせ #コンパス"]
    return "\n".join(lines)


def pick(base, used, n, seed):
    boot = get(base, "/api/bootstrap")
    H = {h["id"]: h for h in boot["heroes"]}
    featured = {f["heroId"] for f in boot.get("featured") or []}
    cands = []
    for aid, tids in (boot.get("registered") or {}).items():
        for tid in tids:
            a, b = H.get(aid), H.get(tid)
            if not a or not b or (a["name"], b["name"]) in used:
                continue
            r = get(base, f"/api/pairs/{a['slug']}/{b['slug']}")
            for t in r["timings"]:
                if not t.get("videoUrl"):
                    continue
                score = (
                    2 if (aid in featured or tid in featured) else 0,
                    1 if t["attackType"] == "hs" else 0,
                    1 if t["cueType"] == "voice" else 0,
                    t.get("uses", 0),
                    t.get("reviewedAt", ""),
                )
                cands.append({"score": score, "attacker": r["attacker"], "target": r["target"], "timing": t})
    # ランダムに 3 組。3 案に出てくるキャラ（攻撃側・相手）はなるべく全部別にする
    rng = random.Random(seed)
    rng.shuffle(cands)
    out, combos, chars = [], set(), set()
    for level in (2, 1, 0):  # 2: 6 キャラ全部別、1: 攻撃側だけ別、0: 組み合わせが別なら可
        for c in cands:
            a, b = c["attacker"]["name"], c["target"]["name"]
            if len(out) >= n or (a, b) in combos:
                continue
            if level == 2 and (a in chars or b in chars):
                continue
            if level == 1 and a in {x["attacker"]["name"] for x in out}:
                continue
            out.append(c); combos.add((a, b)); chars.update((a, b))
    return out, [H[f]["name"] for f in featured if f in H]


def build(c, i, date, base, templates, outdir, no_shot):
    a, b, t = c["attacker"], c["target"], c["timing"]
    w = os.path.join(outdir, "work", f"cand{i}")
    shutil.rmtree(w, ignore_errors=True)
    shutil.copytree(os.path.join(templates, "templates"), w)
    for f in glob.glob(os.path.join(templates, "parts", "*")):
        shutil.copy(f, w)
    nm = os.path.join(KIT, "node_modules")
    if os.path.isdir(nm):
        os.symlink(nm, os.path.join(w, "node_modules"))
    open(os.path.join(w, "a.jpg"), "wb").write(get(base, a["imageUrl"], raw=True))
    open(os.path.join(w, "b.jpg"), "wb").write(get(base, b["imageUrl"], raw=True))
    vu = t["videoUrl"] if t["videoUrl"].startswith("http") else base + t["videoUrl"]
    open(os.path.join(w, "clip.mp4"), "wb").write(get("", vu, raw=True))
    # 3 行目以降（boxes 関数）は一番新しい data_YYYYMMDD.js から取る（data.js は古い版のことがある）
    latest = sorted(glob.glob(os.path.join(w, "data_2*.js")))
    src = latest[-1] if latest else os.path.join(w, "data.js")
    rest = open(src, encoding="utf-8").read().split("\n", 2)[2]
    open(os.path.join(w, "data.js"), "w", encoding="utf-8").write(data_js(c, date) + "\n" + rest)
    if no_shot:
        print("  (--no-shot: frame.png / top.png は自分で用意)")
    else:
        subprocess.run(["node", "shot.cjs"], cwd=w, check=True)
    name = f"案{i}_{a['name']}→{b['name']}.mp4".replace("/", "／")
    mp4 = os.path.join(outdir, name)
    subprocess.run(["bash", os.path.join(KIT, "render_tw.sh"), w, mp4], check=True)
    # 確認用：真ん中あたりの 1 コマ
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", "3", "-i", mp4, "-frames:v", "1", "-vf", "scale=540:-1",
                    os.path.join(outdir, f"案{i}_確認.jpg")], check=True)
    shutil.copy(os.path.join(w, "data.js"), os.path.join(outdir, f"案{i}_data.js"))
    return name


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--templates", required=True, help="promo-assets ブランチの today_awase フォルダ")
    p.add_argument("--out", required=True)
    p.add_argument("--date", default=dt.datetime.now(JST).strftime("%Y-%m-%d"))
    p.add_argument("--n", type=int, default=3)
    p.add_argument("--base", default="https://hs-awase.cmps.workers.dev")
    p.add_argument("--used", default=None, help="採用済みの組み合わせ [[攻撃側,相手],...] の JSON")
    p.add_argument("--no-shot", action="store_true")
    p.add_argument("--seed", default=None, help="乱数の種（省略時は日付）")
    o = p.parse_args()
    outdir = os.path.join(o.out, o.date)
    os.makedirs(outdir, exist_ok=True)
    used = used_combos(o.templates, o.used)
    cands, featured = pick(o.base, used, o.n, o.seed or o.date)
    print("今週のキャラ:", featured or "なし", "/ 除外した組み合わせ:", len(used))
    host = o.base.replace("https://", "")
    md = [f"# 今日の合わせ紹介 {o.date}（{len(cands)}案）", ""]
    for i, c in enumerate(cands, 1):
        name = build(c, i, o.date, o.base, o.templates, outdir, o.no_shot)
        t = c["timing"]
        md += [f"## 案{i} {c['attacker']['name']} → {c['target']['name']}", "",
               f"- 動画: {name}", f"- 攻撃: {ATTACK.get(t['attackType'])}／目印: {CUE.get(t['cueType'])}「{t['timingText']}」",
               f"- 備考: {t.get('note') or 'なし'}", f"- 投稿者: {t.get('nickname') or '不明'}（{t.get('badge') or '-'}）／承認日: {t.get('reviewedAt','')[:10]}／👍 {t.get('uses',0)}",
               "", "```", tweet(c, host), "```", ""]
        print(f"案{i}: {c['attacker']['name']} → {c['target']['name']} / {t['timingText']}")
    open(os.path.join(outdir, "tweets.md"), "w", encoding="utf-8").write("\n".join(md))
    json.dump([{k: c[k] for k in ("attacker", "target", "timing")} for c in cands], open(os.path.join(outdir, "candidates.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if len(cands) < o.n:
        print(f"注意: 候補が {len(cands)} 件しかありません", file=sys.stderr)


if __name__ == "__main__":
    main()
