// QQ 音乐 · 歌单（信息 + 曲目）
//
//   GET /qq/playlist?id=7011264340
const qq = require('../plugins/qqMusic.js')

// 这些接口是公开只读数据，允许 Vercel CDN 缓存，重复访问不再回源
const EDGE_HEADERS = {
  'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
}

module.exports = async (query) => {
  const id = String(query.id || query.disstid || '').trim()
  if (!id) {
    return { status: 400, body: { code: 400, msg: 'id 必填（歌单 id）' } }
  }
  try {
    const playlist = await qq.playlist(id)
    if (!playlist) {
      return { status: 404, body: { code: 404, msg: '没有这个歌单：' + id } }
    }
    return { status: 200, headers: EDGE_HEADERS, body: { code: 200, playlist } }
  } catch (e) {
    return {
      status: 502,
      body: { code: 502, msg: 'QQ 歌单失败：' + (e.message || e) },
    }
  }
}
