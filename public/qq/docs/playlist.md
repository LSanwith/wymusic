# 歌单

歌单信息 + 曲目。

```http
GET /qq/playlist?id=7011264340
```

## 参数

| 参数 | 必填 | 说明 |
|---|---|---|
| `id` | ✅ | 歌单 id（`disstid`） |

## 示例

[试一试：电子 · 房间里的单人舞池](/qq/playlist?id=7011264340)

## 返回

```json
{
  "code": 200,
  "playlist": {
    "id": "7011264340",
    "name": "电子 · 房间里的单人舞池",
    "cover": "https://qpic.y.qq.com/music_cover/…",
    "desc": "",
    "author": "",
    "playCount": 0,
    "songCount": 76,
    "songs": [
      { "songmid": "…", "name": "…", "singers": ["…"], "duration": 214 }
    ]
  }
}
```

## 错误

| code | 情况 |
|---|---|
| 400 | 没带 `id` |
| 404 | 歌单不存在（可能是私密歌单） |
