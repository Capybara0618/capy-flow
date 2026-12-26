"""Prepare a separate, non-public preview or a disabled production template on Linux."""
from pathlib import Path
from secrets import token_urlsafe
import argparse
import os


def init(folder: Path, mode: str):
    folder.mkdir(parents=True, exist_ok=True, mode=0o700)
    if folder.is_symlink():
        raise SystemExit("请使用本机独立目录")
    folder.chmod(0o700)
    if (folder / ".env").exists() or (folder / "owner.local").exists():
        raise SystemExit("保留已有配置。更新代码无需重新初始化。")
    (folder / "backups").mkdir(mode=0o700, exist_ok=True)
    live = mode == "live"
    with (folder / ".env").open("x", encoding="utf8") as f:
        f.write(f"""CAPY_DEPLOY={mode}
COMPOSE_PROFILES={mode}
CAPY_TAG={mode}-initial
PG_ADMIN_PASSWORD={token_urlsafe(32)}
CAPY_DB_PASSWORD={token_urlsafe(32)}
SESSION_SECURE={'true' if live else 'false'}
NEXT_PUBLIC_SITE_URL={'https://capyflow.cn' if live else ''}
NEXT_PUBLIC_ICP_NUMBER=
CAPY_GITHUB_AUTHOR_ID=
CAPY_GITHUB_CLIENT_ID=
CAPY_GITHUB_SECRET=
CAPY_POST_GATEWAY=
CAPY_POST_SECRET=
""")
    with (folder / "owner.local").open("x", encoding="ascii") as f:
        f.write(token_urlsafe(28) + "\n")
    # Readable by the Java container's non-root UID. The parent remains owner-only.
    (folder / "owner.local").chmod(0o444)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("mode", choices=["preview","live"])
    args = cli.parse_args()
    os.umask(0o077)
    init(Path(__file__).resolve().parents[1] / "runtime" / "full" / args.mode, args.mode)
    print("已生成独立环境，尚未启动。")
