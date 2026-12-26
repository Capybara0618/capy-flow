# 椰猪之家 · Capy Flow

黄金椰猪的个人网站。可以一边听歌一边读文章，到实验室寄出一张水豚明信片，或在碎片里看照片、留言。访客免注册，作者通过 Capy Studio 管理内容。

[快速运行](#快速运行) · [本机开发](docs/development.md) · [数据与接口](docs/architecture.md) · [全栈部署](deploy/full/README.md) · [版本计划](docs/design.md) · [水豚与滚动交互](docs/interaction.md)

![椰猪之家首页，桌面与手机的浅色及深色模式](docs/images/home.webp)

## 快速运行

### V0.7 全栈演示

按[开发指南](docs/development.md)准备 Node.js 24、pnpm 11.25.0、Java 21、Maven、Python 和 PostgreSQL 17。在仓库根目录构建并启动隔离演示环境。

```sh
python tools/build.py --install --system-fonts
python tools/tests/demo.py --qa
```

打开[首页](http://127.0.0.1:3370/)试试随身听，再逛逛[写作](http://127.0.0.1:3370/writing/)、[实验室](http://127.0.0.1:3370/lab/)、[碎片](http://127.0.0.1:3370/moments/)和[听歌房](http://127.0.0.1:3370/listen/)。按 Ctrl 或 Command 加 K 可搜索文章、碎片和歌曲。演示库首次启动会加入三篇文章和一条碎片，邮件和 GitHub 授权关闭。

试试 [V0.7 的水豚与口袋随身听](docs/v07.md)。在首页或沙发上按住水豚，左右来回轻抚。手机上放首歌，往下滑，点底部小水豚打开随身听。横划唱片切歌，下拉顶端的短柄收起。

打开[演示工作台](http://127.0.0.1:3370/studio/)，用本机 `.cache/studio/demo/作者登录码.txt` 登录。按 Ctrl+C 或运行 `python tools/tests/demo.py --qa --stop` 停止。演示数据保存在缓存中，长期写作请使用[独立作者环境](docs/development.md)。

### V0.1 静态站

只需要 Node.js 24 和 pnpm 11.25.0。在仓库根目录依次执行下面三行。

```sh
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend build
pnpm --dir frontend start
```

打开 [首页](http://127.0.0.1:3100/) 或 [个人介绍](http://127.0.0.1:3100/me/)。修改页面时可以用 `pnpm --dir frontend dev` 启动开发服务，默认地址为 [localhost:3000](http://127.0.0.1:3000/)。

## 两种构建

| 版本 | 可以体验什么 | 如何运行 |
| --- | --- | --- |
| V0.1 静态站 | 首页、昼夜主题、个人介绍、自定义 404 | 上面的三条命令即可。静态文件由 Nginx 提供 |
| V0.7 全栈版 | V0.2 写作与后台、[V0.3 邮局](docs/post.md)、[V0.4 碎片与评论](docs/social.md)、[V0.5 播放器](docs/listen.md)、[V0.6 听读体验与可靠性](docs/v06.md)、[V0.7 水豚与移动交互](docs/v07.md) | [本机启动](docs/development.md) 或 [Docker Compose](deploy/full/README.md) |

两个版本共用首页、头像、主题和导航组件。静态构建没有登录、文章和后台路由。全栈版保留独立的本机演示、作者和测试数据库。[静态发布步骤](deploy/README.md)不会切换全栈服务。

![Capy Studio 本机示例。作者登录、编辑预览、访客阅读和手机管理](docs/images/studio.webp)

## 从草稿到发布

1. 作者用可视化编辑器或 Markdown 写文章，保存后产生新版本。
2. 发布后，读者页、搜索和 RSS 都读取同一个公开版本。作者继续修改，不会改变已经发布的内容。
3. 定时发布锁定当时选中的版本。即使服务重启、作者又改了草稿，执行时仍发布选定的那一版。
4. 撤回后，访客不能再读取正文和仅由该文章引用的图片。作者仍可查看历史、恢复旧稿。

[发布逻辑](backend/src/main/java/cn/capyflow/studio/Publishing.java) · [数据库约束](backend/src/main/resources/db/migration/V1__writing.sql) · [端到端测试](tools/tests/publish.mjs)

## 目录

| 目录 | 内容 |
| --- | --- |
| [frontend/](frontend/) | Next.js、React、TypeScript，含首页、阅读组件和编辑器 |
| [backend/](backend/) | Java 21、Spring Boot、PostgreSQL 和 Flyway 数据库迁移 |
| [deploy/](deploy/) | Nginx、Docker Compose、静态发布、全栈配置与备份恢复 |
| [tools/](tools/) | 本机启动器、构建工具、集成测试和浏览器测试 |
| [docs/](docs/) | 开发指南、数据模型、视觉约定和版本计划 |

作者的草稿、数据库、登录码、证书和备案材料不随源码分发。代码许可见 [LICENSE](LICENSE)。
