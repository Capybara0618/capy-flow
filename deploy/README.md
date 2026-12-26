# 用 Git 和 Nginx 发布静态站

这里部署 [V0.1 静态站](../README.md)。包含写作、邮局、碎片、音乐和后台的版本另见 [V0.6 全栈部署](full/README.md)。Git 负责同步代码，Next.js 生成网页，Nginx 对外提供网页。作者后台、数据库和草稿不在这个发布流程里。推送到 GitHub 后，服务器仍保持原来的版本，直到手动更新。

## 第一次在服务器上预览

准备 Git、Node.js 24、pnpm 11.25.0、Python 3 和 Docker Compose V2。以下命令在 Linux 上逐行执行，需要当前用户有运行 Docker 的权限。已有仓库就跳过克隆，直接进入仓库根目录。

```sh
git clone --depth 1 https://github.com/Capybara0618/capy-flow.git
cd capy-flow
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend build:preview
python3 deploy/check.py
python3 deploy/release.py preview
docker compose -f deploy/compose.yaml run --rm --no-deps -T preview -t
docker compose -f deploy/compose.yaml up -d preview
python3 deploy/smoke.py
```

- `--depth 1` 只拉取最新版本，GitHub 上的完整历史仍然保留。
- `build:preview` 使用测试地址生成 `frontend/out/`。`check.py` 会尝试错误输入和回退，输出 `PASS rejected` 表示拦截成功。
- `release.py` 校验文件，复制到 `deploy/runtime/preview/` 下的独立版本目录，并打印选中的版本。Nginx 只读取这个目录下的网页。
- `-t` 先检查配置。检查失败时先看错误，暂缓启动或重载。预览仅绑定服务器自己的 `127.0.0.1:8180`，无需配置域名、开放端口或申请证书。

在服务器运行 `curl -I http://127.0.0.1:8180/` 可以快速查看响应。完整检查用 `python3 deploy/smoke.py`。预览结束后可运行 `docker compose -f deploy/compose.yaml stop preview`。

## 以后更新和回退

以下命令针对已经在运行的预览服务。同步代码前确认 `git status -sb` 没有未保存的改动。保留发布脚本输出的「此前版本」，方便回退。

```sh
git pull --ff-only
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend build:preview
python3 deploy/check.py
python3 deploy/release.py preview
docker compose -f deploy/compose.yaml exec -T preview nginx -t
docker compose -f deploy/compose.yaml exec -T preview nginx -s reload
python3 deploy/smoke.py
```

如果新网页有问题，运行 `python3 deploy/release.py preview --use 旧版本号`，将「旧版本号」换成上次正常的版本。再执行上面最后三行。只更新网页时无需重建容器。更换镜像、挂载或主配置文件时，先用第一次预览的命令检查新配置，再用 `docker compose -f deploy/compose.yaml up -d --force-recreate preview` 重建并复测。

## 正式发布前

正式配置只服务 `capyflow.cn`。等备案通过、站主确认上线、域名指向目标主机并确认 80 和 443 端口可用后，再执行本节。预览和正式环境的目录、网站地址与版本记录彼此独立。

1. 将获批的完整网站备案号赋给当前终端的 `NEXT_PUBLIC_ICP_NUMBER`。运行 `NEXT_PUBLIC_SITE_URL=https://capyflow.cn pnpm --dir frontend build`，再运行 `python3 deploy/release.py live`。发布检查会核对站名、备案链接、页面资源和站点地图。
2. 由站主阅读 [Let's Encrypt 订户协议](https://letsencrypt.org/repository/)。同意后才执行 `cp deploy/nginx/issuer.conf.example deploy/runtime/live/issuer.conf`。首次使用新证书卷时运行下面第一条命令，为 Nginx 设置卷的写入权限。
3. 检查配置后启动正式服务。等待签发成功，再检查跳转和 HTTPS 页面。

```sh
docker compose -f deploy/compose.yaml run --rm --no-deps -T --user 0:0 --cap-add CHOWN --entrypoint chown live 101:101 /var/lib/nginx/acme
docker compose -f deploy/compose.yaml run --rm --no-deps -T live -t
docker compose -f deploy/compose.yaml up -d live
docker compose -f deploy/compose.yaml logs --tail=60 live
curl -I http://capyflow.cn/
python3 deploy/smoke.py https://capyflow.cn
```

正式网页更新时重新构建带备案号的正式版，选中 `live` 版本，在 `live` 服务检查配置并重载，再检查 HTTPS。回退也只选正式环境已有的版本。证书、私钥和签发账户保存在 `nginx-acme` 卷，应单独备份。请保留该卷，不要随容器一起删除。
