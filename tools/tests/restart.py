"""Exercise a missed publication with a service stop between the two steps."""
from flow import Client, OWNER, QA, future, uid, png
import json
import sys
import time

note = QA / "restart-fixture.json"
writer, reader = Client(), Client()
writer.login()


def prepare():
    path = OWNER + "/" + uid()
    image = writer.send("POST", "owner/media", png(), mime="image/png")["url"]
    first = dict(title="已锁定的文章", body="![重启测试](" + image + ")", category="project", tags="", excerpt="")
    record = writer.send("PUT", path, {"stamp": 0, "requestId": uid(), "draft": first})["current"]
    scheduled = writer.send("POST", path + "/actions", {
        "action": "schedule", "number": 1, "stamp": record["entry"]["stamp"], "at": future(12)})
    next_draft = {**first, "title": "等待作者确认的新稿", "body": "只有作者能看到"}
    updated = writer.send("PUT", path, {
        "stamp": scheduled["entry"]["stamp"], "requestId": uid(), "draft": next_draft})["current"]
    assert updated["entry"]["scheduledNo"] == 1 and updated["entry"]["draftNo"] == 2
    reader.get("public/articles/" + record["entry"]["slug"], 404)
    note.write_text(json.dumps({"path": path, "image": image[5:], "at": scheduled["entry"]["publishAt"]}))
    print("PASS  独立测试库已锁定文章，后续修改保留为第二版")


def verify():
    data = json.loads(note.read_text())
    path = data["path"]
    for _ in range(18):
        doc = writer.get(path)
        if doc["entry"]["liveNo"] == 1:
            break
        time.sleep(1)
    assert doc["entry"]["scheduledNo"] is None
    assert doc["entry"]["liveNo"] == 1 and doc["entry"]["draftNo"] == 2
    assert len(doc["history"]) == 2
    assert doc["draft"]["body"] == "只有作者能看到"
    public = "public/articles/" + doc["entry"]["slug"]
    assert reader.get(public)["story"]["title"] == "已锁定的文章"
    assert reader.get(data["image"]).startswith(b"\x89PNG")
    withdrawn = writer.send("POST", path + "/actions", {"action": "withdraw", "stamp": doc["entry"]["stamp"]})
    reader.get(public, 404)
    reader.get(data["image"], 404)
    writer.send("POST", path + "/actions", {"action": "trash", "stamp": withdrawn["entry"]["stamp"]})
    note.unlink()
    print("PASS  重启后仅补发指定版本，草稿、版本历史和图片完整，撤回即时生效")


if __name__ == "__main__":
    {"prepare": prepare, "verify": verify}[sys.argv[1]]()
