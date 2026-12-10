# 榜单内容

```http
GET /qq/toplist?id=26&page=1&limit=30
```

## 参数

| 参数 | 必填 | 默认 | 说明 |
|---|---|---|---|
| `id` | | `4` | 榜单 id，见 `/qq/toplists` |
| `page` | | `1` | 页码 |
| `limit` | | `30` | 每页条数，最大 100 |

常用 id：`26` 热歌榜、`27` 新歌榜、`62` 飙升榜、`4` 流行指数榜。

## 示例

[试一试：热歌榜](/qq/toplist?id=26&limit=5)

## 返回

```json
{
  "code": 200,
  "toplist": {
    "id": "26",
    "name": "热歌榜",
    "period": "2026-12-10",
    "total": 30,
    "songs": [
      { "songmid": "…", "name": "…", "singers": ["…"] }
    ]
  }
}
```

`period` 是榜单期数（日榜是日期，周榜是周编号），由腾讯决定。
