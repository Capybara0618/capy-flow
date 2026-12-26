# 全栈环境

[静态站](../README.md)继续独立运行。这里的部署文件服务于写作、实验室、邮局、碎片、听歌房和作者工作台。以下命令从仓库根目录运行，面向 Linux 和 Docker Compose。先在本机执行 `python deploy/full/check.py` 核对两个环境的配置。配置检查只解析 Compose 文件。

## 私有预览

```sh
python3 deploy/full/init.py preview
flow() { docker compose --env-file deploy/runtime/full/preview/.env -f deploy/full/stack.yaml "$@"; }
flow config --quiet
flow build
flow up -d --wait
flow exec -T preview nginx -t
python3 deploy/full/smoke.py
```

预览只监听服务器本机的 18181 端口。浏览器经 SSH 隧道转发到电脑的 `127.0.0.1:18181`，两端端口相同以便检查来源。预览不占用静态版 8180。只有 Nginx 映射宿主机端口，Java、Node 和数据库均无宿主机端口映射。预览与正式环境各有独立数据库、配置和备份目录。Git 推送不会自动运行这些步骤。

初始化只需一次。预览作者使用服务器 `deploy/runtime/full/preview/owner.local` 文件中的登录码。生成的目录只允许站主管理，切勿上传到仓库或在共享日志中打印 `docker compose config` 的完整输出。更换主机时保留整套私有配置，PostgreSQL 初始化脚本只在空卷上执行。应用以普通数据库角色运行，Flyway 自动升级。先使用无个人信息的测试文章和明信片验收。

## 备份和恢复演练

`backup` 每天生成一份 PostgreSQL 自定义格式备份，保留约两周。文章版本、图片、未失效信件和审核记录都在库中。应将备份加密后另外保存在受控的异地位置，限制访问与保存期限。证书和运行配置另行保管。新建一次备份后，用实际文件名替换下方变量。

```sh
flow run --rm backup once
file=deploy/runtime/full/preview/backups/flow-YYYYMMDDTHHMMSSZ.dump
flow exec -T db sh /restore-check.sh < "$file"
```

演练脚本在同一数据库服务里新建临时库，以应用角色恢复并检查文章、媒体、迁移数量，退出时只删除当次临时库。实际恢复先停写，保全原卷，在新的隔离实例恢复后核对权限、草稿、定时、图片和邮局过期状态，再切换连接。不要用空库覆盖旧卷。

## 正式站和版本回退

正式切换须等待备案、域名解析、站主确认和测试通过。执行 `python3 deploy/full/init.py live` 只生成未启用的模板。保留 `deploy/runtime/full/live/.env` 中正式域名和安全 Cookie 设置，填入备案号、GitHub 作者数字 ID、OAuth 客户端信息。GitHub 回调为 `https://capyflow.cn/api/login/oauth2/code/github`。备用登录码单独保管。可选的[邮局通知](../../docs/post.md)没有配置网关时默认关闭。

站主同意证书订户协议后，按[证书说明](../README.md)准备 `deploy/runtime/live/issuer.conf`。正式版使用独立证书卷，切换前安排证书与回退窗口。将上方 flow 函数的环境文件改为 `deploy/runtime/full/live/.env`，确认只启用了 live 配置。首次启用新证书卷时，先用 `flow run --rm --no-deps -T --user 0:0 --entrypoint chown live 101:101 /var/lib/nginx/acme` 授予 Nginx 工作进程写权限。然后构建及校验 `flow run --rm --no-deps -T live nginx -t`，正式网关与原静态 live 不能同时绑定 80 和 443。获准切换后启动并执行 `python3 deploy/full/smoke.py --live`，再验证真实授权、邮件、跨设备和真机播放。

每次发版先备份，记录此前镜像标签。将环境文件中的 `CAPY_TAG` 改为新的 Git 提交号，重新构建后运行 `flow up -d --wait` 和冒烟检查。旧版兼容新数据库时可恢复旧标签并执行 `flow up -d --no-build --wait`。如迁移不兼容，先切回独立静态版，在隔离环境核对备份和增量数据。请保留持久卷与旧镜像，避免使用会删除卷的清理命令。
