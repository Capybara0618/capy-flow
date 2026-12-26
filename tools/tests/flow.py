"""Integration check for the disposable QA instance. No real author's credentials or data."""
from datetime import datetime, timedelta, timezone
from http.cookiejar import CookieJar
import json
from pathlib import Path
import struct
import time
from urllib.parse import urlencode
from urllib.request import build_opener, HTTPCookieProcessor, ProxyHandler, Request
from urllib.error import HTTPError
import uuid
import xml.etree.ElementTree as ET
import zlib

QA = Path(__file__).resolve().parents[2] / ".cache" / "studio" / "qa"
URL = "http://127.0.0.1:3351/api/"
OWNER = "owner/articles"


def uid():
    return str(uuid.uuid4())


class Client:
    def __init__(self):
        self.open = build_opener(ProxyHandler({}), HTTPCookieProcessor(CookieJar()))
        self.token = self.get("session")["csrf"]

    def send(self, method, path, body=None, status=200, mime="application/json", csrf=True):
        if body is not None and not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False).encode()
        headers = {"Content-Type": mime}
        if csrf and method != "GET":
            headers["X-CSRF-TOKEN"] = self.token
        req = Request(URL + path, body, headers=headers, method=method)
        try:
            response = self.open.open(req, timeout=10)
        except HTTPError as ex:
            response = ex
        with response:
            assert response.status == status, (method, path, response.status, status)
            raw = response.read()
            if "application/json" in response.headers.get("Content-Type", "") and raw:
                return json.loads(raw)
            return raw

    def get(self, path, status=200):
        return self.send("GET", path, status=status)

    def login(self):
        credentials = {"username": "author", "password": (QA / "作者登录码.txt").read_text().strip()}
        self.send("POST", "login", urlencode(credentials).encode(), 204, "application/x-www-form-urlencoded")
        session = self.get("session")
        assert session["authenticated"] and not session["githubEnabled"]
        self.token = session["csrf"]


def png(color=(250, 190, 38)):
    def chunk(key, data):
        return struct.pack(">I", len(data)) + key + data + struct.pack(">I", zlib.crc32(key + data))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 3, 1, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(b"\0" + bytes(color) * 3)) + chunk(b"IEND", b""))


def future(seconds):
    return (datetime.now(timezone.utc) + timedelta(seconds=seconds)).isoformat()


def main():
    writer, reader = Client(), Client()
    reader.get(OWNER, 401)
    writer.login()
    writer.send("POST", "owner/media", b"", 403, csrf=False)
    a = OWNER + "/" + uid()
    img = writer.send("POST", "owner/media", png(), mime="image/png")["url"]
    media = img.removeprefix("/api/")
    assert writer.get(media).startswith(b"\x89PNG")
    reader.get(media, 404)
    writer.send("POST", "owner/media", b"bad file", 422)
    print("PASS  登录、访客边界、上传与草稿图片隔离")

    title = "松鼠与水豚 & <" + uid()[:6] + ">"
    draft = dict(title=title, body="## 午后\n\n![树荫](" + img + ")", category="essay",
                 excerpt="草地 & 树荫", tags="水豚，午后")
    payload = {"requestId": uid(), "stamp": 0, "draft": draft}
    record = writer.send("PUT", a, payload)["current"]
    assert writer.send("PUT", a, payload)["current"] == record
    assert len(record["history"]) == 1
    slug = record["entry"]["slug"]

    def run(op, status=200, **kwargs):
        nonlocal record
        result = writer.send("POST", a + "/actions",
                             {"action": op, "stamp": record["entry"]["stamp"], **kwargs}, status)
        if status == 200:
            record = result

    def save(**changes):
        nonlocal record
        payload = {"requestId": uid(), "stamp": record["entry"]["stamp"],
                   "draft": {**record["draft"], **changes}}
        record = writer.send("PUT", a, payload)["current"]

    def visible(expected=None, pin=False, picture=False):
        page = "public/articles/" + slug
        for key in ("articles", "search", "pick"):
            rows = [row for row in reader.get("public/" + key) if row["slug"] == slug]
            assert [r["title"] for r in rows] == ([expected] if expected and (key != "pick" or pin) else []), key
        rss = ET.fromstring(reader.get("public/feed"))
        rows = [i.findtext("title") for i in rss.findall("channel/item") if slug in i.findtext("guid")]
        assert rows == ([expected] if expected else [])
        if expected:
            item = reader.get(page)
            assert item["story"]["title"] == expected
            assert set(item) == {"story", "body", "tags", "newer", "older"}
        else:
            reader.get(page, 404)
        reader.get(media, 200 if picture else 404)

    visible()
    run("publish", 409, number=50)
    run("publish", number=1, pin=True)
    visible(title, True, True)
    save(title="新版" + title, body="新的内容\n\n" + chr(96)*3 + "\n![代码](" + img + ")\n" + chr(96)*3)
    visible(title, True, True)
    assert "新的内容" not in reader.get("public/articles/" + slug)["body"]
    assert "新的内容" not in next(r["text"] for r in reader.get("public/search") if r["slug"] == slug)
    print("PASS  断线重试幂等、公开快照、搜索、置顶、RSS 和 XML 转义")
    run("trash", 422)
    run("schedule", 422, number=2, at=future(-120))
    run("schedule", number=2, at=future(900))
    save(title="下一份" + title)
    run("publish", 422, number=3)
    run("reschedule", at=future(2))
    assert record["entry"]["scheduledNo"] == 2 and record["entry"]["draftNo"] == 3
    for _ in range(14):
        record = writer.get(a)
        if record["entry"]["scheduledNo"] is None:
            break
        time.sleep(1)
    assert record["entry"]["liveNo"] == 2 and record["entry"]["draftNo"] == 3
    visible("新版" + title)
    run("schedule", number=3, at=future(900))
    run("cancel")
    assert record["entry"]["scheduledNo"] is None
    print("PASS  无效时间、定时锁稿、修改、改期、到点执行与取消")

    other = {"requestId": uid(), "stamp": 1, "draft": {**draft, "title": "另一台设备"}}
    result = writer.send("PUT", a, other, 409)
    assert result["alternative"] == 4 and result["current"]["entry"]["draftNo"] == 3
    assert writer.get(a + "/versions/4") == other["draft"]
    assert writer.send("PUT", a, other, 409)["alternative"] == 4
    run("restore", number=4)
    assert record["entry"]["draftNo"] == 5 and record["draft"]["title"] == "另一台设备"
    visible("新版" + title)
    run("pin", pin=True)
    visible("新版" + title, pin=True)
    run("schedule", number=5, at=future(900))
    run("withdraw")
    visible()
    assert not record["entry"]["scheduledNo"] and not record["entry"]["pinned"]
    run("trash")
    assert record["entry"]["trashedAt"]
    run("undelete")
    assert not record["entry"]["trashedAt"] and len(record["history"]) == 5
    visible()
    run("trash")
    writer.send("POST", "logout", status=204)
    writer.get(OWNER, 401)
    print("PASS  冲突双份保留、恢复、撤回、回收站、退出登录")


if __name__ == "__main__":
    main()
