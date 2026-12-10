// QQ 音乐 · 搜索
//
//   GET /qq/search?keywords=晴天&page=1&limit=20
//
// 上游用 QQ 手机端搜索接口，匿名可用；播放链接另见 /qq/song/url。
const qq = require('../plugins/qqMusic.js')

// 这些接口是公开只读数据，允许 Vercel CDN 缓存，重复访问不再回源
const EDGE_HEADERS = {
  'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
}

module.exports = async (query) => {
  const keywords = String(query.keywords || '').trim()
  if (!keywords) {
    return { status: 400, body: { code: 400, msg: 'keywords 必填' } }
  }
  const page = Math.max(Number(query.page) || 1, 1)
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 50)

  try {
    const data = await qq.search(keywords, { page, limit })
    return {
      status: 200,
      headers: EDGE_HEADERS,
      body: {
        code: 200,
        keywords,
        page,
        limit,
        total: data.total,
        source: data.source,
        songs: data.songs.map((s) => ({
          ...s,
          api: '/qq/song/detail?songmid=' + s.songmid,
          lyric: '/qq/lyric?songmid=' + s.songmid,
          url: '/qq/song/url?songmid=' + s.songmid,
        })),
      },
    }
  } catch (e) {
    return {
      status: 502,
      body: { code: 502, msg: 'QQ 搜索失败：' + (e.message || e) },
    }
  }
}
