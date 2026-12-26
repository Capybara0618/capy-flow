# 椰猪之家 · Capy Flow

黄金椰猪的个人网站。首页有一只坐在随身听上的水豚，点它会有回应。写作时，作者可以一边修改草稿，一边让读者继续阅读已发布的版本。

[快速运行](#快速运行) · [写作与后台](docs/development.md) · [数据与接口](docs/architecture.md) · [部署与回退](deploy/README.md) · [设计与后续计划](docs/design.md)

![椰猪之家首页，桌面与手机的浅色及深色模式](docs/images/home.webp)

## 快速运行

需要 Node.js 24 和 pnpm 11.25.0。在仓库根目录依次执行下面三行。

```sh
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend build
pnpm --dir frontend start
```

打开 [首页](http://127.0.0.1:3100/) 或 [个人介绍](http://127.0.0.1:3100/me/)。修改页面时可以用 `pnpm --dir frontend dev` 启动开发服务，默认地址为 [localhost:3000](http://127.0.0.1:3000/)。

## 两种运行方式

| 版本 | 可以体验什么 | 如何运行 |
| --- | --- | --- |
| V0.1 静态站 | 首页、昼夜主题、个人介绍、自定义 404 | 上面的三条命令即可。静态文件由 Nginx 提供 |
| V0.2 写作与后台 | 双模式写作、文章分类、全文搜索、阅读进度、RSS、定时发布、版本恢复 | [本机启动指南](docs/development.md)，另需 Java、Maven、Python 和 PostgreSQL |

两个版本共用首页、头像、主题和导航组件。静态构建没有登录、文章和后台路由。写作服务目前只在本机运行。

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
| [deploy/](deploy/) | Nginx、Docker Compose、静态发布检查与版本切换 |
| [tools/](tools/) | 本机启动器、构建工具、集成测试和浏览器测试 |
| [docs/](docs/) | 开发指南、数据模型、视觉约定和版本计划 |

作者的草稿、数据库、登录码、证书和备案材料不随源码分发。代码许可见 [LICENSE](LICENSE)。
