# 专辑

专辑信息 + 曲目列表。

```http
GET /qq/album?albummid=000MkMni19ClKG
```

## 参数

| 参数 | 必填 | 说明 |
|---|---|---|
| `albummid` | ✅ | 专辑 mid（搜索结果里的 `albumMid`），也接受 `id` |

## 示例

[试一试：叶惠美](/qq/album?albummid=000MkMni19ClKG)

## 返回

```json
{
  "code": 200,
  "album": {
    "albumMid": "000MkMni19ClKG",
    "name": "叶惠美",
    "singers": ["周杰伦"],
    "cover": "https://y.gtimg.cn/music/photo_new/T002R300x300M000000MkMni19ClKG.jpg",
    "publishDate": "2003-07-31",
    "company": "…",
    "total": 11,
    "songs": [
      { "songmid": "0039MnYb0qxYhV", "name": "晴天", "singers": ["周杰伦"], "duration": 269 }
    ]
  }
}
```

`songs` 里每一项的 `songmid` 可以直接喂给 `/qq/song/url` 和 `/qq/lyric`。

## 错误

| code | 情况 |
|---|---|
| 400 | 没带 `albummid` |
| 502 | 上游异常 |
