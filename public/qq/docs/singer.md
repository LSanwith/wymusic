# 歌手

歌手信息 + 热门歌曲。

```http
GET /qq/singer?singerMid=0025NhlN2yWrP4
```

## 参数

| 参数 | 必填 | 说明 |
|---|---|---|
| `singerMid` | ✅ | 歌手 mid，也接受 `mid` / `id` |

## 示例

[试一试：周杰伦](/qq/singer?singerMid=0025NhlN2yWrP4)

## 返回

```json
{
  "code": 200,
  "singer": {
    "singerMid": "0025NhlN2yWrP4",
    "name": "周杰伦",
    "cover": "https://y.gtimg.cn/…",
    "songCount": 1432,
    "albumCount": 45,
    "songs": [
      { "songmid": "0039MnYb0qxYhV", "name": "晴天", "singers": ["周杰伦"] }
    ]
  }
}
```

> 腾讯已经把「歌手歌曲列表」的老模块下线了，这里的 `songs` 是用 **歌手名搜索** 兜底取的，
> 结果可能包含翻唱；要精确列表请用 `/qq/album` 或 `/qq/search`。

## 错误

| code | 情况 |
|---|---|
| 400 | 没带 `singerMid` |
| 404 | 没有这个歌手 |
