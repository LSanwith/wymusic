# 服务状态

看服务端有没有配 QQ 音乐 Cookie。

```http
GET /qq/status
```

## 返回

```json
{
  "code": 200,
  "hasCookie": true,
  "note": "已配置 Cookie，可以取播放链接（VIP 音质跟账号走）"
}
```

`hasCookie: false` 时：搜索、详情、歌词照常可用，只是 `/qq/song/url` 拿不到地址。
