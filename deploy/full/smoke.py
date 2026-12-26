"""Read-only checks of the full site's public surface. No author credentials."""
from urllib.error import HTTPError
from urllib.request import ProxyHandler, build_opener, Request
import argparse
import xml.etree.ElementTree as ET


def verify(origin, live):
    direct = build_opener(ProxyHandler({}))
    def get(path, status=200, **headers):
        try:
            response = direct.open(Request(origin + path, headers=headers), timeout=15)
        except HTTPError as ex:
            response = ex
        with response:
            if response.status != status:
                raise RuntimeError(f"{path} HTTP {response.status}, expected {status}")
            if (not live or path.startswith(("/studio/", "/post/inbox/", "/post/open/"))) and \
               "noindex" not in response.headers.get("X-Robots-Tag", ""):
                raise RuntimeError(f"{path} 缺少禁止收录标记")
            return response.read()

    for path in ("/", "/me/", "/lab/", "/post/", "/post/inbox/", "/post/open/", "/moments/",
                 "/writing/", "/listen/", "/studio/", "/studio/community/", "/studio/post/"):
        if b"__NEXT_DATA__" not in get(path):
            raise RuntimeError("缺少页面内容 " + path)
    for path in ("articles", "moments", "tracks", "tapes"):
        if not get("/api/public/" + path).startswith(b"["):
            raise RuntimeError("接口未就绪 " + path)
    for path in ("articles", "moments", "comments", "post/reports"):
        get("/api/owner/" + path, 401)
    for track in ("sun", "rain"):
        if len(get("/audio/"+track+".mp3", 206, Range="bytes=0-127")) != 128:
            raise RuntimeError("音频分段传输失败")
    ET.fromstring(get("/reading/feed.xml"))
    site = get("/sitemap.xml", 200 if live else 404)
    if live:
        ET.fromstring(site)
        if any(term in site for term in (b"/studio", b"/post/open", b"/post/inbox", b"127.0.0.1")):
            raise RuntimeError("站点地图含非公开路径")
    print("PASS 全栈网页、访客权限、音频、RSS 和收录边界")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--live", action="store_true")
    mode.add_argument("--qa", action="store_true")
    args = parser.parse_args()
    target = "https://capyflow.cn" if args.live else "http://127.0.0.1:" + ("3350" if args.qa else "18181")
    verify(target, args.live)
