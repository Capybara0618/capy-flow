"""Rebuild the two Studio services with project-local tools. Does not start or migrate a database."""
from run import CACHE, TOOLS, HERE, WIN, FRONTEND, BACKEND, node
from pathlib import Path
import argparse
import os
import subprocess
import shutil
import sys


def build_api(offline):
    jdk = Path(os.getenv("CAPY_JAVA_HOME", os.getenv("JAVA_HOME", TOOLS / "msjdk")))
    mvn = Path(os.getenv("CAPY_MAVEN_HOME", TOOLS / "maven")) / "bin" / ("mvn.cmd" if WIN else "mvn")
    if not mvn.is_file():
        mvn = shutil.which("mvn")
    if not mvn:
        raise RuntimeError("请参照 README 准备 Maven")
    env = os.environ.copy()
    if (jdk / "bin").is_dir():
        env["JAVA_HOME"] = str(jdk)
    elif not shutil.which("java"):
        raise RuntimeError("请参照 README 准备 JDK 21")
    args = [str(mvn), "-B", "-ntp", "-Dmaven.repo.local=" + str(CACHE / "m2")]
    if offline:
        args.append("--offline")
    subprocess.run([*args, "package"], env=env, cwd=BACKEND, check=True)


def build_web(install, offline, fonts):
    env = {**os.environ, "NEXT_TELEMETRY_DISABLED": "1"}
    env["PATH"] = str(Path(node()).parent) + os.pathsep + env.get("PATH", "")
    pnpm = shutil.which("pnpm.cmd" if WIN else "pnpm", path=env["PATH"])
    if not pnpm:
        raise RuntimeError("需要 pnpm 11")
    if install or not (FRONTEND / "node_modules" / "next").is_dir():
        args = ["install", "--frozen-lockfile", "--offline" if offline else "--prefer-offline"]
        subprocess.run([pnpm, *args], env=env, cwd=FRONTEND, check=True)
    if fonts and (HERE.parent / "private" / "fonts" / "ResourceHanRoundedCN-Regular.ttf").is_file():
        subprocess.run([sys.executable, HERE / "fonts.py"], cwd=HERE.parent, check=True)
    subprocess.run([pnpm, "build:studio"], cwd=FRONTEND, env=env, check=True)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--offline", action="store_true", help="使用本机依赖缓存")
    cli.add_argument("--install", action="store_true", help="按锁文件重新安装前端依赖")
    cli.add_argument("--system-fonts", action="store_true", help="未准备本机字体时使用系统字体")
    cli.add_argument("--only", choices=["api", "web"])
    args = cli.parse_args()
    if args.only != "web":
        build_api(args.offline)
    if args.only != "api":
        build_web(args.install, args.offline, not args.system_fonts)
