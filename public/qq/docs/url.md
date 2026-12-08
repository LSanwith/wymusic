# 播放链接

拿可以直接播放的地址（带 `vkey` 的临时链接），支持选音质、拿不到自动降级。

```http
GET /qq/song/url?songmid=0039MnYb0qxYhV&quality=320
Cookie: qq_key=<口令>
```

> ⚠️ 这个接口要口令。没配 `QQ_API_KEY` 时不校验；线上是配了的。

## 参数

| 参数 | 必填 | 默认 | 说明 |
|---|---|---|---|
| `songmid` | ✅ | — | 歌曲 id |
| `quality` | | `128` | `flac`（无损）/ `320` / `128` |
| `key` | | — | 口令，命令行调试用；网页上走 Cookie，不进地址栏 |

## 口令怎么带

1. **网页**：在 [QQ 音乐页](/qq/) 的「播放口令」填一次，写进本机 Cookie `qq_key`
2. **命令行**：`curl -b "qq_key=<口令>" "…/qq/song/url?songmid=…"`
3. 或者临时 `?key=<口令>`

## 示例

```bash
curl -s -b "qq_key=你的口令" \
  "https://sanwith.de5.net/qq/song/url?songmid=0039MnYb0qxYhV&quality=320"
```

## 返回

```json
{
  "code": 200,
  "songmid": "0039MnYb0qxYhV",
  "quality": "320",
  "qualityLabel": "320k",
  "fallback": false,
  "url": "http://aqqmusic.tc.qq.com/M500003Qui1q2u1Zho.mp3?guid=10000&vkey=...&uin=...&fromtag=120032",
  "size": null
}
```

| 字段 | 说明 |
|---|---|
| `quality` | 实际拿到的音质 |
| `qualityLabel` | 给人看的音质名（`无损` / `320k` / `128k`） |
| `fallback` | 是否降级过（要无损但只有 320 时是 `true`） |
| `url` | 播放地址，几小时后失效，每次播放前重新取 |

### 降级规则

要的音质没有时按 `flac → 320 → 128` 往下退，一次返回能拿到的最高那档。

## 错误

| code | 情况 | 返回里的线索 |
|---|---|---|
| 400 | 缺 `songmid`，或 `quality` 不是 128/320/flac | `msg` |
| 401 | 口令不对 | 填口令 |
| 404 | 拿不到地址 | `needCookie` / `msg` / `tried` |

`needCookie: true` 表示服务端没配 `QQ_MUSIC_COOKIE`；配了还 404 一般是这首歌需要 VIP 或已下架。
