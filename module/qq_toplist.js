// QQ 音乐 · 榜单内容
//
//   GET /qq/toplist?id=4&page=1&limit=30
//
// id 见 /qq/toplists（4 流行指数、26 热歌榜、27 新歌榜、62 飙升榜…）
const qq = require('../plugins/qqMusic.js')

// 这些接口是公开只读数据，允许 Vercel CDN 缓存，重复访问不再回源
const EDGE_HEADERS = {
  'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
}

module.exports = async (query) => {
  const id = String(query.id || '4').trim()
  const page = Math.max(Number(query.page) || 1, 1)
  const limit = Math.min(Math.max(Number(query.limit) || 30, 1), 100)
  try {
    const toplist = await qq.toplist(id, { page, limit })
    return { status: 200, headers: EDGE_HEADERS, body: { code: 200, toplist } }
  } catch (e) {
    return {
      status: 502,
      body: { code: 502, msg: 'QQ 榜单失败：' + (e.message || e) },
    }
  }
}
