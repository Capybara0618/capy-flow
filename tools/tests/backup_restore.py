"""Cold-copy and restore a throwaway PostgreSQL cluster. Never use the author's data."""
import hashlib
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch
import xml.etree.ElementTree as ET

import flow

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import run


class TestServer(run.Local):
    """Start the real API with an isolated data directory, run one probe, then shut down."""

    def __init__(self, home, exercise):
        super().__init__(qa=True, mode="api")
        self.home = home
        self.dir = home / "postgres"
        self.log = home.parent / (home.name + "-logs")
        self.stop = self.log / "api.stop"
        self.api, self.pg = 3361, 55434
        self.backend = f"http://{run.HOST}:{self.api}"
        self.exercise = exercise

    def start(self, *args):
        super().start(*args)
        with patch.object(flow, "QA", self.home), patch.object(flow, "URL", self.backend + "/api/"):
            author = flow.Client()
            author.login()
            self.exercise(author, flow.Client())
        self.stop.touch()


def manifest(home):
    assert not (home / "postgres/postmaster.pid").exists(), "测试数据库仍在运行"
    files = {}
    for path in home.rglob("*"):
        assert not path.is_symlink() and not path.is_junction(), "测试目录不应包含外部链接"
        if path.is_file():
            with path.open("rb") as stream:
                files[path.relative_to(home)] = hashlib.file_digest(stream, "sha256").digest()
    return files


def main():
    if not __debug__:
        raise SystemExit("验收脚本必须启用 Python 断言")
    article = flow.OWNER + "/" + flow.uid()
    images, revisions = [], []
    titles = ["午后的树荫", "明日才发布", "未完成的草稿"]

    def seed(author, reader):
        nonlocal snapshot, last_save
        for color in ((250, 190, 38), (50, 96, 124)):
            url = author.send("POST", "owner/media", flow.png(color), mime="image/png")["url"]
            key = url.removeprefix("/api/")
            images.append((key, author.get(key)))
        assert images[0][1] != images[1][1]
        stamp = 0
        for number, title in enumerate(titles, 1):
            media = images[0 if number == 1 else 1][0]
            draft = dict(title=title, category="essay", excerpt=title, tags="演练",
                         body=f"{title}\n\n![插图](/api/{media})")
            last_save = dict(requestId=flow.uid(), stamp=stamp, draft=draft)
            record = author.send("PUT", article, last_save)["current"]
            stamp = record["entry"]["stamp"]
            revisions.append(draft)
            if number < 3:
                action = (dict(action="publish", pin=True) if number == 1
                          else dict(action="schedule", at=flow.future(86400)))
                entry = author.send("POST", article + "/actions", dict(stamp=stamp, number=number, **action))["entry"]
                stamp = entry["stamp"]
        snapshot = author.get(article)
        inspect(author, reader)
        print("PASS  测试库内分别建立公开版、定时版、草稿和两张不同图片")

    def inspect(author, reader):
        assert author.get(article) == snapshot
        entry = snapshot["entry"]
        assert [entry[k] for k in ("liveNo", "scheduledNo", "draftNo")] == [1, 2, 3]
        assert entry["publishAt"] and len(snapshot["history"]) == 3
        for number, draft in enumerate(revisions, 1):
            assert author.get(f"{article}/versions/{number}") == draft
        for key, data in images:
            assert author.get(key) == data
        reader.get(article, 401)
        assert reader.get(images[0][0]) == images[0][1]
        reader.get(images[1][0], 404)
        public = reader.get("public/articles/" + entry["slug"])
        assert public["story"]["title"] == titles[0] and public["body"] == revisions[0]["body"]
        for route in ("articles", "pick", "search"):
            rows = reader.get("public/" + route)
            assert [row["title"] for row in rows] == titles[:1]
            assert all(title not in str(rows) for title in titles[1:])
        rss = ET.fromstring(reader.get("public/feed"))
        assert [item.findtext("title") for item in rss.findall("channel/item")] == titles[:1]

    def verify(author, reader):
        inspect(author, reader)
        print("PASS  异目录恢复后版本、定时、图片与原记录一致，访客只见公开版")
        assert author.send("PUT", article, last_save)["current"] == snapshot
        entry = snapshot["entry"]
        author.send("POST", article + "/actions", dict(stamp=entry["stamp"], action="withdraw"))
        reader.get("public/articles/" + entry["slug"], 404)
        reader.get(images[0][0], 404)
        assert len(author.get(article)["history"]) == 3
        print("PASS  恢复后重复保存未新增版本，撤回后公开文章与图片都不可见")

    snapshot = last_save = None
    with TemporaryDirectory(prefix="restore-", dir=run.CACHE) as temp:
        base = Path(temp) / "sandbox"
        run.secure(base)
        backup, restored = base / "backup", base / "restored"
        with TemporaryDirectory(dir=base) as source_dir:
            source = Path(source_dir) / "data"
            TestServer(source, seed).serve()
            expected = manifest(source)
            shutil.copytree(source, backup)
            assert manifest(backup) == expected
        assert not source.exists()
        # A partial copy must fail comparison before PostgreSQL is allowed to start.
        shutil.copytree(backup, restored, ignore=shutil.ignore_patterns("database.local"))
        assert manifest(restored) != expected
        shutil.copy2(backup / "database.local", restored / "database.local")
        assert manifest(restored) == expected
        print("PASS  原测试目录已移除，可识别缺失配置，完整副本逐文件校验通过")
        TestServer(restored, verify).serve()
        assert manifest(backup) == expected
    print("PASS  原备份未被恢复操作改写，临时目录已清理")


if __name__ == "__main__":
    main()
