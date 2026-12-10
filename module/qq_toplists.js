// QQ 音乐 · 榜单列表
//
//   GET /qq/toplists
const qq = require('../plugins/qqMusic.js')

// 这些接口是公开只读数据，允许 Vercel CDN 缓存，重复访问不再回源
const EDGE_HEADERS = {
  'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
}

module.exports = async () => {
  try {
    const list = await qq.toplists()
    return {
      status: 200,
      headers: EDGE_HEADERS,
      body: {
        code: 200,
        toplists: list.map((t) => ({
          ...t,
          api: '/qq/toplist?id=' + t.id,
        })),
      },
    }
  } catch (e) {
    return {
      status: 502,
      body: { code: 502, msg: 'QQ 榜单列表失败：' + (e.message || e) },
    }
  }
}
