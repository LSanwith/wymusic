// QQ 音乐 · 专辑（信息 + 曲目）
//
//   GET /qq/album?albummid=000MkMni19ClKG
const qq = require('../plugins/qqMusic.js')

// 这些接口是公开只读数据，允许 Vercel CDN 缓存，重复访问不再回源
const EDGE_HEADERS = {
  'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
}

module.exports = async (query) => {
  const albummid = String(query.albummid || query.id || '').trim()
  if (!albummid) {
    return { status: 400, body: { code: 400, msg: 'albummid 必填' } }
  }
  try {
    const album = await qq.album(albummid)
    return { status: 200, headers: EDGE_HEADERS, body: { code: 200, album } }
  } catch (e) {
    return {
      status: 502,
      body: { code: 502, msg: 'QQ 专辑失败：' + (e.message || e) },
    }
  }
}
