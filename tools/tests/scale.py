"""Time the public API over loopback using synthetic, disposable data only."""
from http.client import HTTPConnection
import json
import math
import os
from pathlib import Path
from statistics import median
import subprocess
import sys
from tempfile import TemporaryDirectory
from time import perf_counter
from unittest.mock import patch
from urllib.parse import quote

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import run

# Use the JDBC driver already required by run.Local. The bundled PostgreSQL
# does not necessarily ship psql. No database URL or data directory arguments.
SEEDER = """
import java.sql.DriverManager;
import java.nio.charset.StandardCharsets;
class SeedScale {
    public static void main(String[] args) throws Exception {
        try (var db = DriverManager.getConnection("jdbc:postgresql://127.0.0.1:55438/capy_studio",
                "capy",System.getenv("SCALE_PASSWORD")); var sql = db.createStatement()) {
            db.setAutoCommit(false);
            sql.execute(new String(System.in.readAllBytes(),StandardCharsets.UTF_8));
            db.commit();
        }
    }
}
"""
SEED = """
CREATE TEMPORARY TABLE sample AS
    SELECT n,gen_random_uuid() id,gen_random_uuid() moment,
           '2025-01-01'::timestamptz + n*interval '1 minute' published
    FROM generate_series({first},{last}) n;
INSERT INTO articles(id,slug) SELECT id,'p-'||id FROM sample;
INSERT INTO revisions(article_id,number,title,body,category,excerpt,tags,source)
    SELECT id,1,'文章编号'||n,repeat('窗台上的橘子汽水。',100)||'旅途终点'||n||'。','essay','午后','柑橘','write'
    FROM sample;
UPDATE articles a SET live_no=1,first_published_at=s.published,last_published_at=s.published,pinned=(s.n=1)
    FROM sample s WHERE a.id=s.id;
INSERT INTO moments(id,body,song_id,home,published_at)
    SELECT moment,'碎片编号'||n||'。'||repeat('窗台上的橘子汽水。',10),'rain',true,published FROM sample;
ANALYZE articles; ANALYZE revisions; ANALYZE moments;
"""


class Scale(run.Local):
    def __init__(self, base):
        super().__init__(qa=True, mode="api")
        self.home = base / "data"
        self.dir = self.home / "postgres"
        self.log = base / "logs"
        self.stop = self.log / "api.stop"
        self.port, self.api, self.pg = 3367, 3368, 55438
        self.origin = f"http://{run.HOST}:{self.port}"
        self.backend = f"http://{run.HOST}:{self.api}"

    def start(self, name, cmd, cwd, env, url):
        assert not (self.home / "SeedScale.java").exists()
        assert self.started_db and self.pg == 55438 and self.api == 3368
        assert env["SPRING_DATASOURCE_URL"] == "jdbc:postgresql://127.0.0.1:55438/capy_studio"
        super().start(name, cmd, cwd, env, url)
        source = self.home / "SeedScale.java"
        source.write_text(SEEDER, encoding="ascii")
        driver = sorted((run.CACHE / "m2/org/postgresql/postgresql").glob("*/postgresql-*.jar"))[-1]
        client = HTTPConnection(run.HOST, self.api, timeout=90)

        def request(path):
            start = perf_counter()
            client.request("GET", "/api/public/" + path)
            response = client.getresponse()
            raw = response.read()
            elapsed = (perf_counter()-start)*1000
            assert response.status == 200, (path, response.status)
            return json.loads(raw), elapsed, len(raw)

        def measure(label, path, check):
            samples = []
            for i in range(23):
                data, elapsed, size = request(path)
                assert check(data), label
                if i >= 3:
                    samples.append(elapsed)
            p95 = sorted(samples)[math.ceil(.95*len(samples))-1]
            print(f"  {label:12}  p50 {median(samples):7.2f} ms  p95 {p95:7.2f} ms  {size:5} bytes", flush=True)

        try:
            first = 1
            for count in (10, 100, 1000):
                subprocess.run([self.java, "-cp", driver, source], input=SEED.format(first=first,last=count).encode(),
                               cwd=self.home, env={**os.environ, "SCALE_PASSWORD":env["SPRING_DATASOURCE_PASSWORD"]},
                               check=True, creationflags=run.FLAGS)
                first = count+1
                # Separate initial plain-text indexing and the legacy full export from warm reads.
                data, elapsed, _ = request("search")
                assert len(data) == count
                print(f"{count} articles + {count} moments, index and compatibility export {elapsed:.1f} ms", flush=True)
                def home(h):
                    return (len(h["stories"]) == 3 and h["stories"][0]["slug"] == h["pinned"]
                            and h["stories"][0]["title"] == "文章编号1"
                            and h["moment"]["body"].startswith(f"碎片编号{count}。") and h["record"]["id"] == "rain")
                def top(rows):
                    return (len(rows) == min(12,count) and all(len(row["detail"])<=98 for row in rows))
                measure("home", "home", home)
                measure("articles", "lookup/articles?q="+quote("橘子"), top)
                measure("moments", "lookup/moments?q="+quote("橘子"), top)
                measure("unique", "lookup/articles?q="+quote(f"旅途终点{count}。"),
                        lambda rows: len(rows)==1 and rows[0]["title"]==f"文章编号{count}")
                measure("no results", "lookup/articles?q="+quote("没有收录的日记"), lambda rows: rows==[])
        finally:
            client.close()
            self.stop.touch()


def main():
    if not __debug__:
        raise SystemExit("请启用 Python 断言")
    safe = {k:v for k,v in os.environ.items() if not k.startswith(("SPRING_", "CAPY_", "SERVER_", "PG"))
            or k in ("CAPY_PG_HOME", "CAPY_JAVA_HOME")}
    with patch.dict(os.environ, safe, clear=True), TemporaryDirectory(prefix="scale-", dir=run.CACHE) as temp:
        base = Path(temp) / "sandbox"
        run.secure(base)
        Scale(base).serve()
    print("PASS  独立临时库已关闭并清理")


if __name__ == "__main__":
    main()
