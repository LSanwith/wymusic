// QQ 音乐 · 配置状态
//
//   GET /qq/status
// 页面用它显示「播放链接需要 Cookie」的提示。
const qq = require('../plugins/qqMusic.js')

// 这些接口是公开只读数据，允许 Vercel CDN 缓存，重复访问不再回源
const EDGE_HEADERS = {
  'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
}

module.exports = async () => {
  return {
    status: 200,
    headers: EDGE_HEADERS,
    body: {
      code: 200,
      hasCookie: qq.hasCookie(),
      note: qq.hasCookie()
        ? '已配置 Cookie，可以取播放链接（VIP 音质跟账号走）'
        : '未配置 QQ_MUSIC_COOKIE：搜索/歌词/详情可用，播放链接取不到',
    },
  }
}
