// QQ 音乐 · 榜单内容
//
//   GET /qq/toplist?id=4&page=1&limit=30
//
// id 见 /qq/toplists（4 流行指数、26 热歌榜、27 新歌榜、62 飙升榜…）
const qq = require('../plugins/qqMusic.js')

module.exports = async (query) => {
  const id = String(query.id || '4').trim()
  const page = Math.max(Number(query.page) || 1, 1)
  const limit = Math.min(Math.max(Number(query.limit) || 30, 1), 100)
  try {
    const toplist = await qq.toplist(id, { page, limit })
    return { status: 200, body: { code: 200, toplist } }
  } catch (e) {
    return {
      status: 502,
      body: { code: 502, msg: 'QQ 榜单失败：' + (e.message || e) },
    }
  }
}
