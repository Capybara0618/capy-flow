# 写作系统的数据与接口

[本机启动与测试](development.md) · [数据库迁移](../backend/src/main/resources/db/migration/V1__writing.sql) · [发布规则](../backend/src/main/java/cn/capyflow/studio/Publishing.java)

## 数据表关系

```mermaid
erDiagram
  ARTICLES ||--|{ REVISIONS : owns
  REVISIONS ||--o{ REVISION_MEDIA : references
  MEDIA ||--o{ REVISION_MEDIA : supplies
  REVISIONS ||--o{ SAVE_RECEIPTS : acknowledges

  ARTICLES {
    uuid id PK
    text slug UK
    bigint stamp
    int draft_no FK
    int live_no FK
    int scheduled_no FK
    timestamptz publish_at
    boolean scheduled_pin
    boolean pinned
    timestamptz trashed_at
  }
  REVISIONS {
    uuid article_id PK,FK
    int number PK
    text title
    text body
    text excerpt
    text tags
    text category
    text source
    timestamptz created_at
  }
  REVISION_MEDIA {
    uuid article_id PK,FK
    int number PK,FK
    uuid media_id PK,FK
  }
  MEDIA {
    uuid id PK
    text mime
    bytea data
  }
  SAVE_RECEIPTS {
    uuid request_id PK
    uuid article_id FK
    int number FK
    bigint stamp
  }
```

一篇文章可以同时指向不同版本。三个外键都包含同一个文章 ID，不能指向另一篇文章。新内容一律追加，历史恢复也创建新版本。

| 时刻 | 当前稿 | 定时稿 | 访客读到的内容 |
| --- | --- | --- | --- |
| 初次发布后 | 第 1 版 | 无 | 第 1 版 |
| 第 2 版设为定时 | 第 2 版 | 第 2 版 | 第 1 版 |
| 继续修改 | 第 3 版 | 第 2 版 | 第 1 版 |
| 到时执行 | 第 3 版 | 无 | 第 2 版 |
| 撤回后 | 第 3 版 | 无 | 文章地址返回 404 |

`public_articles` 视图只关联未进回收站的公开版。列表、正文、上一篇和下一篇、首页置顶、搜索、RSS 都查询这个视图。图片按 Markdown 中的真实图片引用写入 `revision_media`。访客只能读取仍有公开版本引用的图片。仅在代码块里出现的图片地址不会自动变成公开引用。

保存请求带上当前 `stamp` 和唯一请求号。收到相同请求时服务端复用原结果。内容发生冲突时保留另一份版本，返回 409 和最新详情，等待作者选择。状态变化也会更新 `stamp`，过期的发布操作需要重新核对。单作者模式下，保存、置顶和定时执行使用 PostgreSQL 事务串行处理，普通读取可继续。唯一部分索引限制首页最多一篇置顶。

## 站内接口

浏览器访问本机同源地址。Next.js 提供页面，Node 转发文章请求。工作台、编辑页与预览页的初始页面不包含草稿。只有已认证的作者才能读取文章详情、历史和私有图片。所有修改均需会话与 CSRF 令牌。接口不接受访客注册。

| 方法和路径 | 用途 |
| --- | --- |
| GET `/api/session` | 读取登录状态、GitHub 是否启用和当前会话的 CSRF 令牌 |
| POST `/api/login`、`/api/logout` | 本机作者登录和退出。更换登录状态后重新取令牌 |
| GET `/api/owner/articles` | 作者文章概览，包含草稿、定时、已发布和回收站信息 |
| GET `/api/owner/articles/{id}` | 当前稿与版本时间线 |
| PUT `/api/owner/articles/{id}` | 新建或保存。新稿使用客户端生成的 UUID、初始 stamp 0 和唯一 requestId |
| GET `/api/owner/articles/{id}/versions/{number}` | 预览指定历史版本 |
| POST `/api/owner/articles/{id}/actions` | 发布、定时、改期、取消、置顶、恢复、撤回、移入或移出回收站 |
| POST `/api/owner/media` | 上传 PNG 或 JPEG 字节，WebP 在浏览器转换 |
| GET `/api/media/{id}` | 按访问身份和有效公开引用提供图片 |
| GET `/api/public/articles`、`/api/public/articles/{slug}` | 已发布列表、指定正文与相邻文章 |
| GET `/api/public/pick` | 当前首页置顶 |
| GET `/reading/search.json`、`/reading/feed.xml` | 分别转发到 `/api/public/search` 和 `/api/public/feed` |

## 边界

- 本机单作者、单应用实例、PostgreSQL 存图与定时检查适合当前演练。多实例、对象存储、公开域名、真实授权回调、HTTPS、跨设备和备份恢复在部署前单独验收。
- [Spring Security 的 CSRF 说明](https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html)和 [OAuth 登录说明](https://docs.spring.io/spring-security/reference/servlet/oauth2/login/core.html)对应 [AccessConfig](../backend/src/main/java/cn/capyflow/studio/AccessConfig.java)。真实 GitHub 凭据不进入项目或构建目录。
