# 歌曲详情

```http
GET /qq/song/detail?songmid=0039MnYb0qxYhV
```

## 参数

| 参数 | 必填 | 说明 |
|---|---|---|
| `songmid` | ✅ | 歌曲 id，也接受 `mid` |

## 示例

[试一试：晴天](/qq/song/detail?songmid=0039MnYb0qxYhV)

```bash
curl -s "https://sanwith.de5.net/qq/song/detail?songmid=0039MnYb0qxYhV"
```

## 返回

```json
{
  "code": 200,
  "song": {
    "songmid": "0039MnYb0qxYhV",
    "mediaMid": "003Qui1q2u1Zho",
    "name": "晴天",
    "singers": ["周杰伦"],
    "album": "叶惠美",
    "albumMid": "000MkMni19ClKG",
    "duration": 269,
    "lyric": "/qq/lyric?songmid=0039MnYb0qxYhV",
    "url": "/qq/song/url?songmid=0039MnYb0qxYhV"
  }
}
```

| 字段 | 说明 |
|---|---|
| `mediaMid` | 媒体文件 id，取播放链接时用它拼文件名（一般和 `songmid` 不同） |
| `duration` | 时长（秒） |

## 错误

| code | 情况 |
|---|---|
| 400 | 没带 `songmid` |
| 404 | 没有这首歌 |
