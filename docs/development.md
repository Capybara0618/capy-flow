# 本机全栈开发与测试

只想看首页和个人介绍，可以直接用 [README 的三条命令](../README.md#快速运行)。下方作者环境会启动全栈站点与独立数据库。带示例的[本机演示](../README.md#快速运行)和自动化测试使用另外两套端口。所有命令都从仓库根目录执行。

## 第一次启动

准备 Node.js 24、pnpm 11.25.0、Python 3.12 或以上、JDK 21、Maven 3.9 和 PostgreSQL 17。需要 PostgreSQL 的命令行工具 `initdb` 和 `pg_ctl`。用普通用户运行，启动器会自行初始化数据库。

```sh
python tools/build.py --install
python tools/run.py --open
```

如果系统的 Python 3 命令是 `python3`，请用它替换上面的 `python`。构建会运行 Java 单元测试、安装锁定的前端依赖并生成写作版页面。首次启动还会创建本机登录码、建表并应用数据库迁移。

1. 打开[作者工作台](http://127.0.0.1:3300/studio/)，使用本机 `private/studio/作者登录码.txt` 中的内容登录。请勿分享这个文件。
2. 新建一篇文章，保存草稿。用另一个未登录的浏览器窗口访问[写作页](http://127.0.0.1:3300/writing/)，此时还看不到文章。
3. 在工作台发布，再刷新写作页。继续改稿时，读者仍会看到上次发布的内容。[查看版本规则](architecture.md)
4. 在启动终端按 Ctrl+C，或另开终端运行 `python tools/run.py --stop`，等待数据库停止。下次直接运行 `python tools/run.py --open`。Windows 也可以双击 `tools/start.cmd` 和 `tools/stop.cmd`。

改动代码后，先停止服务。只改了前端可以用 `python tools/build.py --only web`，只改了 Java 可以用 `python tools/build.py --only api`，然后重新启动。

## 环境和数据

| 用途 | 本机地址或位置 |
| --- | --- |
| 作者环境 | 页面 3300，接口 3310，数据库 55432 |
| 测试环境 | 页面 3350，接口 3351，数据库 55433 |
| 演示环境 | 页面 3370，接口 3371，数据库 55435。只写入 `.cache/studio/demo/` |
| 作者数据 | `private/studio/` 含文章、版本、图片和本机凭据。备份时先正常停机，再完整复制到受保护的位置 |
| 测试与日志 | `.cache/studio/` 存放测试库、日志、依赖和测试截图 |
| 构建结果 | `frontend/out/` 是静态站，`frontend/.next-studio/` 是写作版，`backend/target/` 是文章服务 |

工具不在 PATH 时，可设置 `CAPY_NODE` 指向 Node 程序，`CAPY_JAVA_HOME`、`CAPY_MAVEN_HOME`、`CAPY_PG_HOME` 分别指向包含 `bin` 的安装目录。

首页标识已保存为 SVG。阅读界面默认可使用系统字体。可选的本机字体子集由 [fonts.py](../tools/fonts.py) 生成，需要 Python 的 fonttools 和自行准备的资源圆体文件。构建时加 `--system-fonts` 可跳过字体生成。

本机登录无需 GitHub。可选的 GitHub 登录只允许指定的作者账号，依赖 `CAPY_GITHUB_AUTHOR_ID`、`CAPY_GITHUB_CLIENT_ID` 和 `CAPY_GITHUB_SECRET`。仅在自己的运行环境设置，测试模式会忽略这些值。

## 测试

静态页面测试需要本机 Edge。运行 WebKit 测试前先安装 Playwright 对应的浏览器。

```sh
pnpm --dir frontend build
pnpm --dir frontend typecheck
pnpm --dir frontend test
pnpm --dir frontend exec playwright install webkit
pnpm --dir frontend test:webkit
```

`pnpm --dir frontend phone` 打开本机预览服务，可在[手机尺寸预览](http://127.0.0.1:3101/_preview/phone/)调整视口。桌面 WebKit 测试不能代替 iPhone 真机验收。

测试写作功能时，完成构建后在一个终端运行 `python tools/run.py --qa`。等待服务就绪，在另一个终端执行以下命令。这些测试会写入示例文章，只连接测试环境。

```sh
python tools/tests/flow.py
node tools/tests/smoke.mjs
node tools/tests/edit.mjs
node tools/tests/publish.mjs
node tools/tests/recovery.mjs
node tools/tests/reliability.mjs
node tools/tests/schedule.mjs
node tools/tests/sizes.mjs
node tools/tests/post.mjs
node tools/tests/social.mjs
node tools/tests/listen.mjs
node tools/tests/listen-flow.mjs
node tools/tests/search.mjs
node tools/tests/arrival.mjs
node tools/tests/discover.mjs
node tools/tests/mascot.mjs
node tools/tests/welcome.mjs
node tools/tests/motion.mjs
node tools/tests/post-motion.mjs
node tools/tests/character.mjs
node tools/tests/sofa.mjs
node tools/tests/lifecycle.mjs
node tools/tests/sheets.mjs
node tools/tests/pocket.mjs
node --test tools/tests/runtime.mjs tools/tests/mascot-motion.mjs
python deploy/full/smoke.py --qa
python tools/run.py --qa --stop
```

上述页面测试可加 `--webkit`。水豚、面板和口袋随身听的复测要点见 [V0.7 验收](v07.md)。有 WebGL 的环境可给 mascot、sofa、lifecycle 加 `--require-gl` 确认动态画布上屏。全栈冷启动、限速和隔离规模测试见 [V0.6 验收](v06.md)。验证定时任务时，先在测试服务运行期间执行 `python tools/tests/restart.py prepare`，停止测试服务并重新启动，再运行 `python tools/tests/restart.py verify`。独立的 `python tools/tests/backup_restore.py` 会在临时目录验证停机复制与恢复，使用接口端口 3361 和数据库端口 55434。

邮局在自动化测试库模拟邮件失败，在演示库关闭邮件。作者和测试环境的数据不可混用。写作、[邮局](post.md)、[碎片与评论](social.md)和[听歌房](listen.md)各有独立的访问边界。

[静态版部署指南](../deploy/README.md)和[全栈版部署指南](../deploy/full/README.md)分别说明两条发布流程。可用 `python deploy/full/check.py` 离线检查 Compose 映射。
