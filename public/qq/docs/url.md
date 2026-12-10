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
| `quality` | | `best` | `best` / `master`(臻品母带) / `hires`(Hi-Res 24bit) / `flac` / `ape` / `320` / `128` |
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

按 `master → hires → flac → ape → 320 → 128` 从高往低试，**每一档都会先探一下地址是不是真能下**
（腾讯对没权限的母带/Hi-Res 也返回 purl，但文件是 404），探通了才返回。

`quality=best` 就是「我这账号/这首歌能到的最高音质」，返回里的 `tried` 会写清楚哪几档试过、为什么跳过：

```json
{
  "code": 200,
  "quality": "flac",
  "qualityLabel": "无损 flac",
  "fallback": true,
  "tried": ["master: 地址 404（账号没这档音质）", "hires: 地址 404（账号没这档音质）", "flac"]
}
```

> 实测：普通账号的天花板是 **无损 flac**。臻品母带 / Hi-Res 要账号本身有这档权益、而且这首曲子
> 真的存了母带，两条都满足才会返回；否则自动落到 flac。

## 错误

| code | 情况 | 返回里的线索 |
|---|---|---|
| 400 | 缺 `songmid`，或 `quality` 不是 128/320/flac | `msg` |
| 401 | 口令不对 | 填口令 |
| 404 | 拿不到地址 | `needCookie` / `msg` / `tried` |

`needCookie: true` 表示服务端没配 `QQ_MUSIC_COOKIE`；配了还 404 一般是这首歌需要 VIP 或已下架。
