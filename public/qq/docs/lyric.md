# 歌词

返回 LRC 原文和翻译（有的话）。

```http
GET /qq/lyric?songmid=0039MnYb0qxYhV
```

## 参数

| 参数 | 必填 | 说明 |
|---|---|---|
| `songmid` | ✅ | 歌曲 id，也接受 `mid` |

## 示例

[试一试：晴天歌词](/qq/lyric?songmid=0039MnYb0qxYhV)

```bash
curl -s "https://sanwith.de5.net/qq/lyric?songmid=0039MnYb0qxYhV"
```

## 返回

```json
{
  "code": 200,
  "songmid": "0039MnYb0qxYhV",
  "lyric": "[ti:晴天]\n[ar:周杰伦]\n[00:00.00]晴天 - 周杰伦\n...",
  "trans": "",
  "lrc": { "lyric": "……" },
  "tlyric": { "lyric": "" }
}
```

`lrc` / `tlyric` 是为了和网易云那套接口保持一样的字段名，方便同一份播放器代码复用。

## 错误

| code | 情况 |
|---|---|
| 400 | 没带 `songmid` |
| 502 | 上游失败 |
