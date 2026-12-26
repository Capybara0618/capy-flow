"""Loopback-only walkthrough of the full site. Uses a distinct, disposable QA store."""
from pathlib import Path
import argparse
import sys

import flow

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import run


SAMPLES = [
    ("review", "雨落在窗台，写给深夜的一小段电钢琴", "一首为听歌房做的短曲。", """这是本机的试听示例。打开听歌房，选一盘「写代码」，把窗景调成雨夜，再回来读这一页。

## 一扇窗，两种声音

《雨落在窗台》先让电钢琴进来，细小的节拍跟在后面。音符之间有很长的空隙。要听另一种感觉，可以切到《午后的橘子汽水》，听听吉他和贝斯怎样把节奏往前推。

## 边读边听

离开听歌房时，播放器会缩到页面一角。拖住它的上沿把它挪开，或者点减号收起。刷新页面后，按播放键可从上次的位置继续。"""),
    ("tech", "改稿的时候，读者看到的是哪一版？", "把草稿、公开版和定时稿分开。", """这是一篇本机演示文章。可以在作者工作台修改它，另开一个窗口看看访客页有什么变化。

## 三个版本可以同时存在

假设第一版已经发布。第二版补上配图，定在明早九点发布。晚上突然发现还有一段值得重写，就保存为第三版草稿。

| 时间 | 作者手里的版本 | 读者看到的版本 |
| --- | --- | --- |
| 今晚 | 第三版 | 第一版 |
| 明早九点 | 第三版 | 第二版 |

定时任务记住的是选中的版本号。到了约定时间，它只把公开版指向第二版。

## 撤回后会发生什么

撤回文章后，它会从列表、搜索结果和订阅中消失。只有它在使用的图片也会停止向访客提供。历史版本仍留在作者工作台里。"""),
    ("project", "椰猪之家，从两页网站到一间水豚邮局", "可亲手试一遍的站内导览。", """这篇导览只放在本机演示库里。这里有一条可以走完的小路线，先放一段音乐，给朋友写张卡片，然后切换身份，看看收到信时是什么样子。

## 从首页出发

点一下水豚身下黄色随身听的按键，或者打开听歌房挑一盘磁带。再进入写作和实验室，留意音乐有没有停下。按 Ctrl 或 Command 加 K，也能搜到水豚邮局。

## 写一张明信片

到实验室挑一个造型，写一句短短的问候。只想留念时直接存图。想体验回信时，选生成链接。你会得到两个不同的地址。

- 拆信链接留给收件人，可以读信并回信一次。
- 取信凭条留给自己，可以查看回信或撤回明信片。

这个演示只在本机运行。用同一台电脑的无痕窗口打开拆信链接，就能模拟收件人。请用虚构的昵称和内容体验。

## 给今天留一条碎片

回到碎片页，打开一条记录，试试点赞、评论、分享和配歌。作者工作台里可以管理评论和图片，访客看不到未发表的内容。""")
]


class Demo(run.Local):
    def __init__(self):
        super().__init__(qa=True, mode="all")
        self.port, self.api, self.pg = 3370, 3371, 55435
        self.home, self.log = run.CACHE / "demo", run.CACHE / "demo-logs"
        self.dir, self.stop = self.home / "postgres", self.log / "all.stop"
        self.origin = f"http://{run.HOST}:{self.port}"
        self.backend = f"http://{run.HOST}:{self.api}"

    def start(self, name, cmd, cwd, env, url):
        if name == "api":
            env.update(CAPY_QA="0", CAPY_POST_GATEWAY="", CAPY_POST_SECRET="", CAPY_DEPLOY="local",
                       SERVER_SERVLET_SESSION_COOKIE_NAME="CAPY_DEMO")
        super().start(name, cmd, cwd, env, url)
        if name == "api" and not (self.home / "samples.ready").exists():
            self.seed()
            (self.home / "samples.ready").touch()

    def seed(self):
        if self.backend != "http://127.0.0.1:3371" or self.home != run.CACHE / "demo" or not self.started_db:
            raise RuntimeError("只能使用专用本机演示环境")
        flow.QA, flow.URL = self.home, self.backend + "/api/"
        author = flow.Client()
        author.login()
        if author.get("owner/articles") or author.get("owner/moments"):
            return
        for category, title, excerpt, body in SAMPLES:
            path = "owner/articles/" + flow.uid()
            current = author.send("PUT", path, dict(stamp=0, requestId=flow.uid(),
                draft=dict(title=title, excerpt=excerpt, body=body, category=category, tags="本机演示")))["current"]
            author.send("POST", path + "/actions", dict(stamp=current["entry"]["stamp"],
                        action="publish", number=1, pin=category=="project"))
        photo = (run.FRONTEND / "public" / "share.jpg").read_bytes()
        link = author.send("POST", "owner/media", photo, mime="image/jpeg")["url"]
        author.send("POST", "owner/moments/" + flow.uid(), dict(stamp=0, action="publish", home=True,
                    body="给首页的水豚配了一小段吉他。点一下黄色随身听，试试边听边逛。　·　本机演示",
                    media=[link.rsplit("/", 1)[1]], songId="sun"))
        author.send("POST", "logout", status=204)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--qa", action="store_true", required=True)
    parser.add_argument("--stop", action="store_true")
    args = parser.parse_args()
    site = Demo()
    if args.stop:
        site.log.mkdir(exist_ok=True, parents=True)
        site.stop.touch()
    else:
        try:
            site.serve()
        except KeyboardInterrupt:
            pass
