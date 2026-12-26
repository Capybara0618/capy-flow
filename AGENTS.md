# Capy Flow 开发约定

## 开始

在仓库根目录运行 `git status -sb`，保留已有改动。先看 [README](README.md)，按任务查看[设计与版本计划](docs/design.md)、[写作与后台](docs/development.md)、[数据与接口](docs/architecture.md)或[部署说明](deploy/README.md)。工作目录可以沿用原来的名称，仓库名为 `capy-flow`。

## 修改

- 「椰猪之家」是站名，「黄金椰猪」是作者昵称。保留中英文标识、头像、昼夜主题、欢迎语和窄屏表现。
- 在 `frontend/` 共用组件和资源。静态站入口用 `.site.tsx`，写作与后台入口用 `.studio.tsx`，共用页面用 `.shared.tsx`。不要手改构建输出。
- 改文章服务时保护公开版、草稿和定时版本的独立性。发布、搜索、RSS 和媒体访问要一起验证。测试只用 `--qa` 的独立数据库。
- `private/` 保存本机作者数据和个人资料。不要将它、环境文件、登录码、凭据、证书、数据库、备案材料或工作截图纳入提交。临时结果放在 `.cache/`。手记由作者决定何时整理。
- 只对外提供已确认的发布版本。预览使用本机回环地址，公开部署需另行确认。

## 验证与交付

按[开发指南](docs/development.md)验证受影响路径。界面修改要检查桌面、手机、320px 窄屏、键盘及减少动效。静态站发布前执行[部署检查](deploy/README.md)。

工作区检查用 `node tools/check.cjs --worktree`。经授权交付时精确暂存，运行 `node tools/check.cjs`、`git diff --cached --check` 和 `git diff --cached --stat`。核对公开范围、目标分支与远端，按已验收模块提交，不强推。推送后比较本地和远端提交号。

跨会话只记录仍有效的决策、验证范围和待办。技术变化更新相应文档，不保留过时样稿、重复压缩包或逐次操作日志。
