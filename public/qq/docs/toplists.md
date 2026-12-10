# 榜单列表

```http
GET /qq/toplists
```

## 返回

```json
{
  "code": 200,
  "toplists": [
    { "id": 62, "name": "飙升榜", "cover": "…", "info": "…", "api": "/qq/toplist?id=62" },
    { "id": 26, "name": "热歌榜", "cover": "…", "api": "/qq/toplist?id=26" },
    { "id": 27, "name": "新歌榜", "cover": "…", "api": "/qq/toplist?id=27" }
  ]
}
```

一共 30 个（含地区榜、分类榜）。拿 `id` 去调 `/qq/toplist`。
