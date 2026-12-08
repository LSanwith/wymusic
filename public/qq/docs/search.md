# 搜索歌曲

按歌名/歌手搜索，带分页和总数。

```http
GET /qq/search?keywords=晴天&page=1&limit=20
```

## 参数

| 参数 | 必填 | 默认 | 说明 |
|---|---|---|---|
| `keywords` | ✅ | — | 关键词，歌名或歌手名 |
| `page` | | `1` | 第几页，从 1 开始 |
| `limit` | | `20` | 每页条数，最大 50 |

## 示例

[试一试搜索「晴天」](/qq/search?keywords=晴天&limit=3)

```bash
curl -s "https://sanwith.de5.net/qq/search?keywords=晴天&limit=3"
```

## 返回

```json
{
  "code": 200,
  "keywords": "晴天",
  "page": 1,
  "limit": 3,
  "total": 600,
  "source": "musicu",
  "songs": [
    {
      "songmid": "0039MnYb0qxYhV",
      "name": "晴天",
      "singers": ["周杰伦"],
      "album": "叶惠美",
      "albumMid": "000MkMni19ClKG",
      "duration": 269,
      "pay": false,
      "api": "/qq/song/detail?songmid=0039MnYb0qxYhV",
      "lyric": "/qq/lyric?songmid=0039MnYb0qxYhV",
      "url": "/qq/song/url?songmid=0039MnYb0qxYhV"
    }
  ]
}
```

| 字段 | 说明 |
|---|---|
| `songmid` | 歌曲唯一 id，后面所有接口都用它 |
| `singers` | 歌手数组 |
| `duration` | 时长（秒） |
| `pay` | 是否付费/数字专辑 |
| `source` | 实际生效的上游（`musicu` / `h5` / `smartbox`），排障用 |

## 错误

| code | 情况 |
|---|---|
| 400 | 没带 `keywords` |
| 502 | 所有上游都失败，`msg` 里会列出每个上游的原因 |
