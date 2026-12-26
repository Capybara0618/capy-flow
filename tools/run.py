"""Run the author tools, reader and database on the loopback interface."""
import argparse
import csv
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import time
import webbrowser
from urllib.request import build_opener, ProxyHandler

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
FRONTEND = ROOT / "frontend"
BACKEND = ROOT / "backend"
CACHE = ROOT / ".cache" / "studio"
TOOLS = CACHE / "tools"
WIN = os.name == "nt"
FLAGS = subprocess.CREATE_NO_WINDOW if WIN else 0
HOST = "127.0.0.1"


def node():
    if os.environ.get("CAPY_NODE"):
        return os.environ["CAPY_NODE"]
    found = shutil.which("node")
    if found:
        return found
    raise RuntimeError("请准备 Node.js 24，或用 CAPY_NODE 指定程序路径")


def binary(folder, name):
    local = folder / "bin" / (name + (".exe" if WIN else ""))
    if local.is_file():
        return str(local)
    system = shutil.which(name)
    if system:
        return system
    raise RuntimeError(f"缺少 {name}，请检查本机开发环境。")


def secure(folder):
    if folder.is_symlink() or folder.is_junction():
        raise RuntimeError("请使用独立的本机数据目录")
    if not folder.exists():
        folder.mkdir(mode=0o700, parents=True)
        if WIN:
            who = subprocess.check_output(["whoami", "/user", "/fo", "csv", "/nh"])
            sid = next(csv.reader([who.decode("ascii", errors="ignore")]))[-1]
            subprocess.run(["icacls", str(folder), "/inheritance:r", "/grant:r",
                            f"*{sid}:(OI)(CI)F", "*S-1-5-18:(OI)(CI)F"],
                           check=True, stdout=subprocess.DEVNULL, creationflags=FLAGS)


def secret(path):
    if path.is_symlink():
        raise RuntimeError("请检查本地配置目录")
    if not path.exists():
        with path.open("x", encoding="utf-8") as f:
            f.write(secrets.token_urlsafe(27) + "\n")
    return path.read_text(encoding="utf-8").strip()


def free(port):
    with socket.socket() as sock:
        try:
            sock.bind((HOST, port))
        except OSError:
            raise RuntimeError(f"本机端口 {port} 已被占用，请检查是否已经启动。") from None


def ready(proc, url, log, timeout=75):
    direct = build_opener(ProxyHandler({}))
    for _ in range(timeout * 4):
        if proc.poll() is not None:
            break
        try:
            with direct.open(url, timeout=1) as response:
                if response.status == 200:
                    return
        except OSError:
            time.sleep(0.25)
    raise RuntimeError(f"启动未完成，请查看 {log.name}")


class Local:
    def __init__(self, qa, mode):
        self.qa = qa
        self.mode = mode
        self.port, self.api, self.pg = (3350, 3351, 55433) if qa else (3300, 3310, 55432)
        self.home = CACHE / "qa" if qa else ROOT / "private" / "studio"
        self.log = CACHE / ("qa-logs" if qa else "logs")
        self.dir = self.home / "postgres"
        self.bin = Path(os.getenv("CAPY_PG_HOME", TOOLS / "pg"))
        self.java = binary(Path(os.getenv("CAPY_JAVA_HOME", os.getenv("JAVA_HOME", TOOLS / "msjdk"))), "java")
        self.ctl = binary(self.bin, "pg_ctl")
        self.origin = f"http://{HOST}:{self.port}"
        self.backend = f"http://{HOST}:{self.api}"
        self.stop = self.log / (mode + ".stop")
        self.running = []
        self.started_db = False

    def pgctl(self, *args):
        subprocess.run([self.ctl, "-D", self.dir, "-w", *args], cwd=self.home,
                       check=True, creationflags=FLAGS)

    def database(self):
        initial = not (self.dir / "PG_VERSION").exists()
        root_file = self.home / "cluster.local"
        app_file = self.home / "database.local"
        if not initial and (not root_file.exists() or not app_file.exists()):
            raise RuntimeError("缺少原有数据库配置，请从本机备份恢复")
        admin, password = secret(root_file), secret(app_file)
        if initial:
            subprocess.run([binary(self.bin, "initdb"), "-D", self.dir, "--encoding=UTF8", "--locale=C",
                            "--username=capy_cluster", "--pwfile=" + str(root_file), "--auth=scram-sha-256"],
                           cwd=self.home, check=True, creationflags=FLAGS)
        self.pgctl("-l", self.log / "postgres.log", "-o", f"-h {HOST} -p {self.pg}", "start")
        self.started_db = True
        url = f"jdbc:postgresql://{HOST}:{self.pg}/"
        if initial or not (self.home / "db.ready").exists():
            drivers = sorted((CACHE / "m2" / "org" / "postgresql" / "postgresql").glob("*/postgresql-*.jar"))
            if not drivers:
                raise RuntimeError("缺少 PostgreSQL 驱动，请先运行 python tools/build.py --only api")
            driver = drivers[-1]
            subprocess.run([self.java, "-cp", driver, HERE / "InitDatabase.java", url + "postgres"],
                           check=True, creationflags=FLAGS,
                           env={**os.environ, "CAPY_CLUSTER_PASSWORD": admin, "CAPY_APP_PASSWORD": password})
            (self.home / "db.ready").touch()
        return {"SPRING_DATASOURCE_URL": url + "capy_studio", "SPRING_DATASOURCE_PASSWORD": password}

    def start(self, name, cmd, cwd, env, url):
        path = self.log / (name + ".log")
        with path.open("wb") as output:
            proc = subprocess.Popen(cmd, cwd=cwd, env=env, stdout=output, stderr=subprocess.STDOUT,
                                    creationflags=FLAGS)
        self.running.append(proc)
        ready(proc, url, path)
        print(f"{name} 就绪  {url}", flush=True)

    def serve(self, open_page=False):
        if open_page and self.mode == "all":
            try:
                direct = build_opener(ProxyHandler({}))
                with direct.open(self.origin + "/api/session", timeout=1) as response:
                    data = json.load(response)
                if isinstance(data, dict) and {"githubEnabled", "authenticated", "csrf"}.issubset(data):
                    webbrowser.open(self.origin + "/studio/")
                    return
            except (OSError, ValueError):
                pass
        if self.mode != "api" and not (FRONTEND / ".next-studio" / "BUILD_ID").is_file():
            raise RuntimeError("请先运行 python tools/build.py 构建工作台")
        if self.mode != "web" and not (BACKEND / "target" / "studio-0.5.0.jar").is_file():
            raise RuntimeError("请先运行 python tools/build.py 构建文章服务")
        self.log.mkdir(parents=True, exist_ok=True)
        secure(self.home)
        if self.mode != "web":
            free(self.api)
            free(self.pg)
        if self.mode != "api":
            free(self.port)
        self.stop.unlink(missing_ok=True)
        try:
            if self.mode != "web":
                config = self.database()
                code = self.home / "作者登录码.txt"
                secret(code)
                env = {**os.environ, **config, "CAPY_ORIGIN": self.origin, "SERVER_ADDRESS": HOST,
                       "SERVER_PORT": str(self.api), "CAPY_OWNER_FILE": str(code)}
                if self.qa:
                    env.update(CAPY_QA="1")
                    env = {k: v for k, v in env.items()
                           if not k.startswith("CAPY_GITHUB_") and k != "CAPY_OWNER_HASH"}
                jar = BACKEND / "target" / "studio-0.5.0.jar"
                self.start("api", [self.java, "-Xmx384m", "-Djava.awt.headless=true", "-jar", jar],
                           self.home, env, self.backend + "/api/session")
            if self.mode != "api":
                env = {k: v for k, v in os.environ.items()
                       if not k.startswith(("CAPY_", "SPRING_", "NEXT_PUBLIC_"))}
                env.update(CAPY_API=self.backend, PORT=str(self.port), NODE_ENV="production",
                           NEXT_TELEMETRY_DISABLED="1")
                self.start("web", [node(), "server.mjs"], FRONTEND, env, self.origin + "/studio/")
                if open_page:
                    webbrowser.open(self.origin + "/studio/")
            print("仅供本机使用。按 Ctrl+C 可停止本次启动的服务。", flush=True)
            while not self.stop.exists():
                if any(p.poll() is not None for p in self.running):
                    raise RuntimeError("服务意外退出，请查看本机日志")
                time.sleep(.5)
        finally:
            for proc in reversed(self.running):
                if proc.poll() is None:
                    proc.terminate()
                    proc.wait(timeout=20)
            if self.started_db:
                self.pgctl("-m", "fast", "stop")
            self.stop.unlink(missing_ok=True)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--qa", action="store_true", help="使用独立的验收库和端口")
    cli.add_argument("--mode", choices=["all", "api", "web"], default="all")
    cli.add_argument("--stop", action="store_true")
    cli.add_argument("--open", action="store_true", help="就绪后在默认浏览器打开工作台")
    args = cli.parse_args()
    site = Local(args.qa, args.mode)
    if args.stop:
        site.log.mkdir(parents=True, exist_ok=True)
        site.stop.touch()
    else:
        try:
            site.serve(args.open)
        except KeyboardInterrupt:
            pass
